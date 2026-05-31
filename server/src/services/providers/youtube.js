import { youtubeApiKey, googleClientId, googleClientSecret, googleRedirectUri } from '../keys.js';

/**
 * YouTube provider. Three metric paths, in order of richness:
 *   - oauth  : full private analytics (watch time, avg view %, est. revenue)
 *   - public : public stats via a Data API key (subs, views, video count)
 *   - mock   : deterministic believable numbers so the UI works with no creds
 *
 * Written to be one of several providers — see providers/index.js. Other
 * platforms (TikTok, Instagram, X) can implement the same interface.
 */

export const id = 'youtube';
export const label = 'YouTube';

const OAUTH_SCOPES = [
  'https://www.googleapis.com/auth/youtube.readonly',
  'https://www.googleapis.com/auth/yt-analytics.readonly',
  'https://www.googleapis.com/auth/yt-analytics-monetary.readonly',
];

export function oauthConfigured() {
  return !!(googleClientId() && googleClientSecret());
}

export function capabilities() {
  return {
    id, label,
    oauth: oauthConfigured(),
    publicKey: !!youtubeApiKey(),
    methods: ['oauth', 'public', 'manual'],
  };
}

/* ── OAuth ──────────────────────────────────────────────── */

export function getAuthUrl(state) {
  if (!oauthConfigured()) throw httpErr(400, 'Google OAuth is not configured. Add GOOGLE_CLIENT_ID/SECRET in Settings.');
  const p = new URLSearchParams({
    client_id: googleClientId(),
    redirect_uri: googleRedirectUri(),
    response_type: 'code',
    scope: OAUTH_SCOPES.join(' '),
    access_type: 'offline',
    include_granted_scopes: 'true',
    prompt: 'consent',
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p.toString()}`;
}

export async function exchangeCode(code) {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: googleClientId(),
      client_secret: googleClientSecret(),
      redirect_uri: googleRedirectUri(),
      grant_type: 'authorization_code',
    }),
  });
  const data = await res.json();
  if (!res.ok) throw httpErr(400, `Token exchange failed: ${data.error_description || data.error || res.status}`);
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiry: new Date(Date.now() + (data.expires_in || 3500) * 1000).toISOString(),
    scopes: data.scope,
  };
}

async function refreshAccessToken(account) {
  if (!account.refresh_token) throw httpErr(401, 'No refresh token; reconnect this account.');
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      refresh_token: account.refresh_token,
      client_id: googleClientId(),
      client_secret: googleClientSecret(),
      grant_type: 'refresh_token',
    }),
  });
  const data = await res.json();
  if (!res.ok) throw httpErr(401, `Token refresh failed: ${data.error || res.status}`);
  return { accessToken: data.access_token, expiry: new Date(Date.now() + (data.expires_in || 3500) * 1000).toISOString() };
}

async function validAccessToken(account, onUpdate) {
  const expired = !account.token_expiry || new Date(account.token_expiry).getTime() < Date.now() + 60000;
  if (!expired) return account.access_token;
  const { accessToken, expiry } = await refreshAccessToken(account);
  if (onUpdate) onUpdate({ access_token: accessToken, token_expiry: expiry });
  return accessToken;
}

/* ── Public resolution + metrics (Data API key) ─────────── */

function parseHandle(input) {
  const s = String(input).trim();
  const chMatch = s.match(/channel\/(UC[\w-]+)/);
  if (chMatch) return { type: 'id', value: chMatch[1] };
  const handleMatch = s.match(/@([\w.-]+)/);
  if (handleMatch) return { type: 'handle', value: handleMatch[1] };
  if (/^UC[\w-]{20,}$/.test(s)) return { type: 'id', value: s };
  return { type: 'handle', value: s.replace(/^@/, '') };
}

export async function resolveChannel(input, apiKeyOverride) {
  const key = apiKeyOverride || youtubeApiKey();
  if (!key) throw httpErr(400, 'NO_YT_KEY');
  const { type, value } = parseHandle(input);
  const base = 'https://www.googleapis.com/youtube/v3/channels';
  const part = 'snippet,statistics,contentDetails';
  let url = type === 'id'
    ? `${base}?part=${part}&id=${encodeURIComponent(value)}&key=${key}`
    : `${base}?part=${part}&forHandle=@${encodeURIComponent(value)}&key=${key}`;
  let json = await getJson(url);
  if (!json.items?.length && type === 'handle') {
    // Fallback: search for the channel.
    const s = await getJson(`https://www.googleapis.com/youtube/v3/search?part=snippet&type=channel&maxResults=1&q=${encodeURIComponent(value)}&key=${key}`);
    const chId = s.items?.[0]?.id?.channelId;
    if (chId) json = await getJson(`${base}?part=${part}&id=${chId}&key=${key}`);
  }
  const item = json.items?.[0];
  if (!item) throw httpErr(404, `No YouTube channel found for "${input}".`);
  return normaliseChannelItem(item);
}

