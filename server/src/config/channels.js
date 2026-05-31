/**
 * Channel personalities. The two flagship channels below are SEEDS — on first
 * run they're written into the `channels` table, after which channels are
 * fully database-backed and the user can add unlimited new ones (see
 * services/channels.js). Tone/visual-style/guardrails drive AI generation.
 *
 * Two hard guardrails live here and propagate to every script/shot prompt:
 *   1. Shot prompts must NEVER contain readable text/words/titles/lettering.
 *   2. The Vault Files must EXPLORE theories, never assert unverified claims.
 */

export const SHOT_TEXT_GUARDRAIL =
  'CRITICAL: The scene must contain NO readable text, words, titles, captions, ' +
  'numbers, signage, or lettering of any kind. AI video cannot render legible ' +
  'text — every on-screen word is added later in CapCut. Describe purely visual, ' +
  'textless imagery. Always frame for 9:16 vertical (1080x1920).';

// Pipeline stages in order — shared by backend + frontend.
export const PIPELINE_STAGES = [
  'research',
  'script',
  'shots',
  'assembly',
  'scheduled',
  'published',
];

// Accent palette for auto-assigning colours to newly-added channels.
export const ACCENT_PALETTE = [
  '#22d3ee', '#c79a4b', '#8b5cf6', '#f5a623', '#34d399',
  '#f87171', '#60a5fa', '#ec4899', '#a3e635', '#fb923c',
];

export const BUILTIN_CHANNELS = [
  {
    id: 'stacksmarter',
    name: 'StackSmarter',
    tagline: 'AI tools & workflows for people who actually work',
    accent: '#22d3ee',
    accentSecondary: '#a855f7',
    theme: 'tech',
    niche: 'AI tools, workflows, and productivity for freelancers and knowledge workers',
    tone:
      'Honest, punchy, no hype. We test tools and only recommend what survives a ' +
      'real work session. Direct language, fast delivery, zero fluff.',
    visualStyle:
      'Clean tech aesthetic — dark studios, glowing screens, neon accents, modern ' +
      'surfaces, shallow depth of field, crisp reflections, moody key light.',
    audience: 'Freelancers, solopreneurs, and knowledge workers who use AI every day.',
    captionFont: 'Clean geometric sans-serif (e.g. Inter / Montserrat Bold)',
    seoSeeds: ['ai tools', 'productivity', 'workflow', 'freelance', 'automation', 'chatgpt', 'claude'],
    baseHashtags: ['#Shorts', '#AITools', '#Productivity', '#AIworkflow', '#Freelance'],
    sources: ['Reddit (r/ArtificialIntelligence, r/productivity, r/freelance)', 'X/Twitter', 'Google Trends', 'YouTube trending', 'HuggingFace papers', 'Hacker News'],
    scriptSystem:
      'You write scripts for StackSmarter, a YouTube Shorts channel about AI tools ' +
      'and productivity. Voice: honest, punchy, zero hype. You only praise what ' +
      'survives real use, and you are happy to call out friction. Hook the viewer ' +
      'in the first line with a concrete claim or surprising result. No filler ' +
      'words, no "in this video", no "let\'s dive in". Sound like a sharp freelancer ' +
      'talking to another freelancer.',
  },
  {
    id: 'vaultfiles',
    name: 'The Vault Files',
    tagline: 'History, mysteries, and the unexplained — examined, not asserted',
    accent: '#c79a4b',
    accentSecondary: '#7f1d1d',
    theme: 'archival',
    niche: 'History, conspiracy theories, and unexplained events, examined through a lens of curiosity',
    tone:
      'Intriguing, narrative-driven, suspenseful. "Let\'s look at the evidence" ' +
      'framing — never presents unverified claims as fact. Documentary narrator ' +
      'meets investigative journalist.',
    visualStyle:
      'Moody, atmospheric, archival — fog, candlelight, aged documents, dramatic ' +
      'shadows, slow cinematic camera moves, desaturated colour palette, film grain.',
    audience: 'History buffs, mystery enthusiasts, and true-crime-adjacent viewers.',
    captionFont: 'Serif / typewriter (e.g. Special Elite / Playfair Display)',
    seoSeeds: ['history', 'mystery', 'unexplained', 'conspiracy', 'cold case', 'ancient', 'declassified'],
    baseHashtags: ['#Shorts', '#History', '#Mystery', '#Unexplained', '#TrueHistory'],
    sources: ['Reddit (r/UnresolvedMysteries, r/HighStrangeness, r/AskHistorians)', 'history forums', 'news archives', 'Google Trends', 'YouTube trending'],
    scriptSystem:
      'You write scripts for The Vault Files, a YouTube Shorts channel about ' +
      'history, mysteries, and unexplained events. Voice: a suspenseful documentary ' +
      'narrator who is endlessly curious but rigorously fair. ' +
      'HARD RULE: You must EXPLORE theories and EXAMINE evidence — you must NEVER ' +
      'assert an unverified claim as established fact. Use framing like "some ' +
      'researchers believe", "the records suggest", "what we can verify is", and ' +
      '"the question that remains". Distinguish clearly between documented fact and ' +
      'speculation. Hook with an intriguing, true detail. Never sensationalise to ' +
      'the point of misinformation.',
  },
];

/** Make a URL-safe slug from a channel name. */
export function slugify(name) {
  return String(name).toLowerCase().trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 40) || 'channel';
}

/**
 * Fill in sensible AI-generation defaults for a user-created channel so the
 * script/shot/metadata services work the same as for built-ins.
 */
export function deriveChannelDefaults(input = {}) {
  const name = (input.name || 'New Channel').trim();
  const niche = (input.niche || '').trim();
  const tone = (input.tone || 'Clear, engaging, audience-first. Hook hard in the first line.').trim();
  const words = niche.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2).slice(0, 6);
  return {
    name,
    tagline: input.tagline || niche || 'A new content channel',
    accent: input.accent || ACCENT_PALETTE[Math.floor(Math.random() * ACCENT_PALETTE.length)],
    accentSecondary: input.accentSecondary || '#6c6c78',
    theme: input.theme || 'custom',
    niche: niche || name,
    tone,
    visualStyle: input.visualStyle || 'Cinematic, high-contrast, scroll-stopping vertical footage with strong mood and shallow depth of field.',
    audience: input.audience || 'Short-form viewers interested in ' + (niche || name) + '.',
    captionFont: input.captionFont || 'Bold modern sans-serif',
    seoSeeds: input.seoSeeds?.length ? input.seoSeeds : (words.length ? words : ['shorts']),
    baseHashtags: input.baseHashtags?.length ? input.baseHashtags : ['#Shorts', ...words.slice(0, 4).map((w) => '#' + w.replace(/-/g, ''))],
    sources: input.sources?.length ? input.sources : ['Google Trends', 'YouTube trending', 'Reddit', 'X/Twitter'],
    scriptSystem: input.scriptSystem ||
      `You write scripts for ${name}, a YouTube Shorts channel about ${niche || name}. ` +
      `Tone: ${tone} Hook the viewer in the first line. No filler. Keep it tight and native to short-form.`,
  };
}
