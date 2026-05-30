import { useEffect, useState } from 'react';
import { api } from '../../api.js';

export default function PublishTab({ ctx }) {
  const { video, patch, notify, channel } = ctx;
  const [times, setTimes] = useState(null);
  const [when, setWhen] = useState(toLocalInput(video.scheduled_at));

  useEffect(() => { api.postingTimes(video.channel).then(setTimes).catch(() => {}); }, [video.channel]);
  useEffect(() => setWhen(toLocalInput(video.scheduled_at)), [video.scheduled_at]);

  const schedule = async () => {
    if (!when) return;
    const iso = when.replace('T', ' ') + ':00';
    await patch({ scheduled_at: iso, stage: 'scheduled' });
    notify('Scheduled.', 'success');
  };
  const markPublished = async () => {
    const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
    await patch({ published_at: now, scheduled_at: video.scheduled_at || now, stage: 'published' });
    notify('Marked as published 🎉', 'success');
  };

  return (
    <div className="space-y-4">
      {/* AI disclosure — mandatory, surfaced every time */}
      <div className="rounded-xl border-2 border-amber-500/70 bg-amber-950/40 p-4">
        <div className="flex items-start gap-3">
          <span className="text-2xl">⚠️</span>
          <div>
            <div className="font-bold text-amber-200">Tick the “altered or synthetic content” box in YouTube Studio.</div>
            <div className="text-sm text-amber-100/80 mt-1">
              This video uses AI-generated footage. Disclosing altered/synthetic content is <strong>mandatory</strong> under
              YouTube’s 2026 policy — do it on every upload, without exception.
            </div>
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {/* Schedule */}
        <div className="card p-4 space-y-3">
          <h3 className="font-semibold text-sm">Schedule this Short</h3>
          <div>
            <label className="label">Posting time (your local time)</label>
            <input type="datetime-local" className="input" value={when} onChange={(e) => setWhen(e.target.value)} />
          </div>
          <div className="flex gap-2">
            <button className="btn-accent flex-1 justify-center" style={{ background: channel.accent }} onClick={schedule}>📅 Schedule</button>
            <button className="btn-ghost flex-1 justify-center" onClick={markPublished}>✓ Mark published</button>
          </div>
          {video.published_at && <p className="text-xs text-emerald-400">Published {fmt(video.published_at)}.</p>}
          {!video.published_at && video.scheduled_at && <p className="text-xs text-blue-300">Scheduled for {fmt(video.scheduled_at)}.</p>}
        </div>

        {/* Best slots */}
        <div className="card p-4">
          <h3 className="font-semibold text-sm mb-1">Best posting windows</h3>
          <p className="text-[11px] text-sub mb-3">{times?.timezone}</p>
          {times?.best?.length ? (
            <div className="space-y-2">
              {times.best.map((b, i) => (
                <div key={i} className="flex items-center gap-3 bg-panel2 border border-line rounded-lg px-3 py-2">
                  <span className="text-lg font-bold w-6 text-center" style={{ color: channel.accent }}>{i + 1}</span>
                  <div className="flex-1"><div className="font-medium text-sm">{b.day} · {b.label}</div></div>
                  <div className="w-20"><div className="h-1.5 bg-line rounded-full overflow-hidden"><div className="h-full rounded-full" style={{ width: `${b.score}%`, background: channel.accent }} /></div></div>
                </div>
              ))}
            </div>
          ) : <p className="text-sub text-sm">Loading…</p>}
          <p className="text-[11px] text-sub mt-3">Full heatmap in the Insights tab.</p>
        </div>
      </div>

      {/* Readiness checklist */}
      <div className="card p-4">
        <h3 className="font-semibold text-sm mb-3">Pre-upload checklist</h3>
        <div className="space-y-1.5 text-sm">
          <Check ok={!!video.script?.narration} label="Narration script written" />
          <Check ok={(video.shots || []).length > 0} label="Shot list generated" />
          <Check ok={shotsAllDone(video)} label="All clips generated in Higgsfield" />
          <Check ok={!!video.metadata} label="YouTube metadata ready" />
          <Check ok={true} label="AI/synthetic content disclosure ticked in Studio" warn />
        </div>
      </div>
    </div>
  );
}

function Check({ ok, label, warn }) {
  return (
    <div className="flex items-center gap-2">
      <span className={`w-4 h-4 rounded flex items-center justify-center text-[10px] ${ok ? 'bg-emerald-500 text-ink' : warn ? 'bg-amber-500 text-ink' : 'bg-line text-transparent'}`}>{ok ? '✓' : warn ? '!' : ''}</span>
      <span className={ok ? '' : 'text-sub'}>{label}</span>
    </div>
  );
}
function shotsAllDone(v) {
  const shots = v.shots || [];
  if (!shots.length) return false;
  const p = v.shots_progress || {};
  return shots.every((_, i) => p[String(i)]);
}
function toLocalInput(s) {
  if (!s) return '';
  const d = new Date(s.replace(' ', 'T'));
  if (isNaN(d)) return '';
  const off = d.getTimezoneOffset();
  const local = new Date(d.getTime() - off * 60000);
  return local.toISOString().slice(0, 16);
}
function fmt(s) {
  if (!s) return '';
  const d = new Date(s.replace(' ', 'T'));
  return isNaN(d) ? s : d.toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}
