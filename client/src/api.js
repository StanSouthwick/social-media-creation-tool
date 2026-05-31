const BASE = '/api';

async function req(path, opts = {}) {
  const res = await fetch(BASE + path, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
  return data;
}

export const api = {
  // system
  channels: () => req('/channels'),
  createChannel: (body) => req('/channels', { method: 'POST', body }),
  updateChannel: (id, body) => req(`/channels/${id}`, { method: 'PATCH', body }),
  deleteChannel: (id) => req(`/channels/${id}`, { method: 'DELETE' }),
  status: () => req('/status'),
  providers: () => req('/providers'),
  getSettings: () => req('/settings'),
  saveSettings: (body) => req('/settings', { method: 'PUT', body }),
  higgsfield: () => req('/higgsfield/status'),

  // connected accounts (live metrics)
  accounts: () => req('/accounts'),
  account: (id) => req(`/accounts/${id}`),
  addAccount: (body) => req('/accounts', { method: 'POST', body }),
  updateAccount: (id, body) => req(`/accounts/${id}`, { method: 'PATCH', body }),
  deleteAccount: (id) => req(`/accounts/${id}`, { method: 'DELETE' }),
  syncAccount: (id) => req(`/accounts/${id}/sync`, { method: 'POST' }),
  accountSuggestions: (id) => req(`/accounts/${id}/suggestions`, { method: 'POST' }),
  youtubeAuthStart: (channelId) => req(`/auth/youtube/start?${qs({ channelId })}`),

  // trends + topics
  scanTrends: (channel) => req('/trends/scan', { method: 'POST', body: { channel } }),
  topics: (channel, status) => req(`/topics?${qs({ channel, status })}`),
  deleteTopic: (id) => req(`/topics/${id}`, { method: 'DELETE' }),
  queueTopic: (id) => req(`/topics/${id}/queue`, { method: 'POST' }),

  // videos
  videos: (params) => req(`/videos?${qs(params)}`),
  video: (id) => req(`/videos/${id}`),
  createVideo: (body) => req('/videos', { method: 'POST', body }),
  updateVideo: (id, body) => req(`/videos/${id}`, { method: 'PATCH', body }),
  deleteVideo: (id) => req(`/videos/${id}`, { method: 'DELETE' }),
  generateScript: (id) => req(`/videos/${id}/generate-script`, { method: 'POST' }),
  generateMetadata: (id) => req(`/videos/${id}/generate-metadata`, { method: 'POST' }),
  setShotProgress: (id, index, done) => req(`/videos/${id}/shot-progress`, { method: 'PATCH', body: { index, done } }),
  generateCover: (id, prompt) => req(`/videos/${id}/cover`, { method: 'POST', body: { prompt } }),

  // insights
  postingTimes: (channel) => req(`/posting-times?${qs({ channel })}`),
  benchmarks: (channel) => req(`/benchmarks?${qs({ channel })}`),
  dashboard: () => req('/dashboard'),
};

function qs(params = {}) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v != null && v !== '') p.set(k, v);
  return p.toString();
}
