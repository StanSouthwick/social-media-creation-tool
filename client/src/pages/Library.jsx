import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useApp } from '../store.jsx';
import { ChannelBadge, StageBadge, Empty } from '../ui.jsx';

export default function Library() {
  const { channels, filter, stages } = useApp();
  const [videos, setVideos] = useState([]);
  const [q, setQ] = useState('');
  const [stage, setStage] = useState('');
  const navigate = useNavigate();

  const load = useCallback(async () => {
    const params = { q, stage };
    if (filter !== 'both') params.channel = filter;
    const { videos } = await api.videos(params);
    setVideos(videos);
  }, [q, stage, filter]);

  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t); }, [load]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">Content Library</h1>
        <p className="text-sub text-sm">Every script, shot list, and metadata set — searchable and persisted.</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <input className="input flex-1" placeholder="Search titles, scripts, metadata…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input sm:w-48" value={stage} onChange={(e) => setStage(e.target.value)}>
          <option value="">All stages</option>
          {stages.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {videos.length === 0 ? (
        <div className="card"><Empty icon="▤" title="Nothing here yet">Queue a topic in the Trend Scanner or create a custom video to start building your library.</Empty></div>
      ) : (
        <div className="space-y-2">
          {videos.map((v) => (
            <button key={v.id} onClick={() => navigate(`/video/${v.id}`)}
              className="w-full text-left card hover:border-gray-600 transition-colors px-4 py-3 flex items-center gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <ChannelBadge channel={v.channel} channels={channels} />
                  <StageBadge stage={v.stage} />
                  {v.script?.generatedBy && <span className="chip">{v.script.generatedBy === 'claude' ? '✦ Claude' : '◐ template'}</span>}
                </div>
                <div className="font-medium mt-1.5 truncate">{v.title}</div>
                {v.script?.narration && <div className="text-xs text-sub mt-0.5 line-clamp-1">{v.script.narration}</div>}
              </div>
              <div className="text-right shrink-0">
                <div className="text-xs text-sub">{fmt(v.updated_at)}</div>
                {v.scheduled_at && <div className="text-[11px] text-blue-300 mt-0.5">⏰ {fmt(v.scheduled_at)}</div>}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function fmt(s) {
  if (!s) return '';
  const d = new Date(s.replace(' ', 'T'));
  if (isNaN(d)) return s;
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
