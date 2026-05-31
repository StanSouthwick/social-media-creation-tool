import { getChannel } from './channels.js';
import { scanTrendsLive, hasAnthropic, withOpportunity } from './anthropic.js';

/**
 * Curated seed topics used when no Anthropic key is configured (no live web
 * search). Scores are realistic starting points; opportunity is computed.
 */
const SEED = {
  stacksmarter: [
    { title: 'Claude vs ChatGPT for real coding work', summary: 'Ongoing model-war chatter spikes every release.', angle: 'Run the same real task in both, show where each breaks.', keywords: ['claude vs chatgpt', 'ai coding', 'best ai 2026', 'ai tools'], searchVolume: 'High', scoreVolume: 88, scoreVelocity: 82, scoreCompetition: 78, scoreRelevance: 95, source: 'Reddit r/ArtificialIntelligence' },
    { title: 'AI agents that actually book your meetings', summary: 'Agentic tools trending after new launches.', angle: 'Honest test: does the agent survive a messy inbox?', keywords: ['ai agents', 'ai assistant', 'automation', 'productivity'], searchVolume: 'High', scoreVolume: 80, scoreVelocity: 90, scoreCompetition: 60, scoreRelevance: 92, source: 'X/Twitter' },
    { title: 'The one Notion AI workflow worth copying', summary: 'Evergreen + steady search demand.', angle: 'Strip it to the single template that saves an hour a day.', keywords: ['notion ai', 'notion template', 'workflow', 'freelance'], searchVolume: 'Medium', scoreVolume: 65, scoreVelocity: 45, scoreCompetition: 55, scoreRelevance: 88, source: 'Google Trends' },
    { title: 'Local AI on a laptop: is it good enough yet?', summary: 'Open-weight model releases driving interest.', angle: 'Test a local model for a real freelance task, no cloud.', keywords: ['local ai', 'open source ai', 'llama', 'privacy'], searchVolume: 'Medium', scoreVolume: 62, scoreVelocity: 70, scoreCompetition: 40, scoreRelevance: 80, source: 'HuggingFace papers' },
    { title: 'I automated my invoicing with AI in 20 minutes', summary: 'Freelancer pain point, high relevance.', angle: 'Show the exact stack, then the one thing it still gets wrong.', keywords: ['ai automation', 'freelance invoicing', 'no code', 'productivity'], searchVolume: 'Medium', scoreVolume: 58, scoreVelocity: 55, scoreCompetition: 35, scoreRelevance: 90, source: 'Reddit r/freelance' },
    { title: 'The AI note-taker that finally replaced my notebook', summary: 'Meeting-AI category heating up.', angle: 'Verdict after a full week of real client calls.', keywords: ['ai notes', 'meeting assistant', 'transcription', 'tools'], searchVolume: 'Medium', scoreVolume: 60, scoreVelocity: 58, scoreCompetition: 50, scoreRelevance: 85, source: 'YouTube trending' },
  ],
  vaultfiles: [
    { title: 'The radio signal that repeated for 30 years', summary: 'Unexplained-signal stories perform on Shorts.', angle: 'Examine what the data shows vs what people assume.', keywords: ['unexplained signal', 'mystery', 'unsolved', 'strange'], searchVolume: 'High', scoreVolume: 78, scoreVelocity: 72, scoreCompetition: 55, scoreRelevance: 92, source: 'Reddit r/HighStrangeness' },
    { title: 'A medieval recipe for "invisible ink" that still works', summary: 'History-hack content with broad appeal.', angle: 'Verify the chemistry, separate fact from legend.', keywords: ['medieval history', 'invisible ink', 'history facts', 'ancient'], searchVolume: 'Medium', scoreVolume: 58, scoreVelocity: 60, scoreCompetition: 38, scoreRelevance: 85, source: 'r/AskHistorians' },
    { title: 'The town that vanished from every map in 1952', summary: 'Vanishing-place mysteries trend reliably.', angle: 'Look at the records — what can actually be confirmed?', keywords: ['unsolved mystery', 'vanished town', 'history mystery', 'unexplained'], searchVolume: 'High', scoreVolume: 75, scoreVelocity: 68, scoreCompetition: 50, scoreRelevance: 90, source: 'r/UnresolvedMysteries' },
    { title: 'Declassified: the experiment they buried for 40 years', summary: 'Declassified-doc angle is a strong hook.', angle: 'Read the released files, flag what is verified vs claimed.', keywords: ['declassified', 'cold war', 'conspiracy', 'history'], searchVolume: 'High', scoreVolume: 82, scoreVelocity: 75, scoreCompetition: 65, scoreRelevance: 88, source: 'news archives' },
    { title: 'The shipwreck found 200 miles from where it sank', summary: 'Maritime mysteries have a loyal niche.', angle: 'Could currents explain it? Weigh the competing theories.', keywords: ['shipwreck', 'maritime mystery', 'unexplained', 'ocean'], searchVolume: 'Medium', scoreVolume: 55, scoreVelocity: 50, scoreCompetition: 35, scoreRelevance: 82, source: 'history forums' },
    { title: 'The photograph that shouldn\'t exist', summary: 'Anachronistic-artifact stories spread fast.', angle: 'Investigate provenance before believing the legend.', keywords: ['mysterious photo', 'anachronism', 'unexplained', 'history'], searchVolume: 'Medium', scoreVolume: 64, scoreVelocity: 66, scoreCompetition: 48, scoreRelevance: 86, source: 'Reddit r/HighStrangeness' },
  ],
};

