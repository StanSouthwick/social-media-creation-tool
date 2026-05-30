import { higgsfieldKey, higgsfieldSecret } from './keys.js';

/**
 * Higgsfield does not expose a stable public generation REST API for
 * third-party apps at time of writing, so the pipeline uses the
 * guided-workflow path: copy prompts, open Higgsfield, tick off each shot.
 * Credentials are still stored so we can light up direct generation the
 * moment an API becomes available (wire it into `generateClip`).
 */
export function higgsfieldStatus() {
  const connected = !!(higgsfieldKey() && higgsfieldSecret());
  return {
    connected,
    mode: 'guided', // 'guided' | 'api'
    openUrl: 'https://higgsfield.ai/',
    message: connected
      ? 'Credentials stored. Using the guided workflow — copy each prompt into Higgsfield and tick it off here.'
      : 'Add your Higgsfield credentials in Settings to keep them handy. The guided workflow works either way.',
  };
}
