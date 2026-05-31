import db from '../db.js';
import { getProvider, hasProvider } from './providers/index.js';
import { getChannel, channelExists } from './channels.js';
import { benchmarks } from './insights.js';
import { generateSuggestions as aiSuggestions } from './anthropic.js';

/* ── Account CRUD ───────────────────────────────────────── */

export function listAccounts() {
  const rows = db.prepare('SELECT * FROM accounts ORDER BY created_at DESC').all();
  return rows.map((a) => serializeAccount(a, { withHistory: false }));
}

export function getAccount(id, opts = {}) {
  const row = db.prepare('SELECT * FROM accounts WHERE id = ?').get(id);
  if (!row) { const e = new Error('Account not found'); e.status = 404; throw e; }
  return serializeAccount(row, opts);
}

function rawAccount(id) {
  const row = db.prepare('SELECT * FROM accounts WHERE id = ?').get(id);
  if (!row) { const e = new Error('Account not found'); e.status = 404; throw e; }
  return row;
}

export function createAccount(input) {
  const platform = input.platform || 'youtube';
  if (!hasProvider(platform) && input.auth_type !== 'manual') {
    const e = new Error(`Unsupported platform: ${platform}`); e.status = 400; throw e;
  }
  if (input.channel_id && !channelExists(input.channel_id)) {
    const e = new Error('Linked channel does not exist'); e.status = 400; throw e;
  }
  const info = db.prepare(`INSERT INTO accounts
    (platform, channel_id, auth_type, external_id, handle, title, thumbnail_url, api_key,
     access_token, refresh_token, token_expiry, scopes, status)
    VALUES (@platform, @channel_id, @auth_type, @external_id, @handle, @title, @thumbnail_url, @api_key,
     @access_token, @refresh_token, @token_expiry, @scopes, @status)`).run({
    platform,
    channel_id: input.channel_id || null,
    auth_type: input.auth_type || 'public',
    external_id: input.external_id || null,
    handle: input.handle || null,
    title: input.title || input.handle || 'New account',
    thumbnail_url: input.thumbnail_url || null,
    api_key: input.api_key || null,
    access_token: input.access_token || null,
    refresh_token: input.refresh_token || null,
    token_expiry: input.token_expiry || null,
    scopes: input.scopes || null,
    status: 'connected',
  });
  return info.lastInsertRowid;
}

export function updateAccountFields(id, fields) {
  const allowed = ['channel_id', 'handle', 'title', 'thumbnail_url', 'api_key', 'external_id', 'access_token', 'refresh_token', 'token_expiry', 'status', 'last_error', 'last_synced_at'];
  const sets = [], params = [];
  for (const [k, v] of Object.entries(fields)) {
    if (allowed.includes(k)) { sets.push(`${k} = ?`); params.push(v); }
  }
  if (sets.length) db.prepare(`UPDATE accounts SET ${sets.join(', ')} WHERE id = ?`).run(...params, id);
}

export function deleteAccount(id) {
  db.prepare('DELETE FROM metrics_snapshots WHERE account_id = ?').run(id);
  db.prepare('DELETE FROM suggestions WHERE account_id = ?').run(id);
  db.prepare('DELETE FROM accounts WHERE id = ?').run(id);
  return true;
}

/* ── Sync: pull metrics, store a snapshot ───────────────── */

export async function syncAccount(id) {
  const account = rawAccount(id);
  let result;
  try {
    result = await pullMetrics(account);
  } catch (err) {
    if (err.message === 'NO_YT_KEY') {
      // No public API key configured → fall back to mock so the UI still works.
      const provider = getProvider(account.platform);
      result = provider.mockMetrics(account);
    } else {
      updateAccountFields(id, { status: 'error', last_error: err.message });
      throw err;
    }
  }

  // Update profile fields if the provider learned them.
  const prof = result.profile || {};
  updateAccountFields(id, {
    status: 'connected', last_error: null, last_synced_at: new Date().toISOString(),
    ...(prof.externalId ? { external_id: prof.externalId } : {}),
    ...(prof.title ? { title: prof.title } : {}),
    ...(prof.handle ? { handle: prof.handle } : {}),
    ...(prof.thumbnail ? { thumbnail_url: prof.thumbnail } : {}),
  });

  const m = result.metrics;
  db.prepare(`INSERT INTO metrics_snapshots
    (account_id, subscribers, views, video_count, watch_time_min, avg_view_pct, ctr, avg_view_dur, est_revenue, rpm, source, extra)
    VALUES (@account_id, @subscribers, @views, @video_count, @watch_time_min, @avg_view_pct, @ctr, @avg_view_dur, @est_revenue, @rpm, @source, @extra)`).run({
    account_id: id,
    subscribers: m.subscribers ?? null, views: m.views ?? null, video_count: m.video_count ?? null,
    watch_time_min: m.watch_time_min ?? null, avg_view_pct: m.avg_view_pct ?? null, ctr: m.ctr ?? null,
    avg_view_dur: m.avg_view_dur ?? null, est_revenue: m.est_revenue ?? null, rpm: m.rpm ?? null,
    source: m.source || 'mock', extra: JSON.stringify(m.extra || {}),
  });

  return getAccount(id, { withHistory: true });
}

