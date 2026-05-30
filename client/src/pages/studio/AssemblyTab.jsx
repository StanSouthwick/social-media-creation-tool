import { CopyButton } from '../../ui.jsx';

const TRANSITION_COLOR = { cut: '#8b90a3', dissolve: '#a855f7', fade: '#f59e0b', 'cross-dissolve': '#a855f7', 'fade to black': '#f59e0b', 'hard cut': '#8b90a3' };

export default function AssemblyTab({ ctx }) {
  const { video, channel } = ctx;
  const assembly = video.assembly;
  const shots = video.shots || [];
  const captions = video.captions || [];

  if (!assembly || !assembly.timeline?.length) {
    return <div className="card p-8 text-center text-sub">Generate the script package first to build your CapCut assembly timeline.</div>;
  }

  const timeline = assembly.timeline;
  const total = assembly.totalRuntimeSec || timeline.reduce((a, t) => a + (t.durationSec || 0), 0) || 40;
  const pct = (sec) => `${Math.min(100, (sec / total) * 100)}%`;

  const COLORS = ['#22d3ee', '#a855f7', '#f59e0b', '#10b981', '#3b82f6', '#ec4899'];

  const assemblyText = buildAssemblyText(video, total);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-semibold">CapCut assembly guide</h2>
          <p className="text-sub text-sm">Target runtime ~{total}s · voiceover runs underneath from 0:00.</p>
        </div>
        <CopyButton text={assemblyText} label="Copy assembly notes" />
      </div>

      {/* Visual timeline */}
      <div className="card p-4 space-y-2 overflow-x-auto">
        <Ruler total={total} />

        {/* Clip lane */}
        <Lane label="Clips">
          <div className="relative h-12 flex gap-0.5">
            {timeline.map((t, i) => {
              const shot = shots[t.shotIndex] || {};
              return (
                <div key={i} className="relative h-full rounded-md flex flex-col justify-center px-2 overflow-hidden"
                  style={{ width: pct(t.durationSec || total / timeline.length), background: `${COLORS[i % COLORS.length]}33`, border: `1px solid ${COLORS[i % COLORS.length]}` }}
                  title={shot.prompt}>
                  <div className="text-[10px] font-bold truncate" style={{ color: COLORS[i % COLORS.length] }}>SHOT {t.shotIndex + 1}</div>
                  <div className="text-[10px] text-gray-300 truncate">{shot.title || ''}</div>
                  {t.transitionOut && i < timeline.length - 1 && (
                    <span className="absolute -right-0.5 top-1/2 -translate-y-1/2 z-10 text-[8px] px-1 rounded-sm font-bold"
                      style={{ background: TRANSITION_COLOR[t.transitionOut?.toLowerCase()] || '#8b90a3', color: '#0a0b0f' }}>
                      {shortT(t.transitionOut)}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </Lane>

        {/* Voiceover lane */}
        <Lane label="Voiceover">
          <div className="h-7 rounded-md bg-white/10 border border-white/20 flex items-center px-2 text-[11px] text-gray-300">
            🎙 Narration — 0:00 → {fmtTime(total)} (full bed)
          </div>
        </Lane>

        {/* Captions lane */}
        <Lane label="Captions">
          <div className="relative h-8">
            <div className="absolute inset-0 rounded-md bg-panel2 border border-line" />
            {captions.map((c, i) => (
              <div key={i} className="absolute top-0 h-full flex items-center" style={{ left: pct(c.atSeconds) }}>
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded -translate-x-1/2 whitespace-nowrap"
                  style={{ background: channel.accent, color: '#0a0b0f' }} title={c.note}>{c.text}</span>
              </div>
            ))}
          </div>
        </Lane>
      </div>

      {/* Transition legend + segments */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="card p-4">
          <h3 className="font-semibold text-sm mb-3">Shot-by-shot timing</h3>
          <div className="space-y-2">
            {timeline.map((t, i) => (
              <div key={i} className="flex items-center gap-3 text-sm">
                <span className="font-mono text-xs text-sub w-20">{fmtTime(t.startSec)}–{fmtTime(t.startSec + (t.durationSec || 0))}</span>
                <span className="font-semibold w-14" style={{ color: COLORS[i % COLORS.length] }}>Shot {t.shotIndex + 1}</span>
                <span className="text-gray-300 flex-1 truncate">{t.narrationSegment || shots[t.shotIndex]?.narrationSegment || shots[t.shotIndex]?.title || ''}</span>
                {i < timeline.length - 1 && <span className="chip">{t.transitionOut || 'cut'}</span>}
              </div>
            ))}
          </div>
          {assembly.notes && <p className="text-xs text-sub mt-3 border-t border-line pt-3">💡 {assembly.notes}</p>}
        </div>

        <div className="card p-4 space-y-3">
          <h3 className="font-semibold text-sm">Export settings</h3>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <ExportItem label="Resolution" value="1080 × 1920" />
            <ExportItem label="Aspect" value="9:16 vertical" />
            <ExportItem label="Runtime" value="Under 60s" />
            <ExportItem label="Bitrate" value="High / 4K-source" />
          </div>
          <div className="border-t border-line pt-3">
            <div className="label">Caption font for this channel</div>
            <div className="text-sm" style={{ color: channel.accent }}>{assembly.fontStyle || channel.captionFont}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Ruler({ total }) {
  const ticks = [];
  for (let s = 0; s <= total; s += 5) ticks.push(s);
  return (
    <div className="relative h-4 flex text-[9px] text-sub">
      {ticks.map((s) => (
        <div key={s} className="absolute" style={{ left: `${(s / total) * 100}%` }}>
          <span className="-translate-x-1/2 inline-block">{fmtTime(s)}</span>
        </div>
      ))}
    </div>
  );
}

function Lane({ label, children }) {
  return (
    <div className="flex items-center gap-3 min-w-[520px]">
      <div className="w-16 text-[11px] text-sub uppercase tracking-wider shrink-0">{label}</div>
      <div className="flex-1">{children}</div>
    </div>
  );
}

function ExportItem({ label, value }) {
  return (
    <div className="bg-panel2 border border-line rounded-lg px-3 py-2">
      <div className="text-[10px] text-sub uppercase tracking-wider">{label}</div>
      <div className="font-semibold">{value}</div>
    </div>
  );
}

function shortT(t) {
  const l = t.toLowerCase();
  if (l.includes('dissolve')) return 'DIS';
  if (l.includes('fade')) return 'FADE';
  return 'CUT';
}
function fmtTime(s) {
  s = Math.round(s);
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${String(sec).padStart(2, '0')}`;
}
function buildAssemblyText(video, total) {
  const shots = video.shots || [];
  const lines = [`CAPCUT ASSEMBLY — ${video.title}`, `Target runtime: ~${total}s · 1080x1920 · 9:16 · high bitrate`, '', 'TIMELINE:'];
  (video.assembly?.timeline || []).forEach((t, i) => {
    const shot = shots[t.shotIndex] || {};
    lines.push(`  ${fmtTime(t.startSec)}-${fmtTime(t.startSec + (t.durationSec || 0))}  Shot ${t.shotIndex + 1} (${shot.title || ''})  →  ${t.transitionOut || 'cut'}`);
  });
  lines.push('', 'VOICEOVER: narration runs 0:00 → end under all clips.');
  lines.push('', 'CAPTIONS:');
  (video.captions || []).forEach((c) => lines.push(`  ${fmtTime(c.atSeconds)}  "${c.text}"  (${c.note || ''})`));
  lines.push('', `FONT: ${video.assembly?.fontStyle || ''}`);
  return lines.join('\n');
}
