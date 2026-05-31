import { getSetting } from '../db.js';

/**
 * Resolve a credential: in-app Settings (DB) takes priority over env vars,
 * so a user can configure everything from the UI without touching .env.
 */
export function resolveKey(settingKey, envKey) {
  const fromDb = getSetting(settingKey);
  if (fromDb && fromDb.trim()) return fromDb.trim();
  const fromEnv = envKey ? process.env[envKey] : null;
  return fromEnv && fromEnv.trim() ? fromEnv.trim() : null;
}

export const anthropicKey = () => resolveKey('anthropicApiKey', 'ANTHROPIC_API_KEY');
export const huggingfaceKey = () => resolveKey('huggingfaceApiKey', 'HUGGINGFACE_API_KEY');
export const higgsfieldKey = () => resolveKey('higgsfieldApiKey', 'HIGGSFIELD_API_KEY');
export const higgsfieldSecret = () => resolveKey('higgsfieldApiSecret', 'HIGGSFIELD_API_SECRET');

// YouTube / Google
export const youtubeApiKey = () => resolveKey('youtubeApiKey', 'YOUTUBE_API_KEY');
export const googleClientId = () => resolveKey('googleClientId', 'GOOGLE_CLIENT_ID');
export const googleClientSecret = () => resolveKey('googleClientSecret', 'GOOGLE_CLIENT_SECRET');
export const googleRedirectUri = () =>
  resolveKey('googleRedirectUri', 'GOOGLE_REDIRECT_URI') ||
  `http://localhost:${process.env.PORT || 4000}/api/auth/youtube/callback`;
