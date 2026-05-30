import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { GenButton, CopyButton } from '../VideoStudio.jsx';

export default function ScriptTab({ ctx }) {
  const { video, patch, notify, setVideo, channel } = ctx;
  const [busy, setBusy] = useState(false);
  const [narration, setNarration] = useState(video.script?.narration || '');

  useEffect(() => setNarration(video.script?.narration || ''), [video.id, video.script?.narration]);

  const wordCount = narration.trim() ? narration.trim().split(/\s+/).length : 0;
  const inRange = wordCount >= 70 && wordCount <= 120;

  const generate = async () => {
    setBusy(true);
    try {
      const res = await api.generateScript(video.id);
      setVideo(res.video);
      notify(res.warning || `Script package generated (${res.generatedBy === 'claude' ? 'Claude' : 'template'}).`, res.warning ? 'warn' : 'success');
    } catch (e) { notify(e.message, 'error'); }
    finally { setBusy(false); }
  };

  const saveNarration = async () => {
    const wc = narration.trim() ? narration.trim().split(/\s+/).length : 0;
    await patch({ script: { ...(video.script || {}), narration, wordCount: wc } });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-semibold">Narration script</h2>
          <p className="text-sub text-sm">Hook-first, 70–120 words (~30–45s read-aloud). Editable — auto-saves on blur.</p>
        </div>
        <GenButton onClick={generate} busy={busy} accent={channel.accent}
          label={video.script?.narration ? '✦ Regenerate' : '✦ Generate package'} />
      </div>

      {!video.script?.narration && !narration && (
        <div className="card p-8 text-center text-sub">
          Generate a full cinematic package — narration, 4–6 shot prompts, caption overlays, and a CapCut assembly plan.
        </div>
      )}

      {(video.script?.narration || narration) && (
        <>
          <div className="card p-4">
            <textarea className="input min-h-[160px] resize-y leading-relaxed" value={narration}
              onChange={(e) => setNarration(e.target.value)} onBlur={saveNarration} />
            <div className="flex items-center justify-between mt-2">
              <span className={`text-xs font-semibold ${inRange ? 'text-emerald-400' : 'text-amber-400'}`}>
                {wordCount} words {inRange ? '✓ in range' : '· target 70–120'}
              </span>
              <CopyButton text={narration} label="Copy script" />
            </div>
          </div>

          <CaptionsEditor video={video} patch={patch} />
        </>
      )}
    </div>
  );
}

function CaptionsEditor({ video, patch }) {
  const [captions, setCaptions] = useState(video.captions || []);
  useEffect(() => setCaptions(video.captions || []), [video.id, video.captions]);

  const update = (i, field, val) => {
    const next = captions.map((c, idx) => (idx === i ? { ...c, [field]: field === 'atSeconds' ? Number(val) : val } : c));
    setCaptions(next);
  };
  const save = () => patch({ captions });
  const add = () => { const next = [...captions, { text: 'NEW CAPTION', atSeconds: 0, note: '' }]; setCaptions(next); patch({ captions: next }); };
  const remove = (i) => { const next = captions.filter((_, idx) => idx !== i); setCaptions(next); patch({ captions: next }); };

  if (!captions.length) return null;
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold text-sm">Caption overlays <span className="text-sub font-normal">— bold on-screen lines added in CapCut</span></h3>
        <button className="btn-ghost" onClick={add}>+ Add</button>
      </div>
      <div className="space-y-2">
        {captions.map((c, i) => (
          <div key={i} className="flex items-center gap-2">
            <input type="number" className="input w-16 text-center" value={c.atSeconds} onChange={(e) => update(i, 'atSeconds', e.target.value)} onBlur={save} title="seconds" />
            <input className="input flex-1 font-semibold tracking-wide" value={c.text} onChange={(e) => update(i, 'text', e.target.value)} onBlur={save} />
            <input className="input flex-1 text-xs text-sub" value={c.note || ''} placeholder="lands on…" onChange={(e) => update(i, 'note', e.target.value)} onBlur={save} />
            <button className="btn-ghost px-2" onClick={() => remove(i)}>✕</button>
          </div>
        ))}
      </div>
    </div>
  );
}
