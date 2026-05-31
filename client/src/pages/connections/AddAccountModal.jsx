import { useState } from 'react';
import { api } from '../../api.js';
import { useApp } from '../../store.jsx';
import { Spinner } from '../../ui.jsx';

const METHODS = [
  { id: 'oauth', label: 'Connect with Google', desc: 'Full private analytics (watch time, CTR, revenue). Requires Google OAuth setup.' },
  { id: 'public', label: 'Add by handle / URL', desc: 'Public metrics (subs, views, video counts). Uses a YouTube API key, or sample data.' },
  { id: 'manual', label: 'Manual / placeholder', desc: 'Track a channel without an API connection — enter details, metrics simulated.' },
];

export default function AddAccountModal({ channels, status, onClose, onAdded, onError }) {
  const { refreshChannels } = useApp();
  const [method, setMethod] = useState('public');
  const [platform] = useState('youtube');
  const [handle, setHandle] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [link, setLink] = useState('');           // '' | channelId | '__new'
  const [newName, setNewName] = useState('');
  const [newNiche, setNewNiche] = useState('');
  const [busy, setBusy] = useState(false);

  const oauthReady = status?.providers?.find((p) => p.id === 'youtube')?.oauth;

  const resolveChannelId = async () => {
    if (link === '__new') {
      if (!newName.trim()) throw new Error('Name your new content channel');
      const { channel } = await api.createChannel({ name: newName.trim(), niche: newNiche.trim() });
      await refreshChannels();
      return channel.id;
    }
    return link || null;
  };

  const submit = async () => {
    setBusy(true);
    try {
      if (method === 'oauth') {
        const channelId = await resolveChannelId();
        const { url } = await api.youtubeAuthStart(channelId);
        window.location.href = url; // leaves app → returns to /connections
        return;
      }
      if (method === 'public' && !handle.trim()) throw new Error('Enter a channel handle or URL');
      const channelId = await resolveChannelId();
      await api.addAccount({
        platform, method,
        handle: handle.trim() || undefined,
        apiKey: apiKey.trim() || undefined,
        channelId: channelId || undefined,
      });
      onAdded();
    } catch (e) {
      onError(e.message);
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onClick={onClose}>
      <div className="card w-full max-w-lg p-5 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold">Add a channel</h2>
          <button className="text-sub hover:text-text" onClick={onClose}>✕</button>
        </div>

        {/* Platform (YouTube active, others planned) */}
        <label className="label">Platform</label>
        <div className="flex flex-wrap gap-2 mb-4">
          {(status?.providers || [{ id: 'youtube', label: 'YouTube', planned: false }]).map((p) => (
            <button key={p.id} disabled={p.planned}
              className={`px-3 py-1.5 rounded-lg text-sm border ${p.id === platform ? 'bg-brand/15 text-brand border-brand/40' : 'bg-panel2 border-line text-sub'} ${p.planned ? 'opacity-40 cursor-not-allowed' : ''}`}>
              {p.label}{p.planned ? ' · soon' : ''}
            </button>
          ))}
        </div>

        {/* Method */}
        <label className="label">How do you want to connect?</label>
        <div className="space-y-2 mb-4">
          {METHODS.map((mo) => {
            const disabled = mo.id === 'oauth' && !oauthReady;
            return (
              <button key={mo.id} disabled={disabled} onClick={() => setMethod(mo.id)}
                className={`w-full text-left p-3 rounded-lg border transition-colors ${method === mo.id ? 'border-brand bg-brand/10' : 'border-line bg-panel2/40 hover:bg-panel2'} ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}>
                <div className="font-semibold text-sm flex items-center gap-2">
                  {mo.label}
                  {mo.id === 'oauth' && (oauthReady ? <span className="chip text-emerald-300 border-emerald-700/50">ready</span> : <span className="chip">needs setup</span>)}
                </div>
                <div className="text-xs text-sub mt-0.5">{mo.desc}</div>
              </button>
            );
          })}
        </div>

        {/* Inputs per method */}
        {method !== 'oauth' && (
          <div className="mb-4">
            <label className="label">Channel handle or URL</label>
            <input className="input" placeholder="@yourchannel or youtube.com/@yourchannel" value={handle} onChange={(e) => setHandle(e.target.value)} />
            {method === 'public' && (
              <>
                <label className="label mt-3">YouTube Data API key <span className="text-sub normal-case font-normal">(optional — falls back to sample data)</span></label>
                <input className="input" placeholder="Leave blank to use the global key or sample data" value={apiKey} onChange={(e) => setApiKey(e.target.value)} />
              </>
            )}
          </div>
        )}

        {/* Link to a content channel */}
        <label className="label">Link to a content channel <span className="text-sub normal-case font-normal">(for richer, niche-aware suggestions)</span></label>
        <select className="input mb-2" value={link} onChange={(e) => setLink(e.target.value)}>
          <option value="">— None —</option>
          {Object.values(channels).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          <option value="__new">＋ Create a new content channel…</option>
        </select>
        {link === '__new' && (
          <div className="space-y-2 mb-2 p-3 rounded-lg border border-line bg-panel2/40">
            <input className="input" placeholder="Channel name (e.g. Deep Space Daily)" value={newName} onChange={(e) => setNewName(e.target.value)} />
            <input className="input" placeholder="Niche (e.g. space exploration & astronomy news)" value={newNiche} onChange={(e) => setNewNiche(e.target.value)} />
            <p className="text-[11px] text-sub">This becomes a full content channel — its own tone, trend scanning, and script generation.</p>
          </div>
        )}

        <div className="flex gap-2 mt-4">
          <button className="btn-ghost flex-1 justify-center" onClick={onClose}>Cancel</button>
          <button className="btn-primary flex-1 justify-center" onClick={submit} disabled={busy}>
            {busy ? <Spinner label="Working…" /> : method === 'oauth' ? 'Continue with Google →' : 'Add channel'}
          </button>
        </div>
      </div>
    </div>
  );
}
