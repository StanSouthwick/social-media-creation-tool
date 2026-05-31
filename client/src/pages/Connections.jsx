import { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useApp } from '../store.jsx';
import { ChannelBadge, Sparkline, Delta, fmtNum, Spinner, Toast, Empty } from '../ui.jsx';
import AddAccountModal from './connections/AddAccountModal.jsx';

export default function Connections() {
  const { channels, status, refreshStatus } = useApp();
  const [accounts, setAccounts] = useState(null);
  const [adding, setAdding] = useState(false);
  const [toast, setToast] = useState(null);
  const [params, setParams] = useSearchParams();

  const load = useCallback(async () => {
    const { accounts } = await api.accounts();
    setAccounts(accounts);
  }, []);

  useEffect(() => { load(); refreshStatus(); }, [load, refreshStatus]);

  // Handle the OAuth callback redirect (?connected=ok|error).
  useEffect(() => {
    const c = params.get('connected');
    if (!c) return;
    if (c === 'ok') setToast({ tone: 'success', msg: 'Channel connected via Google ✓' });
    else setToast({ tone: 'error', msg: `Connection failed: ${params.get('msg') || 'unknown error'}` });
    load();
    params.delete('connected'); params.delete('msg'); params.delete('account');
    setParams(params, { replace: true });
  }, [params, setParams, load]);

  const note = (msg, tone = 'info') => setToast({ msg, tone });

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-xl font-bold">Channels & Connections</h1>
          <p className="text-sub text-sm">Connect your real social accounts to pull live metrics and get AI growth suggestions.</p>
        </div>
        <button className="btn-primary" onClick={() => setAdding(true)}>+ Add channel</button>
      </div>

      {!status?.providers?.find((p) => p.id === 'youtube')?.oauth && (
        <div className="rounded-lg border border-line bg-panel2 px-4 py-3 text-sm text-sub">
          💡 You can add a channel by <strong className="text-gray-200">handle/URL</strong> right now (public metrics work with a YouTube API key, or
          sample data without one). For private analytics — watch time, CTR, revenue — add Google OAuth credentials in <a className="text-gray-200 underline" href="/settings">Settings</a> and use “Connect with Google”.
        </div>
      )}

      {accounts == null ? (
        <div className="text-sub">Loading accounts…</div>
      ) : accounts.length === 0 ? (
        <div className="card"><Empty icon="🔗" title="No channels connected yet">Click “Add channel” to connect a YouTube channel and start tracking live metrics.</Empty></div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {accounts.map((a) => (
            <AccountCard key={a.id} account={a} channels={channels} onChange={load} note={note} />
          ))}
        </div>
      )}

      {adding && (
        <AddAccountModal
          channels={channels} status={status}
          onClose={() => setAdding(false)}
          onAdded={() => { setAdding(false); load(); note('Channel added & metrics pulled.', 'success'); }}
          onError={(m) => note(m, 'error')}
        />
      )}
      {toast && <Toast msg={toast.msg} tone={toast.tone} />}
    </div>
  );
}

