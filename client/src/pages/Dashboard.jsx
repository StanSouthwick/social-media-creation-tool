import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useApp } from '../store.jsx';
import { STAGE_META } from '../ui.jsx';

export default function Dashboard() {
  const { channels, filter, stages } = useApp();
  const [data, setData] = useState(null);
  const navigate = useNavigate();

  useEffect(() => { api.dashboard().then(setData).catch(() => {}); }, []);

  if (!data) return <div className="text-sub">Loading dashboard…</div>;

  const ids = filter === 'both' ? Object.keys(channels) : [filter];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold">Dashboard</h1>
        <p className="text-sub text-sm">Both channels at a glance — research to published.</p>
      </div>

      <div className={`grid gap-5 ${ids.length > 1 ? 'lg:grid-cols-2' : ''}`}>
        {ids.map((id) => (
          <ChannelCard key={id} id={id} channel={channels[id]} stats={data.channels[id]} stages={stages} navigate={navigate} />
        ))}
      </div>

      <UpcomingStrip data={data} channels={channels} ids={ids} navigate={navigate} />
    </div>
  );
}

function ChannelCard({ id, channel, stats, stages, navigate }) {
  if (!stats) return null;
  return (
    <div className="card overflow-hidden">
      <div className="px-5 py-4 border-b border-line flex items-center justify-between"
        style={{ background: `linear-gradient(90deg, ${channel.accent}14, transparent)` }}>
        <div>
          <div className="font-bold text-lg" style={{ color: channel.accent }}>{channel.name}</div>
          <div className="text-xs text-sub">{channel.tagline}</div>
        </div>
        <div className="text-right">
          <div className="text-2xl font-extrabold">{stats.total}</div>
          <div className="text-[11px] text-sub uppercase tracking-wider">videos</div>
        </div>
      </div>

      <div className="px-5 py-4">
        <div className="grid grid-cols-3 gap-3 mb-4">
          <Stat label="This week" value={stats.weekCount} />
          <Stat label="This month" value={stats.monthCount} />
          <Stat label="Queue depth" value={stats.queueDepth} accent={channel.accent} />
        </div>

        <div className="text-[11px] text-sub uppercase tracking-wider mb-2">Pipeline</div>
        <div className="space-y-1.5">
          {stages.map((s) => {
            const n = stats.byStage[s] || 0;
            const max = Math.max(1, ...stages.map((x) => stats.byStage[x] || 0));
            return (
              <div key={s} className="flex items-center gap-3">
                <div className="w-20 text-xs" style={{ color: STAGE_META[s]?.color }}>{STAGE_META[s]?.label}</div>
                <div className="flex-1 h-2 bg-line rounded-full overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${(n / max) * 100}%`, background: STAGE_META[s]?.color }} />
                </div>
                <div className="w-6 text-right text-xs font-semibold">{n}</div>
              </div>
            );
          })}
        </div>

        <button className="btn-ghost w-full mt-4 justify-center" onClick={() => navigate('/trends')}>
          ◎ Scan trends for {channel.name}
        </button>
      </div>
    </div>
  );
}

function Stat({ label, value, accent }) {
  return (
    <div className="bg-panel2 rounded-lg p-3 border border-line">
      <div className="text-2xl font-extrabold" style={accent ? { color: accent } : {}}>{value}</div>
      <div className="text-[11px] text-sub">{label}</div>
    </div>
  );
}

function UpcomingStrip({ data, channels, ids, navigate }) {
  const upcoming = ids
    .flatMap((id) => (data.channels[id]?.upcoming || []).map((u) => ({ ...u, channel: id })))
    .sort((a, b) => (a.scheduled_at || '').localeCompare(b.scheduled_at || ''))
    .slice(0, 6);

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-semibold">Upcoming scheduled posts</h2>
        <button className="text-xs text-sub hover:text-white" onClick={() => navigate('/calendar')}>View calendar →</button>
      </div>
      {upcoming.length === 0 ? (
        <div className="text-sub text-sm py-4">Nothing scheduled yet. Queue a topic, finish a video, then set a posting slot in the Publish tab.</div>
      ) : (
        <div className="space-y-2">
          {upcoming.map((u) => (
            <button key={u.id} onClick={() => navigate(`/video/${u.id}`)}
              className="w-full flex items-center gap-3 text-left bg-panel2 hover:bg-line border border-line rounded-lg px-3 py-2">
              <span className="w-1.5 h-8 rounded" style={{ background: channels[u.channel]?.accent }} />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium truncate">{u.title}</div>
                <div className="text-xs text-sub">{channels[u.channel]?.name}</div>
              </div>
              <div className="text-xs text-sub">{fmtDate(u.scheduled_at)}</div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function fmtDate(s) {
  if (!s) return '';
  const d = new Date(s.replace(' ', 'T'));
  if (isNaN(d)) return s;
  return d.toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}
