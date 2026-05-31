import express from 'express';
import db, { getSafeSettings, setSetting, SECRET_SETTING_KEYS } from '../db.js';
import { PIPELINE_STAGES } from '../config/channels.js';
import {
  getChannel, getChannelIds, listChannels, createChannel, updateChannel, deleteChannel, channelExists,
} from '../services/channels.js';
import { scanTrends } from '../services/trends.js';
import { generateScriptPackage, generateMetadata, hasAnthropic } from '../services/anthropic.js';
import { generateCover, hasHuggingface } from '../services/huggingface.js';
import { higgsfieldStatus } from '../services/higgsfield.js';
import { postingTimes, benchmarks } from '../services/insights.js';
import { listProviders, getProvider } from '../services/providers/index.js';
import {
  listAccounts, getAccount, createAccount, updateAccountFields, deleteAccount,
  syncAccount, generateAccountSuggestions,
} from '../services/connections.js';

const router = express.Router();

const wrap = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (err) {
    console.error(`[api] ${req.method} ${req.path}:`, err.message);
    if (!res.headersSent) res.status(err.status || 500).json({ error: err.message || 'Server error' });
  }
};

function assertChannel(id) {
  if (!channelExists(id)) {
    const e = new Error(`Unknown channel: ${id}`);
    e.status = 400;
    throw e;
  }
}

function publicChannel(c) {
  return {
    id: c.id, name: c.name, tagline: c.tagline, accent: c.accent,
    accentSecondary: c.accentSecondary, theme: c.theme, niche: c.niche,
    tone: c.tone, visualStyle: c.visualStyle, audience: c.audience,
    captionFont: c.captionFont, baseHashtags: c.baseHashtags, sources: c.sources,
    builtin: c.builtin,
  };
}

/* ── Channels & system status ──────────────────────────── */

router.get('/channels', wrap((req, res) => {
  res.json({ channels: listChannels().map(publicChannel), stages: PIPELINE_STAGES });
}));

router.post('/channels', wrap((req, res) => {
  const { name } = req.body || {};
  if (!name || !name.trim()) { const e = new Error('Channel name required'); e.status = 400; throw e; }
  res.json({ channel: publicChannel(createChannel(req.body)) });
}));

router.patch('/channels/:id', wrap((req, res) => {
  res.json({ channel: publicChannel(updateChannel(req.params.id, req.body || {})) });
}));

router.delete('/channels/:id', wrap((req, res) => {
  deleteChannel(req.params.id);
  res.json({ ok: true });
}));

router.get('/status', wrap((req, res) => {
  res.json({
    anthropic: hasAnthropic(),
    huggingface: hasHuggingface(),
    higgsfield: higgsfieldStatus(),
    providers: listProviders(),
  });
}));

/* ── Settings ──────────────────────────────────────────── */

router.get('/settings', wrap((req, res) => {
  res.json(getSafeSettings());
}));

router.put('/settings', wrap((req, res) => {
  const body = req.body || {};
  const allowed = [
    ...SECRET_SETTING_KEYS,
    'youtubeChannelStackSmarter', 'youtubeChannelVaultFiles',
    'preferredScheduleNote', 'defaultChannel',
    'googleClientId', 'googleRedirectUri',
  ];
  for (const [k, v] of Object.entries(body)) {
    if (!allowed.includes(k)) continue;
    // For secret keys, ignore empty / masked values so we don't wipe them.
    if (SECRET_SETTING_KEYS.includes(k)) {
      if (v == null || v === '' || /•/.test(String(v))) continue;
    }
    setSetting(k, v);
  }
  res.json(getSafeSettings());
}));

/* ── Trends & topics ───────────────────────────────────── */

router.post('/trends/scan', wrap(async (req, res) => {
  const channel = req.body?.channel;
  assertChannel(channel);
  const { topics, live, warning } = await scanTrends(channel);

  // Persist freshly-scanned suggestions (replace prior 'suggested', keep 'queued').
  const del = db.prepare("DELETE FROM topics WHERE channel = ? AND status = 'suggested'");
  const ins = db.prepare(`INSERT INTO topics
    (channel, title, summary, keywords, search_volume, score_volume, score_velocity,
     score_competition, score_relevance, opportunity, angle, status, source)
    VALUES (@channel, @title, @summary, @keywords, @search_volume, @score_volume,
     @score_velocity, @score_competition, @score_relevance, @opportunity, @angle, 'suggested', @source)`);
  const tx = db.transaction((list) => {
    del.run(channel);
    for (const t of list) {
      ins.run({
        channel, title: t.title, summary: t.summary, keywords: JSON.stringify(t.keywords || []),
        search_volume: t.searchVolume, score_volume: t.scoreVolume, score_velocity: t.scoreVelocity,
        score_competition: t.scoreCompetition, score_relevance: t.scoreRelevance,
        opportunity: t.opportunity, angle: t.angle, source: t.source,
      });
    }
  });
  tx(topics);

  res.json({ topics: listTopics(channel, 'suggested'), live, warning });
}));