async function pullMetrics(account) {
  const provider = getProvider(account.platform);
  if (account.auth_type === 'oauth' && account.access_token) {
    return provider.fetchOAuthMetrics(account, (fields) => updateAccountFields(account.id, fields));
  }
  if (account.auth_type === 'manual') {
    return provider.mockMetrics(account);
  }
  return provider.fetchPublicMetrics(account);
}

/* ── AI suggestions ─────────────────────────────────────── */

export async function generateAccountSuggestions(id) {
  const account = rawAccount(id);
  const latest = latestSnapshot(id);
  const channel = account.channel_id && channelExists(account.channel_id) ? getChannel(account.channel_id) : null;
  const bench = channel ? benchmarks(channel.id) : null;
  const extra = safeParse(latest?.extra, {});

  const ctx = {
    accountTitle: account.title,
    platform: account.platform,
    channelName: channel?.name,
    niche: channel?.niche,
    tone: channel?.tone,
    metrics: latest ? {
      subscribers: latest.subscribers, views: latest.views, videoCount: latest.video_count,
      ctr: latest.ctr, avgViewPct: latest.avg_view_pct, avgViewDur: latest.avg_view_dur,
      estRevenue: latest.est_revenue, rpm: latest.rpm,
      avgViewsPerVideo: extra.avgViewsPerVideo, source: latest.source,
    } : null,
    topVideos: extra.topVideos || [],
    benchmarks: bench,
  };

  const result = await aiSuggestions(ctx);
  db.prepare('INSERT INTO suggestions (account_id, content, summary, generated_by) VALUES (?, ?, ?, ?)')
    .run(id, JSON.stringify(result.items), result.summary, result.generatedBy);
  return { ...result, accountId: id, createdAt: new Date().toISOString() };
}

export function latestSuggestions(id) {
  const row = db.prepare('SELECT * FROM suggestions WHERE account_id = ? ORDER BY created_at DESC LIMIT 1').get(id);
  if (!row) return null;
  return { items: safeParse(row.content, []), summary: row.summary, generatedBy: row.generated_by, createdAt: row.created_at };
}

/* ── serialization ──────────────────────────────────────── */

function latestSnapshot(id) {
  return db.prepare('SELECT * FROM metrics_snapshots WHERE account_id = ? ORDER BY captured_at DESC LIMIT 1').get(id);
}

function serializeAccount(a, { withHistory = true } = {}) {
  const snaps = db.prepare('SELECT * FROM metrics_snapshots WHERE account_id = ? ORDER BY captured_at ASC').all(a.id);
  const latest = snaps[snaps.length - 1] || null;
  const prev = snaps.length > 1 ? snaps[snaps.length - 2] : null;

  const metrics = latest ? {
    subscribers: latest.subscribers, views: latest.views, videoCount: latest.video_count,
    watchTimeMin: latest.watch_time_min, avgViewPct: latest.avg_view_pct, ctr: latest.ctr,
    avgViewDur: latest.avg_view_dur, estRevenue: latest.est_revenue, rpm: latest.rpm,
    source: latest.source, capturedAt: latest.captured_at,
    extra: safeParse(latest.extra, {}),
  } : null;

  const delta = (latest && prev) ? {
    subscribers: diff(latest.subscribers, prev.subscribers),
    views: diff(latest.views, prev.views),
    videoCount: diff(latest.video_count, prev.video_count),
  } : null;

  const out = {
    id: a.id, platform: a.platform, channelId: a.channel_id, authType: a.auth_type,
    externalId: a.external_id, handle: a.handle, title: a.title, thumbnailUrl: a.thumbnail_url,
    status: a.status, lastError: a.last_error, lastSyncedAt: a.last_synced_at, createdAt: a.created_at,
    hasApiKey: !!a.api_key, isMock: latest?.source === 'mock',
    metrics, delta,
    sparkline: snaps.slice(-12).map((s) => s.subscribers ?? s.views ?? 0),
    suggestions: latestSuggestions(a.id),
  };
  if (withHistory) {
    out.history = snaps.map((s) => ({ capturedAt: s.captured_at, subscribers: s.subscribers, views: s.views, videoCount: s.video_count, source: s.source }));
  }
  return out;
}

function diff(now, before) {
  if (now == null || before == null) return null;
  const abs = now - before;
  const pct = before ? Math.round((abs / before) * 1000) / 10 : null;
  return { abs, pct };
}
function safeParse(s, fb) { try { return JSON.parse(s) ?? fb; } catch { return fb; } }
