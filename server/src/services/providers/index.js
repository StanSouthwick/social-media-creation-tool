import * as youtube from './youtube.js';

/**
 * Provider registry. To add a platform, implement the same interface
 * (capabilities, fetchPublicMetrics, fetchOAuthMetrics, mockMetrics, …) and
 * register it here.
 */
const PROVIDERS = { youtube };

// Stubs advertised in the UI as "coming soon" so the architecture is visible.
const PLANNED = [
  { id: 'tiktok', label: 'TikTok', oauth: false, publicKey: false, methods: ['manual'], planned: true },
  { id: 'instagram', label: 'Instagram', oauth: false, publicKey: false, methods: ['manual'], planned: true },
  { id: 'x', label: 'X / Twitter', oauth: false, publicKey: false, methods: ['manual'], planned: true },
];

export function getProvider(id) {
  const p = PROVIDERS[id];
  if (!p) { const e = new Error(`Unsupported platform: ${id}`); e.status = 400; throw e; }
  return p;
}

export function hasProvider(id) {
  return !!PROVIDERS[id];
}

export function listProviders() {
  const active = Object.values(PROVIDERS).map((p) => ({ ...p.capabilities(), planned: false }));
  return [...active, ...PLANNED];
}