function normaliseChannelItem(item) {
  return {
    externalId: item.id,
    title: item.snippet?.title,
    handle: item.snippet?.customUrl,
    thumbnail: item.snippet?.thumbnails?.default?.url || item.snippet?.thumbnails?.medium?.url,
    uploadsPlaylist: item.contentDetails?.relatedPlaylists?.uploads,
    statistics: item.statistics,
  };
}

async function recentVideos(uploadsPlaylist, key, max = 6) {
  if (!uploadsPlaylist) return [];
  const pl = await getJson(`https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=${max}&playlistId=${uploadsPlaylist}&key=${key}`);
  const ids = (pl.items || []).map((i) => i.contentDetails?.videoId).filter(Boolean);
  if (!ids.length) return [];
  const vids = await getJson(`https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,contentDetails&id=${ids.join(',')}&key=${key}`);
  return (vids.items || []).map((v) => ({
    id: v.id,
    title: v.snippet?.title,
    publishedAt: v.snippet?.publishedAt,
    views: num(v.statistics?.viewCount),
    likes: num(v.statistics?.likeCount),
    comments: num(v.statistics?.commentCount),
    duration: v.contentDetails?.duration,
  }));
}

export async function fetchPublicMetrics(account) {
  const key = account.api_key || youtubeApiKey();
  if (!key) throw httpErr(400, 'NO_YT_KEY');
  const ch = await resolveChannel(account.external_id || account.handle, key);
  const videos = await recentVideos(ch.uploadsPlaylist, key).catch(() => []);
  const subs = num(ch.statistics?.subscriberCount);
  const views = num(ch.statistics?.viewCount);
  const videoCount = num(ch.statistics?.videoCount);
  return {
    profile: { externalId: ch.externalId, title: ch.title, handle: ch.handle, thumbnail: ch.thumbnail },
    metrics: {
      subscribers: subs, views, video_count: videoCount,
      avg_view_dur: null, avg_view_pct: null, ctr: null, watch_time_min: null, est_revenue: null, rpm: null,
      source: 'public',
      extra: { topVideos: videos.slice(0, 5), avgViewsPerVideo: videoCount ? Math.round(views / videoCount) : null },
    },
  };
}

/* ── OAuth metrics (Data + Analytics API) ───────────────── */

export async function fetchOAuthMetrics(account, onUpdate) {
  const token = await validAccessToken(account, onUpdate);
  const auth = { Authorization: `Bearer ${token}` };

  const chJson = await getJson('https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics,contentDetails&mine=true', auth);
  const ch = normaliseChannelItem(chJson.items?.[0] || {});
  const videos = await recentVideosOauth(ch.uploadsPlaylist, auth).catch(() => []);

  const end = new Date().toISOString().slice(0, 10);
  const start = new Date(Date.now() - 28 * 864e5).toISOString().slice(0, 10);
  const analytics = await fetchAnalytics(start, end, auth).catch(() => ({}));

  const views = num(ch.statistics?.viewCount);
  const videoCount = num(ch.statistics?.videoCount);
  return {
    profile: { externalId: ch.externalId, title: ch.title, handle: ch.handle, thumbnail: ch.thumbnail },
    metrics: {
      subscribers: num(ch.statistics?.subscriberCount),
      views, video_count: videoCount,
      watch_time_min: analytics.estimatedMinutesWatched ?? null,
      avg_view_dur: analytics.averageViewDuration ?? null,
      avg_view_pct: analytics.averageViewPercentage ?? null,
      ctr: analytics.cardClickRate ?? null,
      est_revenue: analytics.estimatedRevenue ?? null,
      rpm: analytics.estimatedRevenue && analytics.views ? round2((analytics.estimatedRevenue / analytics.views) * 1000) : null,
      source: 'oauth',
      extra: { topVideos: videos.slice(0, 5), window: '28d', subscribersGained: analytics.subscribersGained ?? null },
    },
  };
}

