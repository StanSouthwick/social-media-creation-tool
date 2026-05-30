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
      <circle cx="24" cy="24" r={r} fill="none" stroke="#262a38" strokeWidth="5" />
      <circle
        cx="24" cy="24" r={r} fill="none" stroke={color} strokeWidth="5" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c - (value / 100) * c} transform="rotate(-90 24 24)"
      />
      <text x="24" y="28" textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff">{value}</text>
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
      <div className="font-semibold text-gray-300 mb-1">{title}</div>
      <div className="text-sub text-sm max-w-md mx-auto">{children}</div>
    </div>
  );
}

export function Toast({ msg, tone = 'info' }) {
  if (!msg) return null;
  const colors = {
    info: 'bg-panel2 border-line text-gray-200',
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
