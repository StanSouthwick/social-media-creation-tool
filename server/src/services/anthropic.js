import Anthropic from '@anthropic-ai/sdk';
import { anthropicKey } from './keys.js';
import { SHOT_TEXT_GUARDRAIL } from '../config/channels.js';
import { getChannel } from './channels.js';

// Per the project brief. Override with ANTHROPIC_MODEL if desired.
const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-20250514';

export function hasAnthropic() {
  return !!anthropicKey();
}

function client() {
  const key = anthropicKey();
  if (!key) return null;
  return new Anthropic({ apiKey: key });
}

/** Extract the first JSON object/array from a model response. */
function parseJson(text) {
  if (!text) throw new Error('Empty model response');
  // Strip code fences if present.
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : text;
  const start = candidate.search(/[[{]/);
  if (start === -1) throw new Error('No JSON found in model response');
  const sliced = candidate.slice(start);
  // Balance scan to find the matching closing bracket.
  let depth = 0, inStr = false, esc = false, end = -1;
  const open = sliced[0], close = open === '{' ? '}' : ']';
  for (let i = 0; i < sliced.length; i++) {
    const ch = sliced[i];
    if (esc) { esc = false; continue; }
    if (ch === '\\') { esc = true; continue; }
    if (ch === '"') inStr = !inStr;
    if (inStr) continue;
    if (ch === open) depth++;
    else if (ch === close) { depth--; if (depth === 0) { end = i; break; } }
  }
  const json = end === -1 ? sliced : sliced.slice(0, end + 1);
  return JSON.parse(json);
}

async function callClaude({ system, prompt, maxTokens = 2200, useWebSearch = false }) {
  const anthropic = client();
  if (!anthropic) throw new Error('NO_KEY');
  const params = {
    model: MODEL,
    max_tokens: maxTokens,
    system,
    messages: [{ role: 'user', content: prompt }],
  };
  if (useWebSearch) {
    params.tools = [{ type: 'web_search_20250305', name: 'web_search', max_uses: 5 }];
  }
  const res = await anthropic.messages.create(params);
  const text = res.content
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('\n');
  return text;
}

/* ────────────────────────────────────────────────────────────────
 * SCRIPT + SHOT-LIST + CAPTIONS + ASSEMBLY  (Feature 2)
 * ──────────────────────────────────────────────────────────────── */

export async function generateScriptPackage(channelId, topic) {
  const channel = getChannel(channelId);
  const topicTitle = typeof topic === 'string' ? topic : topic.title;
  const angle = (typeof topic === 'object' && topic.angle) || '';
  const keywords = (typeof topic === 'object' && topic.keywords) || [];

  if (!hasAnthropic()) {
    return { ...fallbackScriptPackage(channel, topicTitle, angle, keywords), generatedBy: 'template' };
  }

  const system = `${channel.scriptSystem}

You produce a complete cinematic short package for a 30-45 second vertical YouTube Short.
Visual style for this channel: ${channel.visualStyle}

${SHOT_TEXT_GUARDRAIL}

Return ONLY valid JSON (no prose, no markdown fences) matching exactly this shape:
{
  "narration": "70-120 words, hook-first, channel-appropriate tone, read-aloud ready",
  "shots": [
    {
      "title": "short label",
      "prompt": "Higgsfield-ready generation prompt: subject, camera movement (dolly/pan/push-in/crane/tracking), lighting, mood, and 9:16 vertical framing. NO text in scene.",
      "camera": "camera movement only",
      "lighting": "lighting style",
      "narrationSegment": "the slice of narration this shot covers"
    }
  ],
  "captions": [
    { "text": "BOLD on-screen line (<= 6 words)", "atSeconds": 0, "note": "what narration moment it lands on" }
  ],
  "assembly": {
    "totalRuntimeSec": 38,
    "timeline": [
      { "shotIndex": 0, "startSec": 0, "durationSec": 7, "narrationSegment": "...", "transitionOut": "cut|dissolve|fade" }
    ],
    "fontStyle": "${channel.captionFont}",
    "notes": "1-2 line assembly tip"
  }
}

Rules: 4-6 shots. 3-5 captions. Captions and timeline must align with the narration. Every shot prompt MUST obey the no-text rule and end with 9:16 vertical framing.`;

  const prompt = `Channel: ${channel.name}
Topic: ${topicTitle}
${angle ? `Suggested angle: ${angle}` : ''}
${keywords.length ? `SEO keywords to weave in naturally: ${keywords.join(', ')}` : ''}

Generate the full package as JSON.`;

  try {
    const text = await callClaude({ system, prompt, maxTokens: 2600 });
    const data = parseJson(text);
    return normaliseScriptPackage(data, channel, topicTitle, angle, keywords);
  } catch (err) {
    if (err.message === 'NO_KEY') {
      return { ...fallbackScriptPackage(channel, topicTitle, angle, keywords), generatedBy: 'template' };
    }
    // Surface a usable fallback rather than failing the whole request.
    return {
      ...fallbackScriptPackage(channel, topicTitle, angle, keywords),
      generatedBy: 'template',
      warning: `AI generation failed (${err.message}); used template instead.`,
    };
  }
}

function normaliseScriptPackage(data, channel, topicTitle, angle, keywords) {
  const narration = (data.narration || '').trim();
  const shots = (Array.isArray(data.shots) ? data.shots : []).map((s, i) => ({
    title: s.title || `Shot ${i + 1}`,
    prompt: ensureGuardrail(s.prompt || ''),
    camera: s.camera || '',
    lighting: s.lighting || '',
    narrationSegment: s.narrationSegment || '',
  }));
  const captions = (Array.isArray(data.captions) ? data.captions : []).map((c) => ({
    text: (c.text || '').toUpperCase(),
    atSeconds: Number(c.atSeconds) || 0,
    note: c.note || '',
  }));
  const assembly = data.assembly || {};
  return {
    narration,
    wordCount: narration ? narration.split(/\s+/).filter(Boolean).length : 0,
    shots: shots.length ? shots : fallbackShots(channel, topicTitle),
    captions: captions.length ? captions : fallbackCaptions(topicTitle),
    assembly: {
      totalRuntimeSec: assembly.totalRuntimeSec || 38,
      timeline: Array.isArray(assembly.timeline) ? assembly.timeline : fallbackTimeline(shots.length || 5),
      fontStyle: assembly.fontStyle || channel.captionFont,
      notes: assembly.notes || 'Voiceover runs underneath all clips from 0:00.',
    },
    generatedBy: 'claude',
  };
}

function ensureGuardrail(prompt) {
  let p = prompt.trim();
  if (!/9:16|vertical/i.test(p)) p += ' Vertical 9:16 framing (1080x1920).';
  if (!/no (readable )?text|textless|no words|no lettering/i.test(p)) {
    p += ' No readable text, words, or lettering anywhere in the scene.';
  }
  return p;
}

/* ────────────────────────────────────────────────────────────────
 * YOUTUBE METADATA  (Feature 5)
 * ──────────────────────────────────────────────────────────────── */

export async function generateMetadata(channelId, { title, narration }) {
  const channel = getChannel(channelId);

  if (!hasAnthropic()) {
    return { ...fallbackMetadata(channel, title, narration), generatedBy: 'template' };
  }

  const system = `You are a YouTube Shorts SEO strategist for ${channel.name} (${channel.niche}).
Tone: ${channel.tone}
Audience: ${channel.audience}

Return ONLY valid JSON matching this shape:
{
  "titles": [ { "text": "<= 55 chars, hook-driven", "ctrAppeal": "High|Medium", "why": "one-line reason" } ],
  "description": "2-3 short lines formatted for Shorts, then a blank line then hashtags",
  "tags": ["8-12 relevant tags"],
  "hashtags": ["#Shorts", "plus 4-5 niche hashtags"]
}
Provide exactly 5 title options. Always include #Shorts as the first hashtag.`;

  const prompt = `Video working title: ${title}
Narration:
"""${narration || ''}"""

Generate optimised metadata as JSON.`;

  try {
    const text = await callClaude({ system, prompt, maxTokens: 1400 });
    const data = parseJson(text);
    return normaliseMetadata(data, channel, title, narration);
  } catch (err) {
    if (err.message === 'NO_KEY') return { ...fallbackMetadata(channel, title, narration), generatedBy: 'template' };
    return {
      ...fallbackMetadata(channel, title, narration),
      generatedBy: 'template',
      warning: `AI generation failed (${err.message}); used template instead.`,
    };
  }
}

function normaliseMetadata(data, channel, title) {
  let titles = Array.isArray(data.titles) ? data.titles : [];
  titles = titles.slice(0, 5).map((t) =>
    typeof t === 'string'
      ? { text: t.slice(0, 55), ctrAppeal: 'Medium', why: '' }
      : { text: (t.text || '').slice(0, 55), ctrAppeal: t.ctrAppeal || 'Medium', why: t.why || '' }
  );
  let hashtags = Array.isArray(data.hashtags) ? data.hashtags : [];
  if (!hashtags.some((h) => /#shorts/i.test(h))) hashtags = ['#Shorts', ...hashtags];
  return {
    titles: titles.length ? titles : fallbackMetadata(channel, title).titles,
    description: data.description || fallbackMetadata(channel, title).description,
    tags: Array.isArray(data.tags) && data.tags.length ? data.tags.slice(0, 12) : fallbackMetadata(channel, title).tags,
    hashtags: hashtags.slice(0, 6),
    generatedBy: 'claude',
  };
}

/* ────────────────────────────────────────────────────────────────
 * CHANNEL GROWTH SUGGESTIONS — from live metrics.
 * ──────────────────────────────────────────────────────────────── */

export async function generateSuggestions(ctx) {
  if (!hasAnthropic()) return fallbackSuggestions(ctx);

  const system = `You are a YouTube growth strategist. Given a channel's live metrics, produce specific, actionable advice to improve subscribers, views, watch time and CTR.
Return ONLY valid JSON:
{
  "summary": "1-2 sentence read on where the channel stands",
  "items": [
    { "title": "short imperative recommendation", "detail": "2-3 sentences, concrete and specific to the data", "impact": "High|Medium|Low", "effort": "Low|Medium|High" }
  ]
}
Give 4-6 items, ordered by impact. Reference the actual numbers. Be honest, not generic.`;

  const prompt = `Account: ${ctx.accountTitle} (${ctx.platform})
${ctx.channelName ? `Content channel: ${ctx.channelName} — ${ctx.niche}\nTone: ${ctx.tone}` : ''}
Metrics: ${JSON.stringify(ctx.metrics)}
${ctx.benchmarks ? `Niche benchmarks: watch-through ${ctx.benchmarks.watchThrough?.target}, CTR ${ctx.benchmarks.ctr?.target}` : ''}
Recent videos (title, views): ${JSON.stringify((ctx.topVideos || []).map((v) => ({ t: v.title, v: v.views })))}
${ctx.metrics?.source === 'mock' ? 'NOTE: these are sample numbers; keep advice broadly applicable.' : ''}

Return the JSON.`;

  try {
    const text = await callClaude({ system, prompt, maxTokens: 1500 });
    const data = parseJson(text);
    const items = (Array.isArray(data.items) ? data.items : []).slice(0, 6).map((i) => ({
      title: i.title || '', detail: i.detail || '', impact: i.impact || 'Medium', effort: i.effort || 'Medium',
    }));
    return { summary: data.summary || '', items: items.length ? items : fallbackSuggestions(ctx).items, generatedBy: 'claude' };
  } catch (err) {
    if (err.message === 'NO_KEY') return fallbackSuggestions(ctx);
    return { ...fallbackSuggestions(ctx), warning: `AI suggestions failed (${err.message}); used heuristics.` };
  }
}

function fallbackSuggestions(ctx) {
  const m = ctx.metrics || {};
  const items = [];
  const avgViews = m.avgViewsPerVideo || (m.views && m.videoCount ? Math.round(m.views / m.videoCount) : null);
  if (m.ctr != null && m.ctr < 6) items.push({ title: 'Rework your thumbnails & first frame', detail: `CTR is ~${m.ctr}% — below the 6–10% sweet spot for Shorts. Test bolder hooks and a stronger opening 1.5s.`, impact: 'High', effort: 'Medium' });
  if (m.avgViewPct != null && m.avgViewPct < 60) items.push({ title: 'Tighten your hook and pacing', detail: `Average view is ${m.avgViewPct}% — viewers drop early. Cut the intro, front-load the payoff, and trim dead air.`, impact: 'High', effort: 'Low' });
  if (m.videoCount != null && m.videoCount < 50) items.push({ title: 'Increase upload consistency', detail: `Only ${m.videoCount} videos so far. Shorts reward volume — aim for a steady 3–5/week to feed the algorithm more shots on goal.`, impact: 'High', effort: 'High' });
  if (avgViews != null && m.subscribers != null && avgViews < m.subscribers * 0.3) items.push({ title: 'Double down on your outliers', detail: `Your average (${fmtNum(avgViews)} views) is low vs your ${fmtNum(m.subscribers)} subs. Identify your top performers and make more like them.`, impact: 'Medium', effort: 'Low' });
  items.push({ title: 'Hook-test your titles', detail: 'Write 5 title options per video and pick the highest curiosity-gap one. Small title changes move CTR more than anything else.', impact: 'Medium', effort: 'Low' });
  items.push({ title: 'Series-ify your best topic', detail: 'Turn your strongest video into a numbered series. Returning viewers boost early velocity, which the algorithm rewards.', impact: 'Medium', effort: 'Medium' });
  const summary = m.subscribers != null
    ? `${fmtNum(m.subscribers)} subscribers, ${fmtNum(m.views)} total views${avgViews ? `, ~${fmtNum(avgViews)} views/video` : ''}. Focus on retention and consistency to compound growth.`
    : 'Connect live metrics for a data-driven read; meanwhile, prioritise hook strength, consistency, and title testing.';
  return { summary, items: items.slice(0, 6), generatedBy: 'heuristic' };
}

function fmtNum(n) {
  if (n == null) return '–';
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'k';
  return String(n);
}

/* ────────────────────────────────────────────────────────────────
 * TREND SCANNING  (Feature 1) — web search when a key is present.
 * ──────────────────────────────────────────────────────────────── */

export async function scanTrendsLive(channelId) {
  const channel = getChannel(channelId);
  const system = `You are a YouTube Shorts trend researcher for ${channel.name}.
Niche: ${channel.niche}
Audience: ${channel.audience}
Suggested sources: ${channel.sources.join(', ')}.

Use web search to find what is genuinely trending RIGHT NOW relevant to this niche.
Then return ONLY valid JSON, an array of 6-8 topic objects:
[
  {
    "title": "specific, video-worthy topic",
    "summary": "1 sentence on why it's hot now",
    "angle": "the sharpest take for a 30-45s Short",
    "keywords": ["4-7 YouTube SEO keywords"],
    "searchVolume": "human label e.g. High (~40k/mo) / Medium / Low",
    "scoreVolume": 0-100,
    "scoreVelocity": 0-100,
    "scoreCompetition": 0-100,
    "scoreRelevance": 0-100,
    "source": "where you saw it trending"
  }
]
scoreCompetition: higher means MORE saturated (worse). Be realistic, not all 90s.`;

  const prompt = `Find the top trending ${channel.niche} topics for ${channel.name} this week and return the JSON array.`;
  const text = await callClaude({ system, prompt, maxTokens: 3000, useWebSearch: true });
  const data = parseJson(text);
  return (Array.isArray(data) ? data : []).map((t) => withOpportunity(t, channel));
}

export function withOpportunity(t, channel) {
  const v = clamp(t.scoreVolume), vel = clamp(t.scoreVelocity);
  const comp = clamp(t.scoreCompetition), rel = clamp(t.scoreRelevance);
  // Composite: reward volume, velocity, relevance; penalise competition.
  const opportunity = Math.round(
    0.30 * vel + 0.28 * rel + 0.22 * v + 0.20 * (100 - comp)
  );
  return {
    title: t.title,
    summary: t.summary || '',
    angle: t.angle || '',
    keywords: Array.isArray(t.keywords) ? t.keywords : [],
    searchVolume: t.searchVolume || labelFromScore(v),
    scoreVolume: v,
    scoreVelocity: vel,
    scoreCompetition: comp,
    scoreRelevance: rel,
    opportunity,
    source: t.source || channel.sources[0],
  };
}

function clamp(n) {
  n = Number(n);
  if (Number.isNaN(n)) return 50;
  return Math.max(0, Math.min(100, Math.round(n)));
}
function labelFromScore(v) {
  if (v >= 75) return 'High';
  if (v >= 45) return 'Medium';
  return 'Low';
}

/* ────────────────────────────────────────────────────────────────
 * DETERMINISTIC FALLBACKS — keep the whole app usable with no API key.
 * ──────────────────────────────────────────────────────────────── */

function fallbackScriptPackage(channel, topicTitle, angle, keywords) {
  const isVault = channel.id === 'vaultfiles';
  const hook = isVault
    ? `In ${new Date().getFullYear() - 70}, something happened that the official records still can't fully explain.`
    : `I gave ${topicTitle} a real work session so you don't have to waste yours.`;
  const body = isVault
    ? `What we can verify is limited. ${topicTitle} left behind documents, witnesses, and gaps. Some researchers believe there's a simple explanation; others point to details that still don't line up. Let's look at the evidence — not the headlines — and you decide where the truth sits.`
    : `Here's the honest verdict on ${topicTitle}. ${angle || 'It claims to save you hours.'} In practice it nails the boring 80% fast, then needs a human for the last mile. Worth it if your workflow has repetitive busywork — skip it if you need nuance. Two-minute setup, real payoff by day two.`;
  const narration = `${hook} ${body}`;
  const wc = narration.split(/\s+/).filter(Boolean).length;
  return {
    narration,
    wordCount: wc,
    shots: fallbackShots(channel, topicTitle),
    captions: fallbackCaptions(topicTitle),
    assembly: {
      totalRuntimeSec: 38,
      timeline: fallbackTimeline(5),
      fontStyle: channel.captionFont,
      notes: 'Voiceover runs underneath all clips from 0:00. Let the hook shot breathe for a full beat.',
    },
  };
}

function fallbackShots(channel, topicTitle) {
  const isVault = channel.id === 'vaultfiles';
  if (isVault) {
    return [
      { title: 'Cold open', camera: 'slow push-in', lighting: 'single candle, deep shadow', narrationSegment: 'hook', prompt: ensureGuardrail('Slow push-in on a single candle flickering on an aged wooden desk in a dark archive room, fog drifting, dramatic chiaroscuro shadows, desaturated cinematic colour, film grain') },
      { title: 'The document', camera: 'overhead slow dolly', lighting: 'warm lamp pool in darkness', narrationSegment: 'what we can verify', prompt: ensureGuardrail('Overhead slow dolly across a weathered blank parchment and brass magnifier on a desk, dust motes in a single warm lamp beam, moody desaturated palette, heavy grain') },
      { title: 'The location', camera: 'low tracking shot', lighting: 'cold moonlight, mist', narrationSegment: 'the setting', prompt: ensureGuardrail('Low tracking shot gliding through a foggy abandoned stone corridor at night, cold moonlight shafts, atmospheric mist, dramatic shadows, cinematic desaturated grade') },
      { title: 'The witness', camera: 'shallow push-in', lighting: 'rim light, darkness behind', narrationSegment: 'some researchers believe', prompt: ensureGuardrail('Shallow depth-of-field push-in on a silhouetted figure by a rain-streaked window at night, faint rim light, the rest swallowed by shadow, moody and tense, film grain') },
      { title: 'The question', camera: 'crane up, slow', lighting: 'pre-dawn blue', narrationSegment: 'the question that remains', prompt: ensureGuardrail('Slow crane up away from an empty fog-covered field at pre-dawn, muted blue tones, lonely and unresolved mood, cinematic grain') },
    ];
  }
  return [
    { title: 'Hook', camera: 'push-in', lighting: 'neon key, dark studio', narrationSegment: 'hook', prompt: ensureGuardrail('Fast push-in on a sleek modern laptop glowing on a dark studio desk, cyan and magenta neon reflections, shallow depth of field, clean tech aesthetic, crisp specular highlights') },
    { title: 'The test', camera: 'tracking macro', lighting: 'cool rim light', narrationSegment: 'real work session', prompt: ensureGuardrail('Macro tracking shot over a mechanical keyboard and glowing screen edge in a dark room, cool blue rim light, bokeh neon background, modern and premium, shallow focus') },
    { title: 'The result', camera: 'dolly right', lighting: 'soft glow, reflective desk', narrationSegment: 'the verdict', prompt: ensureGuardrail('Smooth dolly-right across a minimalist desk with abstract glowing data-light shapes floating above a reflective black surface, neon accents, futuristic clean studio mood') },
    { title: 'The catch', camera: 'pan', lighting: 'moody contrast', narrationSegment: 'the last mile', prompt: ensureGuardrail('Slow pan across a single desk lamp casting a sharp pool of light over an empty modern workspace, high-contrast moody tech vibe, shallow depth of field, subtle haze') },
    { title: 'Payoff', camera: 'crane up', lighting: 'bright clean key', narrationSegment: 'payoff', prompt: ensureGuardrail('Crane up over a bright clean modern desk setup with multiple glowing monitors face-on but screens abstract and blurred, energetic neon-accented studio, polished and aspirational') },
  ];
}

function fallbackCaptions(topicTitle) {
  return [
    { text: 'WAIT FOR IT', atSeconds: 1, note: 'lands on the hook' },
    { text: 'I TESTED IT', atSeconds: 9, note: 'transition into the test' },
    { text: 'THE VERDICT', atSeconds: 20, note: 'the result beat' },
    { text: 'HERE\'S THE CATCH', atSeconds: 28, note: 'the caveat' },
    { text: 'FOLLOW FOR MORE', atSeconds: 35, note: 'CTA on payoff' },
  ];
}

function fallbackTimeline(n) {
  const total = 38;
  const per = Math.round(total / Math.max(1, n));
  const out = [];
  let t = 0;
  const transitions = ['cut', 'dissolve', 'cut', 'fade', 'cut'];
  for (let i = 0; i < n; i++) {
    out.push({
      shotIndex: i,
      startSec: t,
      durationSec: per,
      narrationSegment: '',
      transitionOut: transitions[i % transitions.length],
    });
    t += per;
  }
  return out;
}

function fallbackMetadata(channel, title, narration) {
  const base = title || 'Untitled';
  const short = base.length > 40 ? base.slice(0, 40) : base;
  const isVault = channel.id === 'vaultfiles';
  const titles = isVault
    ? [
        { text: `The ${short} Mystery Nobody Solved`.slice(0, 55), ctrAppeal: 'High', why: 'curiosity gap' },
        { text: `What Really Happened: ${short}`.slice(0, 55), ctrAppeal: 'Medium', why: 'authority framing' },
        { text: `${short}: The Evidence They Ignored`.slice(0, 55), ctrAppeal: 'High', why: 'conspiracy hook' },
        { text: `Unexplained: The ${short} Files`.slice(0, 55), ctrAppeal: 'Medium', why: 'series branding' },
        { text: `${short} — Still Unsolved Today`.slice(0, 55), ctrAppeal: 'Medium', why: 'open loop' },
      ]
    : [
        { text: `I Tested ${short} For Real Work`.slice(0, 55), ctrAppeal: 'High', why: 'first-person proof' },
        { text: `${short}: Honest 30-Second Verdict`.slice(0, 55), ctrAppeal: 'High', why: 'no-hype promise' },
        { text: `Is ${short} Actually Worth It?`.slice(0, 55), ctrAppeal: 'Medium', why: 'question hook' },
        { text: `${short} vs Your Workflow`.slice(0, 55), ctrAppeal: 'Medium', why: 'relatability' },
        { text: `Stop Wasting Time On ${short}?`.slice(0, 55), ctrAppeal: 'High', why: 'pattern interrupt' },
      ];
  const hashtags = channel.baseHashtags.slice(0, 6);
  const description = isVault
    ? `We examine the evidence behind ${base} — and the questions that remain.\nDecide for yourself.\n\n${hashtags.join(' ')}`
    : `An honest, no-hype look at ${base}. Tested in a real work session.\nFollow for more AI workflow breakdowns.\n\n${hashtags.join(' ')}`;
  const tags = [...new Set([...channel.seoSeeds, base.toLowerCase(), 'shorts', 'youtube shorts'])].slice(0, 12);
  return { titles, description, tags, hashtags };
}
