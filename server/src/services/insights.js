import { getChannel } from '../config/channels.js';

/**
 * Posting-time heatmap + day recommendations (Feature 5).
 * Creator is UK-based (GMT/BST); audience is global English-speaking.
 * Scores are 0-100 "recommended-ness" for a slot. Built from documented
 * YouTube Shorts patterns: weekday evenings strong, lunch secondary,
 * weekends solid late morning. Niche shifts the curve slightly.
 */
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
// Hours we surface (GMT), 24h.
const HOURS = [7, 9, 12, 13, 17, 18, 19, 21];

function baseScore(channelId, day, hour) {
  const isWeekend = day === 'Sat' || day === 'Sun';
  const evening = hour >= 17 && hour <= 19;
  const lateEvening = hour === 21;
  const lunch = hour === 12 || hour === 13;
  const morning = hour === 7 || hour === 9;

  let s = 30;
  if (evening) s = 88;
  else if (lunch) s = 66;
  else if (lateEvening) s = 72;
  else if (morning) s = isWeekend ? 70 : 48;

  // Weekday evenings are the strongest documented window.
  if (!isWeekend && evening) s += 6;
  // Friday late + weekend behaviour differs.
  if (day === 'Fri' && lateEvening) s += 8;
  if (isWeekend && (hour === 9 || hour === 12)) s += 10;

  if (channelId === 'vaultfiles') {
    // Mystery/longer-attention content over-indexes late evening + weekends.
    if (lateEvening) s += 10;
    if (isWeekend) s += 6;
  } else {
    // Productivity content over-indexes weekday mornings + lunch (work mindset).
    if (!isWeekend && (lunch || morning)) s += 8;
  }
  return Math.max(0, Math.min(100, Math.round(s)));
}

export function postingTimes(channelId) {
  const channel = getChannel(channelId);
  const grid = DAYS.map((day) => ({
    day,
    slots: HOURS.map((hour) => ({ hour, label: fmt(hour), score: baseScore(channelId, day, hour) })),
  }));

  // Best 3 slots overall.
  const flat = [];
  grid.forEach((d) => d.slots.forEach((s) => flat.push({ day: d.day, hour: s.hour, label: s.label, score: s.score })));
  const best = [...flat].sort((a, b) => b.score - a.score).slice(0, 3);

  const dayRecs =
    channelId === 'vaultfiles'
      ? [
          { day: 'Sunday', reason: 'Mystery audiences binge on quiet evenings — strongest single slot.' },
          { day: 'Thursday', reason: 'Pre-weekend curiosity peak; good for cliffhanger topics.' },
          { day: 'Saturday', reason: 'Late-morning + late-evening both convert for atmospheric content.' },
        ]
      : [
          { day: 'Tuesday', reason: 'Peak "fix my workflow" intent early in the work week.' },
          { day: 'Wednesday', reason: 'Mid-week productivity searches; lunch + evening both strong.' },
          { day: 'Thursday', reason: 'High tool-discovery intent before people plan their week ahead.' },
        ];

  return {
    timezone: 'GMT/BST (UK creator, global English audience)',
    days: DAYS,
    hours: HOURS.map((h) => ({ hour: h, label: fmt(h) })),
    grid,
    best,
    dayRecs,
    note: 'Heatmap reflects documented Shorts patterns — treat as a starting hypothesis and track your own retention by slot.',
    channel: channel.name,
  };
}

function fmt(h) {
  const ampm = h < 12 ? 'am' : 'pm';
  const hr = h % 12 === 0 ? 12 : h % 12;
  return `${hr}${ampm}`;
}

/**
 * Performance benchmarks per niche (Feature 5).
 */
export function benchmarks(channelId) {
  if (channelId === 'vaultfiles') {
    return {
      channel: 'The Vault Files',
      watchThrough: { target: '80%+', note: 'Mystery hooks should hold to the reveal; sub-65% means the cold open is too slow.' },
      ctr: { target: '8–12%', note: 'Curiosity-gap titles + an intriguing first frame drive Shorts CTR.' },
      bySubs: [
        { tier: '0–1k subs', typicalViews: '500 – 5,000', note: 'Algorithm is testing; 1 in 10 can pop to 50k+.' },
        { tier: '1k–10k subs', typicalViews: '3,000 – 40,000', note: 'A strong mystery can break 100k once retention proves out.' },
        { tier: '10k–100k subs', typicalViews: '20,000 – 250,000', note: 'Series branding compounds; returning viewers lift early velocity.' },
      ],
      levers: ['First 1.5s frame (atmosphere)', 'Open loop in the hook', 'No payoff until the last 5s'],
    };
  }
  return {
    channel: 'StackSmarter',
    watchThrough: { target: '75%+', note: 'Deliver the verdict fast; tutorial-pace kills Shorts retention.' },
    ctr: { target: '7–11%', note: 'First-person, no-hype titles ("I tested…") outperform clickbait here.' },
    bySubs: [
      { tier: '0–1k subs', typicalViews: '400 – 4,000', note: 'Tool-name searches can over-deliver beyond your sub count.' },
      { tier: '1k–10k subs', typicalViews: '2,500 – 35,000', note: 'A timely tool review can hit 100k on launch-week interest.' },
      { tier: '10k–100k subs', typicalViews: '15,000 – 200,000', note: 'Authority + back-catalogue SEO drives steady evergreen views.' },
    ],
    levers: ['Concrete result in the hook', 'Show the tool in 3s', 'One honest caveat builds trust'],
  };
}