export async function scanTrends(channelId) {
  const channel = getChannel(channelId);
  if (hasAnthropic()) {
    try {
      const live = await scanTrendsLive(channelId);
      if (live.length) {
        return { topics: rank(live), live: true };
      }
    } catch (err) {
      // Fall through to seeds, but report why.
      const topics = rank(seedFor(channelId, channel).map((t) => withOpportunity(t, channel)));
      return { topics, live: false, warning: `Live scan failed (${err.message}); showing curated topics.` };
    }
  }
  const topics = rank(seedFor(channelId, channel).map((t) => withOpportunity(t, channel)));
  return { topics, live: false, warning: SEED[channelId] ? undefined : 'Add a Claude key for live, channel-specific topic scanning. Showing generic starter ideas.' };
}

// Built-in channels have curated seeds; user-added channels get generic
// starter ideas derived from their niche/keywords until a live scan runs.
function seedFor(channelId, channel) {
  if (SEED[channelId]) return SEED[channelId];
  const kw = (channel.seoSeeds || []).slice(0, 4);
  const niche = channel.niche || channel.name;
  const tpl = [
    { t: `The biggest myth about ${niche}`, a: 'Bust a common misconception with a strong hook.' },
    { t: `I tried ${niche} for 7 days — here's what happened`, a: 'First-person experiment framing.' },
    { t: `5 things nobody tells you about ${niche}`, a: 'Listicle hook, fast payoff.' },
    { t: `The ${niche} mistake everyone makes`, a: 'Problem-first hook with a fix.' },
    { t: `Why ${niche} is changing in ${new Date().getFullYear()}`, a: 'Timely trend angle.' },
    { t: `${niche}: beginner vs pro`, a: 'Contrast format that performs on Shorts.' },
  ];
  return tpl.map((x, i) => ({
    title: x.t, summary: 'Generic starter idea — refine with a live scan.', angle: x.a,
    keywords: kw.length ? kw : ['shorts'], searchVolume: 'Medium',
    scoreVolume: 55 - i * 2, scoreVelocity: 60 - i * 3, scoreCompetition: 45 + i * 2, scoreRelevance: 80 - i,
    source: 'starter ideas',
  }));
}

function rank(topics) {
  return [...topics].sort((a, b) => b.opportunity - a.opportunity).slice(0, 8);
}
