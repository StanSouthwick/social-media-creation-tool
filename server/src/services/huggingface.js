import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { MEDIA_DIR } from '../db.js';
import { huggingfaceKey } from './keys.js';
import { getChannel } from '../config/channels.js';

const FLUX_MODEL = process.env.HF_IMAGE_MODEL || 'black-forest-labs/FLUX.1-schnell';

export function hasHuggingface() {
  return !!huggingfaceKey();
}

/**
 * Generate a 9:16 cover image via HuggingFace FLUX.1-schnell.
 * Returns { file } relative media path, or throws with a clear message.
 */
export async function generateCover(channelId, { title, prompt }) {
  const key = huggingfaceKey();
  if (!key) throw new Error('NO_HF_KEY');
  const channel = getChannel(channelId);

  const fullPrompt =
    prompt ||
    `Vertical 9:16 YouTube Shorts cover background for "${title}". ${channel.visualStyle} ` +
      `Striking, high-contrast, cinematic, leaves clear negative space at top and bottom for text added later. ` +
      `No readable text or lettering in the image.`;

  const res = await fetch(`https://api-inference.huggingface.co/models/${FLUX_MODEL}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      inputs: fullPrompt,
      parameters: { width: 768, height: 1344 },
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    if (res.status === 503) throw new Error('Model is warming up on HuggingFace — try again in ~20s.');
    throw new Error(`HuggingFace error ${res.status}: ${body.slice(0, 180)}`);
  }

  const buf = Buffer.from(await res.arrayBuffer());
  const fname = `cover_${channelId}_${Date.now()}.png`;
  writeFileSync(join(MEDIA_DIR, fname), buf);
  return { file: fname, prompt: fullPrompt };
}
