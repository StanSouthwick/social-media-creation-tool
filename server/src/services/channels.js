import db from '../db.js';
import { BUILTIN_CHANNELS, deriveChannelDefaults, slugify } from '../config/channels.js';

/**
 * Database-backed content channels with a synchronous in-memory cache so the
 * rest of the codebase can keep calling getChannel(id) cheaply. Seeds the two
 * built-in channels on first run, then lets users add/edit/remove channels.
 */
let cache = new Map();

function rowToChannel(r) {
  return {
    id: r.id,
    name: r.name,
    tagline: r.tagline,
    accent: r.accent,
    accentSecondary: r.accent_secondary,
    theme: r.theme,
    niche: r.niche,
    tone: r.tone,
    visualStyle: r.visual_style,
    audience: r.audience,
    captionFont: r.caption_font,
    seoSeeds: safeArr(r.seo_seeds),
    baseHashtags: safeArr(r.base_hashtags),
    sources: safeArr(r.sources),
    scriptSystem: r.script_system,
    builtin: !!r.builtin,
    sortOrder: r.sort_order,
  };
}

function safeArr(s) { try { return JSON.parse(s) || []; } catch { return []; } }

const insertStmt = db.prepare(`INSERT INTO channels
  (id, name, tagline, accent, accent_secondary, theme, niche, tone, visual_style,
   audience, caption_font, seo_seeds, base_hashtags, sources, script_system, builtin, sort_order)
  VALUES (@id, @name, @tagline, @accent, @accentSecondary, @theme, @niche, @tone, @visualStyle,
   @audience, @captionFont, @seoSeeds, @baseHashtags, @sources, @scriptSystem, @builtin, @sortOrder)`);

function persist(ch) {
  insertStmt.run({
    ...ch,
    seoSeeds: JSON.stringify(ch.seoSeeds || []),
    baseHashtags: JSON.stringify(ch.baseHashtags || []),
    sources: JSON.stringify(ch.sources || []),
    builtin: ch.builtin ? 1 : 0,
    sortOrder: ch.sortOrder || 0,
  });
}

export function loadChannels() {
  // Seed built-ins once.
  const count = db.prepare('SELECT COUNT(*) n FROM channels').get().n;
  if (count === 0) {
    BUILTIN_CHANNELS.forEach((c, i) => persist({ ...c, builtin: true, sortOrder: i }));
  }
  cache = new Map();
  for (const r of db.prepare('SELECT * FROM channels ORDER BY sort_order, created_at').all()) {
    cache.set(r.id, rowToChannel(r));
  }
  return cache;
}

export function listChannels() {
  return [...cache.values()];
}

export function getChannels() {
  const out = {};
  for (const [id, c] of cache) out[id] = c;
  return out;
}

export function getChannelIds() {
  return [...cache.keys()];
}

export function getChannel(id) {
  const c = cache.get(id);
  if (!c) { const e = new Error(`Unknown channel: ${id}`); e.status = 400; throw e; }
  return c;
}

export function channelExists(id) {
  return cache.has(id);
}

export function createChannel(input) {
  const defaults = deriveChannelDefaults(input);
  let id = input.id ? slugify(input.id) : slugify(defaults.name);
  // Ensure unique id.
  let base = id, n = 2;
  while (cache.has(id)) id = `${base}-${n++}`;
  const sortOrder = listChannels().length;
  const ch = { id, ...defaults, builtin: false, sortOrder };
  persist(ch);
  loadChannels();
  return getChannel(id);
}

const ALLOWED_UPDATE = {
  name: 'name', tagline: 'tagline', accent: 'accent', accentSecondary: 'accent_secondary',
  theme: 'theme', niche: 'niche', tone: 'tone', visualStyle: 'visual_style', audience: 'audience',
  captionFont: 'caption_font', scriptSystem: 'script_system',
};
const ALLOWED_JSON = { seoSeeds: 'seo_seeds', baseHashtags: 'base_hashtags', sources: 'sources' };

export function updateChannel(id, patch) {
  if (!cache.has(id)) { const e = new Error('Channel not found'); e.status = 404; throw e; }
  const sets = [], params = [];
  for (const [k, v] of Object.entries(patch)) {
    if (ALLOWED_UPDATE[k]) { sets.push(`${ALLOWED_UPDATE[k]} = ?`); params.push(v); }
    else if (ALLOWED_JSON[k]) { sets.push(`${ALLOWED_JSON[k]} = ?`); params.push(JSON.stringify(v || [])); }
  }
  if (sets.length) {
    db.prepare(`UPDATE channels SET ${sets.join(', ')} WHERE id = ?`).run(...params, id);
    loadChannels();
  }
  return getChannel(id);
}

export function deleteChannel(id) {
  const ch = cache.get(id);
  if (!ch) { const e = new Error('Channel not found'); e.status = 404; throw e; }
  if (ch.builtin) { const e = new Error('Built-in channels cannot be deleted'); e.status = 400; throw e; }
  const videoCount = db.prepare('SELECT COUNT(*) n FROM videos WHERE channel = ?').get(id).n;
  if (videoCount > 0) { const e = new Error(`Channel has ${videoCount} video(s); delete or reassign them first`); e.status = 400; throw e; }
  db.prepare('DELETE FROM channels WHERE id = ?').run(id);
  db.prepare('UPDATE accounts SET channel_id = NULL WHERE channel_id = ?').run(id);
  loadChannels();
  return true;
}

// Load on import.
loadChannels();
