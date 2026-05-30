import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useApp } from '../store.jsx';
import { OpportunityRing, ScoreBar, ChannelBadge, Spinner, Toast, Empty } from '../ui.jsx';

export default function TrendScanner() {
  const { channels, filter, status } = useApp();
  const ids = filter === 'both' ? Object.keys(channels) : [filter];
  const [scanning, setScanning] = useState({});
  const [topics, setTopics] = useState({});
  const [toast, setToast] = useState(null);
  const navigate = useNavigate();

  const loadSaved = async (id) => {
    try {
      const { topics: t } = await api.topics(id, 'suggested');
      setTopics((prev) => ({ ...prev, [id]: t }));
    } catch { /* ignore */ }
  };

  useEffect(() => { ids.forEach(loadSaved); /* eslint-disable-next-line */ }, [filter]);

  const scan = async (id) => {
    setScanning((p) => ({ ...p, [id]: true }));
    try {
      const { topics: t, live, warning } = await api.scanTrends(id);
      setTopics((prev) => ({ ...prev, [id]: t }));
      setToast({ tone: warning ? 'warn' : 'success', msg: warning || (live ? `Live web scan complete — ${t.length} topics.` : `Loaded ${t.length} curated topics (add a Claude key for live web scanning).`) });
    } catch (e) {
      setToast({ tone: 'error', msg: e.message });
    } finally {
      setScanning((p) => ({ ...p, [id]: false }));
    }
  };

  const queue = async (topic) => {
    try {
      const { video } = await api.queueTopic(topic.id);
      setToast({ tone: 'success', msg: `Queued "${topic.title}" → opening studio.` });
      navigate(`/video/${video.id}`);
    } catch (e) {
      setToast({ tone: 'error', msg: e.message });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-xl font-bold">Trend Scanner</h1>
          <p className="text-sub text-sm">
            Rank trending topics by opportunity, then queue the winners.
            {!status?.anthropic && ' Live web scanning needs a Claude key — showing curated topics until then.'}
          </p>
        </div>
      </div>

      {ids.map((id) => (
        <section key={id} className="card">
          <div className="px-5 py-4 border-b border-line flex items-center justify-between">
            <div className="flex items-center gap-3">
              <ChannelBadge channel={id} channels={channels} size="lg" />
              <span className="text-xs text-sub">{channels[id]?.sources?.slice(0, 3).join(' · ')}</span>
            </div>
            <button className="btn-accent" style={{ background: channels[id]?.accent }} onClick={() => scan(id)} disabled={scanning[id]}>
              {scanning[id] ? <Spinner label="Scanning…" /> : '◎ Scan trends'}
            </button>
          </div>

          <div className="p-4">
            {!topics[id]?.length ? (
              <Empty icon="◎" title="No topics yet">Hit “Scan trends” to pull and rank the hottest topics for {channels[id]?.name}.</Empty>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {topics[id].map((t) => (
                  <TopicCard key={t.id} topic={t} accent={channels[id]?.accent} onQueue={() => queue(t)} onDelete={async () => { await api.deleteTopic(t.id); loadSaved(id); }} />
                ))}
              </div>
            )}
          </div>
        </section>
      ))}

      <CustomTopic ids={ids} channels={channels} onCreated={(v) => navigate(`/video/${v.id}`)} setToast={setToast} />

      {toast && <Toast msg={toast.msg} tone={toast.tone} />}
    </div>
  );
}

function TopicCard({ topic, accent, onQueue, onDelete }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="bg-panel2 border border-line rounded-xl p-4">
      <div className="flex items-start gap-3">
        <OpportunityRing value={topic.opportunity} color={accent} />
        <div className="flex-1 min-w-0">
          <div className="font-semibold leading-snug">{topic.title}</div>
          <div className="text-xs text-sub mt-0.5">{topic.summary}</div>
          <div className="flex flex-wrap gap-1 mt-2">
            <span className="chip">📈 {topic.search_volume}</span>
            <span className="chip">{topic.source}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-2 mt-3">
        <Metric label="Velocity" value={topic.score_velocity} color="#22d3ee" />
        <Metric label="Relevance" value={topic.score_relevance} color="#10b981" />
        <Metric label="Volume" value={topic.score_volume} color="#a855f7" />
        <Metric label="Competition" value={topic.score_competition} color="#f59e0b" invert />
      </div>

      {open && (
        <div className="mt-3 text-sm bg-ink/60 border border-line rounded-lg p-3 space-y-2">
          <div><span className="text-sub text-xs uppercase tracking-wider">Angle</span><div>{topic.angle}</div></div>
          <div className="flex flex-wrap gap-1">
            {topic.keywords.map((k) => <span key={k} className="chip">#{k}</span>)}
          </div>
        </div>
      )}

      <div className="flex items-center gap-2 mt-3">
        <button className="btn-accent flex-1 justify-center" style={{ background: accent }} onClick={onQueue}>+ Queue & open</button>
        <button className="btn-ghost" onClick={() => setOpen((o) => !o)}>{open ? 'Less' : 'Details'}</button>
        <button className="btn-ghost" onClick={onDelete} title="Dismiss">✕</button>
      </div>
    </div>
  );
}

function Metric({ label, value, color, invert }) {
  return (
    <div>
      <div className="flex justify-between text-[11px] mb-1">
        <span className="text-sub">{label}</span>
        <span className="font-semibold">{value}{invert ? ' ' : ''}</span>
      </div>
      <ScoreBar value={value} color={color} invert={invert} />
    </div>
  );
}

function CustomTopic({ ids, channels, onCreated, setToast }) {
  const [channel, setChannel] = useState(ids[0]);
  const [title, setTitle] = useState('');
  useEffect(() => { if (!ids.includes(channel)) setChannel(ids[0]); }, [ids, channel]);

  const create = async () => {
    if (!title.trim()) return;
    try {
      const { video } = await api.createVideo({ channel, title: title.trim() });
      onCreated(video);
    } catch (e) { setToast({ tone: 'error', msg: e.message }); }
  };

  return (
    <div className="card p-5">
      <h2 className="font-semibold mb-1">Start from your own idea</h2>
      <p className="text-sub text-sm mb-3">Skip the scanner — type a topic and jump straight into the studio.</p>
      <div className="flex flex-col sm:flex-row gap-2">
        <select className="input sm:w-52" value={channel} onChange={(e) => setChannel(e.target.value)}>
          {ids.map((id) => <option key={id} value={id}>{channels[id]?.name}</option>)}
        </select>
        <input className="input flex-1" placeholder="e.g. The AI tool that replaced my to-do list"
          value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && create()} />
        <button className="btn-primary" onClick={create}>Create video</button>
      </div>
    </div>
  );
}
