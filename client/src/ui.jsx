import { useState } from 'react';

export function ChannelBadge({ channel, channels, size = 'sm' }) {
  const c = channels[channel];
  if (!c) return null;
  const pad = size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs';
  return (
    <span
      className={`pill ${pad}`}
      style={{ background: `${c.accent}1a`, color: c.accent, border: `1px solid ${c.accent}55` }}
    >
      {c.name}
    </span>
  );
}

export function CopyButton({ text, label = 'Copy', copiedLabel = 'Copied!', className = '' }) {
  const [done, setDone] = useState(false);
  return (
    <button
      className={`btn-ghost ${className}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          // Fallback for non-secure contexts.
          const ta = document.createElement('textarea');
          ta.value = text; document.body.appendChild(ta); ta.select();
          document.execCommand('copy'); document.body.removeChild(ta);
        }
        setDone(true);
        setTimeout(() => setDone(false), 1400);
      }}
    >
      {done ? '✓ ' + copiedLabel : label}
    </button>
  );
}

export function ScoreBar({ value, color = '#22d3ee', invert = false }) {
  const display = invert ? 100 - value : value;
  return (
    <div className="h-1.5 w-full bg-line rounded-full overflow-hidden">
      <div className="h-full rounded-full" style={{ width: `${display}%`, background: color }} />
    </div>
  );
}

export function OpportunityRing({ value, color }) {
  const r = 18, c = 2 * Math.PI * r;
  return (
    <svg width="48" height="48" viewBox="0 0 48 48" className="shrink-0">
      <circle cx="24" cy="24" r={r} fill="none" stroke="rgb(var(--c-line))" strokeWidth="5" />
      <circle
        cx="24" cy="24" r={r} fill="none" stroke={color} strokeWidth="5" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c - (value / 100) * c} transform="rotate(-90 24 24)"
      />
      <text x="24" y="28" textAnchor="middle" fontSize="13" fontWeight="700" fill="rgb(var(--c-text))">{value}</text>
    </svg>
  );
}

export function Spinner({ label }) {
  return (
    <span className="inline-flex items-center gap-2 text-sub text-sm">
      <span className="w-3.5 h-3.5 border-2 border-sub border-t-transparent rounded-full animate-spin" />
      {label}
    </span>
  );
}

export function Empty({ icon = '◍', title, children }) {
  return (
    <div className="text-center py-16 px-6">
      <div className="text-4xl mb-3 opacity-40">{icon}</div>
      <div className="font-semibold text-text mb-1">{title}</div>
      <div className="text-sub text-sm max-w-md mx-auto">{children}</div>
    </div>
  );
}

export function Toast({ msg, tone = 'info' }) {
  if (!msg) return null;
  const colors = {
    info: 'bg-panel2 border-line text-text',
    warn: 'bg-amber-950/60 border-amber-700/60 text-amber-200',
    error: 'bg-red-950/60 border-red-800/60 text-red-200',
    success: 'bg-emerald-950/60 border-emerald-800/60 text-emerald-200',
  };
  return (
    <div className={`fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-lg border text-sm shadow-xl ${colors[tone]}`}>
      {msg}
    </div>
  );
}

export function fmtNum(n) {
  if (n == null || Number.isNaN(n)) return '–';
  const abs = Math.abs(n);
  if (abs >= 1e9) return (n / 1e9).toFixed(1).replace(/\.0$/, '') + 'B';
  if (abs >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
  if (abs >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'k';
  return String(n);
}

export function Delta({ delta, suffix = '' }) {
  if (!delta || delta.abs == null) return null;
  if (delta.abs === 0) return <span className="text-sub text-xs">±0</span>;
  const up = delta.abs > 0;
  return (
    <span className={`text-xs font-semibold ${up ? 'text-emerald-400' : 'text-red-400'}`}>
      {up ? '▲' : '▼'} {fmtNum(Math.abs(delta.abs))}{suffix}{delta.pct != null ? ` (${up ? '+' : ''}${delta.pct}%)` : ''}
    </span>
  );
}

export function Sparkline({ data = [], color = '#22d3ee', w = 120, h = 32 }) {
  if (!data.length) return <div style={{ width: w, height: h }} className="rounded bg-panel2" />;
  if (data.length === 1) data = [data[0], data[0]];
  const min = Math.min(...data), max = Math.max(...data);
  const span = max - min || 1;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - ((v - min) / span) * (h - 4) - 2;
    return [x, y];
  });
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const area = `${d} L${w},${h} L0,${h} Z`;
  const last = pts[pts.length - 1];
  return (
    <svg width={w} height={h} className="overflow-visible">
      <defs>
        <linearGradient id={`sg-${color.replace('#', '')}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#sg-${color.replace('#', '')})`} />
      <path d={d} fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={last[0]} cy={last[1]} r="2.5" fill={color} />
    </svg>
  );
}

export const STAGE_META = {
  research: { label: 'Research', color: '#8b90a3' },
  script: { label: 'Script', color: '#22d3ee' },
  shots: { label: 'Shots', color: '#a855f7' },
  assembly: { label: 'Assembly', color: '#f59e0b' },
  scheduled: { label: 'Scheduled', color: '#3b82f6' },
  published: { label: 'Published', color: '#10b981' },
};

export function StageBadge({ stage }) {
  const m = STAGE_META[stage] || { label: stage, color: '#888' };
  return (
    <span className="pill px-2 py-0.5" style={{ background: `${m.color}1a`, color: m.color, border: `1px solid ${m.color}55` }}>
      {m.label}
    </span>
  );
}