router.get('/topics', wrap((req, res) => {
  const { channel, status } = req.query;
  if (channel) assertChannel(channel);
  res.json({ topics: listTopics(channel, status) });
}));

router.delete('/topics/:id', wrap((req, res) => {
  db.prepare('DELETE FROM topics WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
}));

// Queue a topic → creates a video in the 'script' stage and marks topic queued.
router.post('/topics/:id/queue', wrap((req, res) => {
  const topic = db.prepare('SELECT * FROM topics WHERE id = ?').get(req.params.id);
  if (!topic) { const e = new Error('Topic not found'); e.status = 404; throw e; }
  db.prepare("UPDATE topics SET status = 'queued' WHERE id = ?").run(topic.id);
  const info = db.prepare(`INSERT INTO videos (channel, topic_id, title, stage)
    VALUES (?, ?, ?, 'script')`).run(topic.channel, topic.id, topic.title);
  res.json({ video: getVideo(info.lastInsertRowid) });
}));

/* ── Videos ────────────────────────────────────────────── */

router.get('/videos', wrap((req, res) => {
  const { channel, q, stage } = req.query;
  let sql = 'SELECT * FROM videos WHERE 1=1';
  const params = [];
  if (channel) { assertChannel(channel); sql += ' AND channel = ?'; params.push(channel); }
  if (stage) { sql += ' AND stage = ?'; params.push(stage); }
  if (q) { sql += ' AND (title LIKE ? OR script LIKE ? OR metadata LIKE ?)'; const like = `%${q}%`; params.push(like, like, like); }
  sql += ' ORDER BY updated_at DESC';
  const rows = db.prepare(sql).all(...params);
  res.json({ videos: rows.map(serializeVideo) });
}));

router.get('/videos/:id', wrap((req, res) => {
  res.json({ video: getVideo(req.params.id) });
}));

router.post('/videos', wrap((req, res) => {
  const { channel, title, topicId } = req.body || {};
  assertChannel(channel);
  if (!title || !title.trim()) { const e = new Error('Title required'); e.status = 400; throw e; }
  const info = db.prepare(`INSERT INTO videos (channel, topic_id, title, stage)
    VALUES (?, ?, ?, 'script')`).run(channel, topicId || null, title.trim());
  res.json({ video: getVideo(info.lastInsertRowid) });
}));

const JSON_FIELDS = { script: 1, shots: 1, captions: 1, assembly: 1, metadata: 1, shots_progress: 1 };
const PLAIN_FIELDS = { title: 1, stage: 1, scheduled_at: 1, published_at: 1, cover_path: 1 };

router.patch('/videos/:id', wrap((req, res) => {
  const existing = getVideo(req.params.id);
  if (!existing) { const e = new Error('Video not found'); e.status = 404; throw e; }
  const body = req.body || {};
  const sets = [];
  const params = [];
  for (const [k, v] of Object.entries(body)) {
    if (JSON_FIELDS[k]) { sets.push(`${k} = ?`); params.push(JSON.stringify(v)); }
    else if (PLAIN_FIELDS[k]) {
      if (k === 'stage' && !PIPELINE_STAGES.includes(v)) continue;
      sets.push(`${k} = ?`); params.push(v);
    }
  }
  if (!sets.length) return res.json({ video: existing });
  sets.push("updated_at = datetime('now')");
  db.prepare(`UPDATE videos SET ${sets.join(', ')} WHERE id = ?`).run(...params, req.params.id);
  res.json({ video: getVideo(req.params.id) });
}));

router.delete('/videos/:id', wrap((req, res) => {
  db.prepare('DELETE FROM videos WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
}));

// Generate full script package (narration + shots + captions + assembly).
router.post('/videos/:id/generate-script', wrap(async (req, res) => {
  const video = getVideo(req.params.id);
  if (!video) { const e = new Error('Video not found'); e.status = 404; throw e; }
  const topic = video.topic_id ? db.prepare('SELECT * FROM topics WHERE id = ?').get(video.topic_id) : null;
  const topicInput = topic
    ? { title: topic.title, angle: topic.angle, keywords: safeParse(topic.keywords, []) }
    : { title: video.title };

  const pkg = await generateScriptPackage(video.channel, topicInput);
  db.prepare(`UPDATE videos SET script = ?, shots = ?, captions = ?, assembly = ?,
    stage = CASE WHEN stage = 'research' THEN 'script' ELSE stage END,
    updated_at = datetime('now') WHERE id = ?`).run(
    JSON.stringify({ narration: pkg.narration, wordCount: pkg.wordCount, generatedBy: pkg.generatedBy, warning: pkg.warning }),
    JSON.stringify(pkg.shots),
    JSON.stringify(pkg.captions),
    JSON.stringify(pkg.assembly),
    video.id,
  );
  res.json({ video: getVideo(video.id), generatedBy: pkg.generatedBy, warning: pkg.warning });
}));

// Generate YouTube metadata.
router.post('/videos/:id/generate-metadata', wrap(async (req, res) => {
  const video = getVideo(req.params.id);
  if (!video) { const e = new Error('Video not found'); e.status = 404; throw e; }
  const narration = video.script?.narration || '';
  const meta = await generateMetadata(video.channel, { title: video.title, narration });
  db.prepare("UPDATE videos SET metadata = ?, updated_at = datetime('now') WHERE id = ?")
    .run(JSON.stringify(meta), video.id);
  res.json({ video: getVideo(video.id), generatedBy: meta.generatedBy, warning: meta.warning });
}));

// Toggle a shot's "generated" checklist state.
router.patch('/videos/:id/shot-progress', wrap((req, res) => {
  const video = getVideo(req.params.id);
  if (!video) { const e = new Error('Video not found'); e.status = 404; throw e; }
  const { index, done } = req.body || {};
  const progress = video.shots_progress || {};
  progress[String(index)] = !!done;
  db.prepare("UPDATE videos SET shots_progress = ?, updated_at = datetime('now') WHERE id = ?")
    .run(JSON.stringify(progress), video.id);
  res.json({ video: getVideo(video.id) });
}));

// Generate a 9:16 cover via HuggingFace FLUX.1.
router.post('/videos/:id/cover', wrap(async (req, res) => {
  const video = getVideo(req.params.id);
  if (!video) { const e = new Error('Video not found'); e.status = 404; throw e; }
  const { file } = await generateCover(video.channel, { title: video.title, prompt: req.body?.prompt });
  db.prepare("UPDATE videos SET cover_path = ?, updated_at = datetime('now') WHERE id = ?")
    .run(file, video.id);
  res.json({ video: getVideo(video.id), coverUrl: `/media/${file}` });
}));

/* ── Insights ──────────────────────────────────────────── */

router.get('/posting-times', wrap((req, res) => {
  const channel = req.query.channel;
  assertChannel(channel);
  res.json(postingTimes(channel));
}));

router.get('/benchmarks', wrap((req, res) => {
  const channel = req.query.channel;
  assertChannel(channel);
  res.json(benchmarks(channel));
}));

router.get('/higgsfield/status', wrap((req, res) => {
  res.json(higgsfieldStatus());
}));

/* ── Providers & connected accounts (live metrics) ──────── */

router.get('/providers', wrap((req, res) => {
  res.json({ providers: listProviders() });
}));

router.get('/accounts', wrap((req, res) => {
  res.json({ accounts: listAccounts() });
}));

router.get('/accounts/:id', wrap((req, res) => {
  res.json({ account: getAccount(req.params.id, { withHistory: true }) });
}));

// Add an account by handle/URL (public) or manual. OAuth uses the auth flow below.
router.post('/accounts', wrap(async (req, res) => {
  const { platform = 'youtube', method = 'public', handle, apiKey, channelId, title } = req.body || {};
  if (channelId) assertChannel(channelId);

  let init = { platform, auth_type: method, channel_id: channelId || null, api_key: apiKey || null, title };

  if (method === 'public') {
    if (!handle || !handle.trim()) { const e = new Error('Channel handle or URL required'); e.status = 400; throw e; }
    init.handle = handle.trim();
  } else if (method === 'manual') {
    init.title = title || handle || 'Manual account';
    init.handle = handle || null;
  } else {
    const e = new Error('Use the Connect flow for OAuth accounts'); e.status = 400; throw e;
  }

  const id = createAccount(init);
  // Pull an initial snapshot immediately (falls back to mock if no key).
  try { await syncAccount(id); } catch (err) { /* keep the account; surface on next sync */ }
  res.json({ account: getAccount(id, { withHistory: true }) });
}));

router.patch('/accounts/:id', wrap((req, res) => {
  const { channelId, title, apiKey } = req.body || {};
  if (channelId) assertChannel(channelId);
  const fields = {};
  if (channelId !== undefined) fields.channel_id = channelId || null;
  if (title !== undefined) fields.title = title;
  if (apiKey) fields.api_key = apiKey;
  updateAccountFields(req.params.id, fields);
  res.json({ account: getAccount(req.params.id, { withHistory: true }) });
}));

router.delete('/accounts/:id', wrap((req, res) => {
  deleteAccount(req.params.id);
  res.json({ ok: true });
}));

router.post('/accounts/:id/sync', wrap(async (req, res) => {
  res.json({ account: await syncAccount(req.params.id) });
}));

router.post('/accounts/:id/suggestions', wrap(async (req, res) => {
  res.json({ suggestions: await generateAccountSuggestions(req.params.id) });
}));

/* ── OAuth (Connect with Google) ────────────────────────── */

// Start: returns the consent URL. Optionally links to a content channel via state.
router.get('/auth/youtube/start', wrap((req, res) => {
  const provider = getProvider('youtube');
  const state = Buffer.from(JSON.stringify({ channelId: req.query.channelId || null, n: Date.now() })).toString('base64url');
  res.json({ url: provider.getAuthUrl(state) });
}));

// Callback: exchange code, create + sync the account, redirect back to the app.
router.get('/auth/youtube/callback', wrap(async (req, res) => {
  const { code, state, error } = req.query;
  const back = (qs) => res.redirect(`/connections?${qs}`);
  if (error) return back(`connected=error&msg=${encodeURIComponent(error)}`);
  if (!code) return back('connected=error&msg=missing_code');
  let channelId = null;
  try { channelId = JSON.parse(Buffer.from(state, 'base64url').toString()).channelId; } catch { /* ignore */ }
  if (channelId && !channelExists(channelId)) channelId = null;

  try {
    const provider = getProvider('youtube');
    const tokens = await provider.exchangeCode(code);
    const id = createAccount({
      platform: 'youtube', auth_type: 'oauth', channel_id: channelId,
      access_token: tokens.accessToken, refresh_token: tokens.refreshToken,
      token_expiry: tokens.expiry, scopes: tokens.scopes, title: 'YouTube (connecting…)',
    });
    await syncAccount(id);
    back(`connected=ok&account=${id}`);
  } catch (err) {
    back(`connected=error&msg=${encodeURIComponent(err.message)}`);
  }
}));

/* ── Dashboard ─────────────────────────────────────────── */

router.get('/dashboard', wrap((req, res) => {
  const out = {};
  for (const id of getChannelIds()) {
    const c = getChannel(id);
    const byStage = {};
    for (const s of PIPELINE_STAGES) {
      byStage[s] = db.prepare('SELECT COUNT(*) n FROM videos WHERE channel = ? AND stage = ?').get(id, s).n;
    }
    const weekCount = db.prepare(
      "SELECT COUNT(*) n FROM videos WHERE channel = ? AND created_at >= datetime('now', '-7 days')"
    ).get(id).n;
    const monthCount = db.prepare(
      "SELECT COUNT(*) n FROM videos WHERE channel = ? AND created_at >= datetime('now', '-30 days')"
    ).get(id).n;
    const queueDepth = db.prepare("SELECT COUNT(*) n FROM topics WHERE channel = ? AND status = 'queued'").get(id).n;
    const upcoming = db.prepare(
      "SELECT id, title, scheduled_at FROM videos WHERE channel = ? AND scheduled_at IS NOT NULL AND stage != 'published' ORDER BY scheduled_at ASC LIMIT 5"
    ).all(id);
    out[id] = {
      name: c.name, accent: c.accent,
      byStage, weekCount, monthCount, queueDepth, upcoming,
      total: db.prepare('SELECT COUNT(*) n FROM videos WHERE channel = ?').get(id).n,
      published: byStage.published,
    };
  }
  // Calendar feed: all scheduled/published videos with a date.
  const calendar = db.prepare(`SELECT id, channel, title, stage,
      COALESCE(published_at, scheduled_at) AS date FROM videos
      WHERE scheduled_at IS NOT NULL OR published_at IS NOT NULL
      ORDER BY date ASC`).all();
  res.json({ channels: out, calendar });
}));

/* ── helpers ───────────────────────────────────────────── */

function listTopics(channel, status) {
  let sql = 'SELECT * FROM topics WHERE 1=1';
  const params = [];
  if (channel) { sql += ' AND channel = ?'; params.push(channel); }
  if (status) { sql += ' AND status = ?'; params.push(status); }
  sql += ' ORDER BY opportunity DESC, created_at DESC';
  return db.prepare(sql).all(...params).map((t) => ({
    ...t,
    keywords: safeParse(t.keywords, []),
  }));
}

function getVideo(id) {
  const row = db.prepare('SELECT * FROM videos WHERE id = ?').get(id);
  return row ? serializeVideo(row) : null;
}

function serializeVideo(row) {
  const v = { ...row };
  for (const f of Object.keys(JSON_FIELDS)) v[f] = safeParse(row[f], f === 'shots_progress' ? {} : (f === 'shots' || f === 'captions' ? [] : null));
  if (row.cover_path) v.coverUrl = `/media/${row.cover_path}`;
  return v;
}

function safeParse(s, fallback) {
  if (s == null) return fallback;
  try { return JSON.parse(s); } catch { return fallback; }
}

export default router;
