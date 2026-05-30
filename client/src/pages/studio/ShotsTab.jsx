import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { CopyButton } from '../../ui.jsx';

export default function ShotsTab({ ctx }) {
  const { video, setVideo, notify, channel } = ctx;
  const [hf, setHf] = useState(null);
  useEffect(() => { api.higgsfield().then(setHf).catch(() => {}); }, []);

  const shots = video.shots || [];
  const progress = video.shots_progress || {};
  const doneCount = Object.values(progress).filter(Boolean).length;

  const toggle = async (i) => {
    try {
      const { video: v } = await api.setShotProgress(video.id, i, !progress[String(i)]);
      setVideo(v);
    } catch (e) { notify(e.message, 'error'); }
  };

  const allPrompts = shots.map((s, i) => `Shot ${i + 1} — ${s.title}\n${s.prompt}`).join('\n\n');

  if (!shots.length) {
    return <div className="card p-8 text-center text-sub">Generate the script package first (Script tab) to get your shot list.</div>;
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-amber-700/50 bg-amber-950/30 px-4 py-3 text-sm text-amber-200">
        <strong>No text in any shot.</strong> AI video can’t render legible words — every prompt is textless by design.
        All titles & captions are added later in CapCut.
      </div>

      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-semibold">Shot list — {shots.length} cinematic prompts</h2>
          <p className="text-sub text-sm">{doneCount}/{shots.length} generated</p>
        </div>
        <CopyButton text={allPrompts} label="⧉ Copy all prompts" copiedLabel="All copied!" />
      </div>

      {/* Higgsfield guided workflow */}
      <div className="card p-4 flex items-center gap-3">
        <div className="flex-1">
          <div className="font-semibold text-sm">Higgsfield workflow {hf?.connected && <span className="chip ml-1">connected</span>}</div>
          <div className="text-xs text-sub mt-0.5">{hf?.message || 'Copy a prompt, generate the clip in Higgsfield, then tick it off here. Progress saves automatically.'}</div>
        </div>
        <a className="btn-accent" style={{ background: channel.accent }} href={hf?.openUrl || 'https://higgsfield.ai/'} target="_blank" rel="noreferrer">↗ Open Higgsfield</a>
      </div>

      <div className="space-y-3">
        {shots.map((s, i) => {
          const done = !!progress[String(i)];
          return (
            <div key={i} className={`card p-4 ${done ? 'border-emerald-700/50' : ''}`}>
              <div className="flex items-start gap-3">
                <button onClick={() => toggle(i)}
                  className={`mt-0.5 w-6 h-6 rounded-md border flex items-center justify-center shrink-0 ${done ? 'bg-emerald-500 border-emerald-500 text-ink' : 'border-line text-transparent hover:border-gray-500'}`}>✓</button>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold" style={{ color: channel.accent }}>SHOT {i + 1}</span>
                    <span className="font-semibold text-sm">{s.title}</span>
                    {done && <span className="chip text-emerald-300 border-emerald-700/50">generated</span>}
                  </div>
                  <p className="text-sm text-gray-300 mt-1.5 leading-relaxed">{s.prompt}</p>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {s.camera && <span className="chip">🎥 {s.camera}</span>}
                    {s.lighting && <span className="chip">💡 {s.lighting}</span>}
                    {s.narrationSegment && <span className="chip">🗣 {s.narrationSegment}</span>}
                  </div>
                </div>
                <CopyButton text={s.prompt} label="Copy" />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
