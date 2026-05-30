import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useApp } from '../store.jsx';
import { ChannelBadge, StageBadge, CopyButton, Spinner, Toast } from '../ui.jsx';
import ScriptTab from './studio/ScriptTab.jsx';
import ShotsTab from './studio/ShotsTab.jsx';
import AssemblyTab from './studio/AssemblyTab.jsx';
import MetadataTab from './studio/MetadataTab.jsx';
import PublishTab from './studio/PublishTab.jsx';

const TABS = ['Script', 'Shots', 'Assembly', 'Metadata', 'Publish'];

export default function VideoStudio() {
  const { id } = useParams();
  const { channels, stages } = useApp();
  const [video, setVideo] = useState(null);
  const [tab, setTab] = useState('Script');
  const [toast, setToast] = useState(null);
  const navigate = useNavigate();

  const load = useCallback(async () => {
    try { const { video } = await api.video(id); setVideo(video); }
    catch (e) { setToast({ tone: 'error', msg: e.message }); }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const patch = async (body) => {
    const { video } = await api.updateVideo(id, body);
    setVideo(video);
    return video;
  };

  const notify = (msg, tone = 'info') => setToast({ msg, tone });

  if (!video) return <div className="text-sub">Loading…</div>;
  const channel = channels[video.channel];
  const ctx = { video, setVideo, patch, notify, reload: load, channel };

  return (
    <div className="space-y-5">
      <button onClick={() => navigate(-1)} className="text-xs text-sub hover:text-white">← Back</button>

      <div className="card p-5">
        <div className="flex items-start gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-2">
              <ChannelBadge channel={video.channel} channels={channels} />
              <StageBadge stage={video.stage} />
            </div>
            <TitleEditor video={video} patch={patch} />
          </div>
          <div className="flex items-center gap-2">
            <select className="input w-36" value={video.stage} onChange={(e) => patch({ stage: e.target.value })}>
              {stages.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <button className="btn-ghost" title="Delete video"
              onClick={async () => { if (confirm('Delete this video?')) { await api.deleteVideo(id); navigate('/library'); } }}>🗑</button>
          </div>
        </div>
      </div>

      <div className="flex gap-1 border-b border-line">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2.5 text-sm font-semibold border-b-2 -mb-px transition-colors ${
              tab === t ? 'border-white text-white' : 'border-transparent text-sub hover:text-gray-300'}`}>
            {t}
          </button>
        ))}
      </div>

      <div>
        {tab === 'Script' && <ScriptTab ctx={ctx} />}
        {tab === 'Shots' && <ShotsTab ctx={ctx} />}
        {tab === 'Assembly' && <AssemblyTab ctx={ctx} />}
        {tab === 'Metadata' && <MetadataTab ctx={ctx} />}
        {tab === 'Publish' && <PublishTab ctx={ctx} />}
      </div>

      {toast && <Toast msg={toast.msg} tone={toast.tone} />}
    </div>
  );
}

function TitleEditor({ video, patch }) {
  const [val, setVal] = useState(video.title);
  useEffect(() => setVal(video.title), [video.title]);
  return (
    <input
      className="bg-transparent text-xl font-bold w-full outline-none focus:bg-panel2 rounded px-1 -mx-1"
      value={val}
      onChange={(e) => setVal(e.target.value)}
      onBlur={() => val.trim() && val !== video.title && patch({ title: val.trim() })}
    />
  );
}

export { TABS };
export const GenButton = ({ onClick, busy, label, accent }) => (
  <button className="btn-accent" style={{ background: accent }} onClick={onClick} disabled={busy}>
    {busy ? <Spinner label="Generating…" /> : label}
  </button>
);
export { CopyButton };