function AccountCard({ account, channels, onChange, note }) {
  const [busy, setBusy] = useState(false);
  const [sugBusy, setSugBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const a = account;
  const ch = a.channelId ? channels[a.channelId] : null;
  const accent = ch?.accent || '#22d3ee';
  const m = a.metrics;

  const sync = async () => {
    setBusy(true);
    try { await api.syncAccount(a.id); onChange(); note('Metrics refreshed.', 'success'); }
    catch (e) { note(e.message, 'error'); }
    finally { setBusy(false); }
  };
  const suggest = async () => {
    setSugBusy(true);
    try { await api.accountSuggestions(a.id); onChange(); setOpen(true); }
    catch (e) { note(e.message, 'error'); }
    finally { setSugBusy(false); }
  };
  const remove = async () => {
    if (!confirm(`Disconnect ${a.title}?`)) return;
    try { await api.deleteAccount(a.id); onChange(); } catch (e) { note(e.message, 'error'); }
  };

  return (
    <div className="card overflow-hidden" style={{ borderTop: `2px solid ${accent}` }}>
      <div className="p-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-lg shrink-0 grid place-items-center text-ink font-bold overflow-hidden"
            style={{ background: `linear-gradient(140deg, ${accent}, ${accent}88)` }}>
            {a.thumbnailUrl ? <img src={a.thumbnailUrl} alt="" className="w-full h-full object-cover" /> : (a.title || '?').slice(0, 2).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-semibold truncate">{a.title}</span>
              <span className="chip">▶ {a.platform}</span>
            </div>
            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
              {a.handle && <span className="text-xs text-sub truncate">{a.handle}</span>}
              <AuthBadge type={a.authType} />
              {a.isMock && <span className="chip text-amber-300 border-amber-700/50">sample data</span>}
              {ch && <ChannelBadge channel={ch.id} channels={channels} />}
            </div>
          </div>
          <Sparkline data={a.sparkline} color={accent} w={88} h={30} />
        </div>

        {a.status === 'error' && <div className="mt-2 text-xs text-red-300">⚠ {a.lastError}</div>}

        {m ? (
          <div className="grid grid-cols-4 gap-2 mt-4">
            <Metric label="Subscribers" value={fmtNum(m.subscribers)} delta={a.delta?.subscribers} />
            <Metric label="Views" value={fmtNum(m.views)} delta={a.delta?.views} />
            <Metric label="Videos" value={fmtNum(m.videoCount)} delta={a.delta?.videoCount} />
            <Metric label={m.ctr != null ? 'CTR' : 'Avg/video'} value={m.ctr != null ? `${m.ctr}%` : fmtNum(m.extra?.avgViewsPerVideo)} />
          </div>
        ) : (
          <div className="text-sub text-sm mt-3">No metrics yet — hit Sync.</div>
        )}

        {m && (m.watchTimeMin != null || m.avgViewPct != null || m.estRevenue != null) && (
          <div className="grid grid-cols-3 gap-2 mt-2">
            {m.avgViewPct != null && <Metric small label="Avg view %" value={`${m.avgViewPct}%`} />}
            {m.watchTimeMin != null && <Metric small label="Watch (min)" value={fmtNum(m.watchTimeMin)} />}
            {m.estRevenue != null && <Metric small label="Est. revenue" value={`$${fmtNum(m.estRevenue)}`} />}
          </div>
        )}

        <div className="flex items-center gap-2 mt-4">
          <button className="btn-ghost" onClick={sync} disabled={busy}>{busy ? <Spinner label="Syncing…" /> : '↻ Sync'}</button>
          <button className="btn-accent" style={{ background: accent }} onClick={suggest} disabled={sugBusy}>
            {sugBusy ? <Spinner label="Thinking…" /> : '✦ Suggest improvements'}
          </button>
          <button className="btn-ghost ml-auto" onClick={() => setOpen((o) => !o)} disabled={!a.suggestions}>
            {a.suggestions ? (open ? 'Hide' : 'Suggestions') : ''}
          </button>
          <button className="btn-ghost px-2" onClick={remove} title="Disconnect">🗑</button>
        </div>

        <div className="text-[11px] text-sub mt-2">
          {a.lastSyncedAt ? `Synced ${timeAgo(a.lastSyncedAt)}` : 'Never synced'}
          {m?.source && ` · ${m.source}`}
        </div>
      </div>

      {open && a.suggestions && <SuggestionList suggestions={a.suggestions} accent={accent} />}
    </div>
  );
}

function SuggestionList({ suggestions, accent }) {
  return (
    <div className="border-t border-line bg-panel2/40 p-4">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-sub">AI suggestions</span>
        <span className="chip">{suggestions.generatedBy === 'claude' ? '✦ Claude' : '◐ heuristic'}</span>
      </div>
      {suggestions.summary && <p className="text-sm text-gray-300 mb-3">{suggestions.summary}</p>}
      <div className="space-y-2">
        {suggestions.items.map((s, i) => (
          <div key={i} className="bg-panel border border-line rounded-lg p-3">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm flex-1">{s.title}</span>
              <span className="pill px-2 py-0.5" style={{ background: `${accent}1a`, color: accent }}>impact {s.impact}</span>
              <span className="chip">effort {s.effort}</span>
            </div>
            <p className="text-xs text-sub mt-1">{s.detail}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function Metric({ label, value, delta, small }) {
  return (
    <div className={`bg-panel2 border border-line rounded-lg ${small ? 'px-2 py-1.5' : 'p-2.5'}`}>
      <div className="text-[10px] text-sub uppercase tracking-wider truncate">{label}</div>
      <div className={`font-bold ${small ? 'text-sm' : 'text-lg'} tabular-nums`}>{value}</div>
      {delta && <Delta delta={delta} />}
    </div>
  );
}

function AuthBadge({ type }) {
  const map = {
    oauth: { t: '🔐 OAuth', c: 'text-emerald-300 border-emerald-700/50' },
    public: { t: '🌐 Public', c: 'text-blue-300 border-blue-700/50' },
    manual: { t: '✎ Manual', c: 'text-sub' },
  };
  const m = map[type] || map.manual;
  return <span className={`chip ${m.c}`}>{m.t}</span>;
}

function timeAgo(s) {
  const d = new Date(s); const sec = (Date.now() - d.getTime()) / 1000;
  if (sec < 60) return 'just now';
  if (sec < 3600) return `${Math.floor(sec / 60)}m ago`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}h ago`;
  return `${Math.floor(sec / 86400)}d ago`;
}