async function fetchAnalytics(start, end, auth) {
  const metrics = ['views', 'estimatedMinutesWatched', 'averageViewDuration', 'averageViewPercentage', 'subscribersGained', 'estimatedRevenue'];
  const url = `https://youtubeanalytics.googleapis.com/v2/reports?ids=channel==MINE&startDate=${start}&endDate=${end}&metrics=${metrics.join(',')}`;
  let json;
  try {
    json = await getJson(url, auth);
  } catch {
    // Retry without monetary metric (channel may not be monetised / lacks scope).
    const m2 = metrics.filter((m) => m !== 'estimatedRevenue');
    json = await getJson(`https://youtubeanalytics.googleapis.com/v2/reports?ids=channel==MINE&startDate=${start}&endDate=${end}&metrics=${m2.join(',')}`, auth);
  }
  const cols = (json.columnHeaders || []).map((c) => c.name);
  const row = json.rows?.[0] || [];
  const out = {};
  cols.forEach((c, i) => { out[c] = row[i]; });
  return out;
}

async function recentVideosOauth(uploadsPlaylist, auth, max = 6) {
  if (!uploadsPlaylist) return [];
  const pl = await getJson(`https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=${max}&playlistId=${uploadsPlaylist}`, auth);
  const ids = (pl.items || []).map((i) => i.contentDetails?.videoId).filter(Boolean);
  if (!ids.length) return [];
  const vids = await getJson(`https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&id=${ids.join(',')}`, auth);
  return (vids.items || []).map((v) => ({ id: v.id, title: v.snippet?.title, views: num(v.statistics?.viewCount), publishedAt: v.snippet?.publishedAt }));
}

/* ── Mock (no credentials) ──────────────────────────────── */

export function mockMetrics(account) {
  const seed = hash(`${account.handle || account.title || account.id}`);
  const rnd = mulberry32(seed);
  const subs = 800 + Math.floor(rnd() * 60000);
  const videoCount = 20 + Math.floor(rnd() * 180);
  const avgViews = 1500 + Math.floor(rnd() * 40000);
  const views = avgViews * videoCount;
  const topVideos = Array.from({ length: 5 }, (_, i) => ({
    id: `mock${i}`,
    title: ['The mistake everyone makes', 'I tried it for 7 days', 'Nobody talks about this', 'Watch before you post', 'The 1% trick'][i],
    views: Math.floor(avgViews * (0.4 + rnd() * 2.5)),
    publishedAt: new Date(Date.now() - i * 5 * 864e5).toISOString(),
  })).sort((a, b) => b.views - a.views);
  return {
    profile: {},
    metrics: {
      subscribers: subs, views, video_count: videoCount,
      watch_time_min: Math.floor(views * (0.4 + rnd() * 0.4)),
      avg_view_dur: round2(18 + rnd() * 22),
      avg_view_pct: round2(45 + rnd() * 40),
      ctr: round2(4 + rnd() * 8),
      est_revenue: round2(subs * (0.002 + rnd() * 0.01)),
      rpm: round2(0.8 + rnd() * 3.5),
      source: 'mock',
      extra: { topVideos, sample: true },
    },
  };
}

/* ── helpers ────────────────────────────────────────────── */

async function getJson(url, headers = {}) {
  const res = await fetch(url, { headers });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = json.error?.message || json.error || `HTTP ${res.status}`;
    throw httpErr(res.status, `YouTube API: ${msg}`);
  }
  return json;
}
function num(v) { const n = Number(v); return Number.isFinite(n) ? n : null; }
function round2(n) { return Math.round(n * 100) / 100; }
function httpErr(status, msg) { const e = new Error(msg); e.status = status; return e; }
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
