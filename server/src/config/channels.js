/**
 * Channel definitions — the single source of truth for tone, visual style,
 * SEO seeds, fonts, and the AI guardrails baked into every generation prompt.
 *
 * Two hard guardrails live here and must propagate to every script/shot prompt:
 *   1. Shot prompts must NEVER contain readable text/words/titles/lettering.
 *   2. The Vault Files must EXPLORE theories, never assert unverified claims as fact.
 */

export const SHOT_TEXT_GUARDRAIL =
  'CRITICAL: The scene must contain NO readable text, words, titles, captions, ' +
  'numbers, signage, or lettering of any kind. AI video cannot render legible ' +
  'text — every on-screen word is added later in CapCut. Describe purely visual, ' +
  'textless imagery. Always frame for 9:16 vertical (1080x1920).';

export const CHANNELS = {
  stacksmarter: {
    id: 'stacksmarter',
    name: 'StackSmarter',
    tagline: 'AI tools & workflows for people who actually work',
    accent: '#22d3ee', // neon cyan
    accentSecondary: '#a855f7',
    theme: 'tech',
    niche: 'AI tools, workflows, and productivity for freelancers and knowledge workers',
    tone:
      'Honest, punchy, no hype. We test tools and only recommend what survives a ' +
      'real work session. Direct language, fast delivery, zero fluff.',
    visualStyle:
      'Clean tech aesthetic — dark studios, glowing screens, neon accents, modern ' +
      'surfaces, shallow depth of field, crisp reflections, moody key light.',
    audience:
      'Freelancers, solopreneurs, and knowledge workers who use AI every day.',
    captionFont: 'Clean geometric sans-serif (e.g. Inter / Montserrat Bold)',
    seoSeeds: ['ai tools', 'productivity', 'workflow', 'freelance', 'automation', 'chatgpt', 'claude'],
    baseHashtags: ['#Shorts', '#AITools', '#Productivity', '#AIworkflow', '#Freelance'],
    sources: ['Reddit (r/ArtificialIntelligence, r/productivity, r/freelance)', 'X/Twitter', 'Google Trends', 'YouTube trending', 'HuggingFace papers', 'Hacker News'],
    // Channel-specific system instructions for script generation.
    scriptSystem:
      'You write scripts for StackSmarter, a YouTube Shorts channel about AI tools ' +
      'and productivity. Voice: honest, punchy, zero hype. You only praise what ' +
      'survives real use, and you are happy to call out friction. Hook the viewer ' +
      'in the first line with a concrete claim or surprising result. No filler ' +
      'words, no "in this video", no "let\'s dive in". Sound like a sharp freelancer ' +
      'talking to another freelancer.',
  },

  vaultfiles: {
    id: 'vaultfiles',
    name: 'The Vault Files',
    tagline: 'History, mysteries, and the unexplained — examined, not asserted',
    accent: '#c79a4b', // aged gold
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
};

export const CHANNEL_IDS = Object.keys(CHANNELS);

export function getChannel(id) {
  const c = CHANNELS[id];
  if (!c) throw new Error(`Unknown channel: ${id}`);
  return c;
}

// Pipeline stages in order — shared by backend + frontend.
export const PIPELINE_STAGES = [
  'research',
  'script',
  'shots',
  'assembly',
  'scheduled',
  'published',
];
