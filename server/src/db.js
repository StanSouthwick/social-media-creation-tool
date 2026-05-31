import Database from 'better-sqlite3';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdirSync } from 'node:fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataDir = join(__dirname, '..', 'data');
mkdirSync(dataDir, { recursive: true });
mkdirSync(join(dataDir, 'media'), { recursive: true });

export const MEDIA_DIR = join(dataDir, 'media');

const db = new Database(join(dataDir, 'pipeline.db'));
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY,
    value TEXT
  );

  CREATE TABLE IF NOT EXISTS topics (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    channel          TEXT NOT NULL,
    title            TEXT NOT NULL,
    summary          TEXT,
    keywords         TEXT,            -- JSON array of SEO keywords
    search_volume    TEXT,            -- human label e.g. "High (~40k/mo)"
    score_volume     INTEGER,         -- 0-100
    score_velocity   INTEGER,         -- 0-100 (trending speed)
    score_competition INTEGER,        -- 0-100 (higher = MORE competition = worse)
    score_relevance  INTEGER,         -- 0-100 (audience fit)
    opportunity      INTEGER,         -- 0-100 composite
    angle            TEXT,            -- suggested take
    status           TEXT DEFAULT 'suggested', -- suggested | queued
    source           TEXT,            -- where it came from
    created_at       TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS videos (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    channel       TEXT NOT NULL,
    topic_id      INTEGER,
    title         TEXT NOT NULL,
    stage         TEXT DEFAULT 'script',  -- research|script|shots|assembly|scheduled|published
    script        TEXT,                   -- JSON: { narration, wordCount, ... }
    shots         TEXT,                   -- JSON array of shot prompt objects
    captions      TEXT,                   -- JSON array of caption overlay objects
    assembly      TEXT,                   -- JSON: CapCut timeline/assembly notes
    metadata      TEXT,                   -- JSON: titles/description/tags/hashtags
    shots_progress TEXT,                  -- JSON: { "0": true, ... } generated checklist
    cover_path    TEXT,                   -- relative media path of generated cover
    scheduled_at  TEXT,
    published_at  TEXT,
    created_at    TEXT DEFAULT (datetime('now')),
    updated_at    TEXT DEFAULT (datetime('now'))
  );

  -- Content channels (seeded from BUILTIN_CHANNELS, then user-extensible).
  CREATE TABLE IF NOT EXISTS channels (
    id                TEXT PRIMARY KEY,
    name              TEXT NOT NULL,
    tagline           TEXT,
    accent            TEXT,
    accent_secondary  TEXT,
    theme             TEXT,
    niche             TEXT,
    tone              TEXT,
    visual_style      TEXT,
    audience          TEXT,
    caption_font      TEXT,
    seo_seeds         TEXT,    -- JSON array
    base_hashtags     TEXT,    -- JSON array
    sources           TEXT,    -- JSON array
    script_system     TEXT,
    builtin           INTEGER DEFAULT 0,
    sort_order        INTEGER DEFAULT 0,
    created_at        TEXT DEFAULT (datetime('now'))
  );

  -- Connected social accounts (e.g. a real YouTube channel) that we pull
  -- live metrics from. Optionally linked to a content channel.
  CREATE TABLE IF NOT EXISTS accounts (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    platform       TEXT NOT NULL DEFAULT 'youtube',
    channel_id     TEXT,            -- FK -> channels.id (nullable)
    auth_type      TEXT NOT NULL,   -- oauth | public | manual
    external_id    TEXT,            -- platform channel id (e.g. UC...)
    handle         TEXT,
    title          TEXT,
    thumbnail_url  TEXT,
    api_key        TEXT,            -- per-account public Data API key (optional)
    access_token   TEXT,
    refresh_token  TEXT,
    token_expiry   TEXT,
    scopes         TEXT,
    status         TEXT DEFAULT 'connected',  -- connected | error | needs_auth
    last_error     TEXT,
    last_synced_at TEXT,
    created_at     TEXT DEFAULT (datetime('now'))
  );

  -- Time-series metric snapshots per account (for deltas + sparklines).
  CREATE TABLE IF NOT EXISTS metrics_snapshots (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    account_id    INTEGER NOT NULL,
    captured_at   TEXT DEFAULT (datetime('now')),
    subscribers   INTEGER,
    views         INTEGER,
    video_count   INTEGER,
    watch_time_min REAL,
    avg_view_pct  REAL,
    ctr           REAL,
    avg_view_dur  REAL,            -- seconds
    est_revenue   REAL,
    rpm           REAL,
    source        TEXT,            -- oauth | public | mock
    extra         TEXT             -- JSON (top videos, per-day series, etc.)
  );

  -- AI improvement suggestions per account.
  CREATE TABLE IF NOT EXISTS suggestions (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    account_id   INTEGER NOT NULL,
    created_at   TEXT DEFAULT (datetime('now')),
    content      TEXT,             -- JSON array of { title, detail, impact, effort }
    summary      TEXT,
    generated_by TEXT
  );

  CREATE INDEX IF NOT EXISTS idx_topics_channel ON topics(channel);
  CREATE INDEX IF NOT EXISTS idx_videos_channel ON videos(channel);
  CREATE INDEX IF NOT EXISTS idx_videos_stage ON videos(stage);
  CREATE INDEX IF NOT EXISTS idx_snap_account ON metrics_snapshots(account_id, captured_at);
  CREATE INDEX IF NOT EXISTS idx_accounts_platform ON accounts(platform);
`);

export default db;

/* ── Settings helpers ───────────────────────────────────────── */

const SECRET_KEYS = ['anthropicApiKey', 'huggingfaceApiKey', 'higgsfieldApiKey', 'higgsfieldApiSecret', 'youtubeApiKey', 'googleClientSecret'];

export function getSetting(key) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : null;
}

export function setSetting(key, value) {
  db.prepare(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  ).run(key, value == null ? null : String(value));
}

export function getAllSettings() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const out = {};
  for (const r of rows) out[r.key] = r.value;
  return out;
}

/** Returns settings with secrets masked for safe transport to the client. */
export function getSafeSettings() {
  const all = getAllSettings();
  const out = {};
  for (const [k, v] of Object.entries(all)) {
    if (SECRET_KEYS.includes(k)) {
      out[k] = v ? maskSecret(v) : '';
      out[`${k}__set`] = !!v;
    } else {
      out[k] = v;
    }
  }
  // Make sure secret flags exist even when never set.
  for (const k of SECRET_KEYS) {
    if (!(`${k}__set` in out)) out[`${k}__set`] = !!all[k];
    if (!(k in out)) out[k] = '';
  }
  return out;
}

export function maskSecret(s) {
  if (!s) return '';
  if (s.length <= 8) return '••••';
  return `${s.slice(0, 4)}••••${s.slice(-4)}`;
}

export const SECRET_SETTING_KEYS = SECRET_KEYS;
