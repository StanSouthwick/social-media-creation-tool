import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useApp } from '../store.jsx';
import { ChannelBadge } from '../ui.jsx';

export default function Insights() {
  const { channels, filter } = useApp();
  const ids = filter === 'both' ? Object.keys(channels) : [filter];
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold">Insights</h1>
        <p className="text-sub text-sm">Best posting windows and per-niche performance benchmarks.</p>
      </div>
      {ids.map((id) => <ChannelInsights key={id} id={id} channel={channels[id]} />)}
    </div>
  );
}

function ChannelInsights({ id, channel }) {
  const [times, setTimes] = useState(null);
  const [bench, setBench] = useState(null);
  useEffect(() => {
    api.postingTimes(id).then(setTimes).catch(() => {});
    api.benchmarks(id).then(setBench).catch(() => {});
  }, [id]);

  return (
    <section className="card p-5 space-y-5">
      <div className="flex items-center gap-3">
        <ChannelBadge channel={id} channels={{ [id]: channel }} size="lg" />
        <span className="text-xs text-sub">{times?.timezone}</span>
      </div>

      {/* Heatmap */}
      {times && (
        <div>
          <h3 className="font-semibold text-sm mb-3">Weekly posting heatmap</h3>
          <div className="overflow-x-auto">
            <table className="border-separate" style={{ borderSpacing: 4 }}>
              <thead>
                <tr>
                  <th className="w-10"></th>
                  {times.hours.map((h) => <th key={h.hour} className="text-[10px] text-sub font-medium px-1">{h.label}</th>)}
                </tr>
              </thead>
              <tbody>
                {times.grid.map((row) => (
                  <tr key={row.day}>
                    <td className="text-[11px] text-sub font-semibold pr-1">{row.day}</td>
                    {row.slots.map((s) => (
                      <td key={s.hour}>
                        <div className="w-10 h-8 rounded grid place-items-center text-[10px] font-bold"
                          style={{ background: heat(s.score, channel.accent), color: s.score > 60 ? '#0a0b0f' : '#8b90a3' }}
                          title={`${row.day} ${s.label}: ${s.score}/100`}>
                          {s.score >= 80 ? '★' : ''}
                        </div>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap gap-4 mt-3">
            {times.dayRecs.map((d) => (
              <div key={d.day} className="text-xs"><span className="font-semibold" style={{ color: channel.accent }}>{d.day}</span><span className="text-sub"> — {d.reason}</span></div>
            ))}
          </div>
          <p className="text-[11px] text-sub mt-2">{times.note}</p>
        </div>
      )}

      {/* Benchmarks */}
      {bench && (
        <div className="border-t border-line pt-4">
          <h3 className="font-semibold text-sm mb-3">Performance benchmarks</h3>
          <div className="grid sm:grid-cols-2 gap-3 mb-3">
            <Bench label="Target watch-through" value={bench.watchThrough.target} note={bench.watchThrough.note} accent={channel.accent} />
            <Bench label="Target CTR" value={bench.ctr.target} note={bench.ctr.note} accent={channel.accent} />
          </div>
          <div className="space-y-1.5">
            {bench.bySubs.map((t) => (
              <div key={t.tier} className="flex items-start gap-3 text-sm bg-panel2 border border-line rounded-lg px-3 py-2">
                <span className="font-semibold w-28 shrink-0 text-xs pt-0.5">{t.tier}</span>
                <span className="font-bold" style={{ color: channel.accent }}>{t.typicalViews}</span>
                <span className="text-sub text-xs">{t.note}</span>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5 mt-3">
            {bench.levers.map((l) => <span key={l} className="chip">🎯 {l}</span>)}
          </div>
        </div>
      )}
    </section>
  );
}

function Bench({ label, value, note, accent }) {
  return (
    <div className="bg-panel2 border border-line rounded-lg p-3">
      <div className="text-[11px] text-sub uppercase tracking-wider">{label}</div>
      <div className="text-2xl font-extrabold" style={{ color: accent }}>{value}</div>
      <div className="text-xs text-sub mt-1">{note}</div>
    </div>
  );
}

function heat(score, accent) {
  const alpha = Math.max(0.06, score / 100);
  // accent is hex like #22d3ee
  const r = parseInt(accent.slice(1, 3), 16);
  const g = parseInt(accent.slice(3, 5), 16);
  const b = parseInt(accent.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
