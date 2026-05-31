import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useApp } from '../store.jsx';
import { Toast } from '../ui.jsx';

export default function Settings() {
  const { channels, refreshStatus } = useApp();
  const [settings, setSettings] = useState(null);
  const [form, setForm] = useState({});
  const [toast, setToast] = useState(null);

  useEffect(() => { api.getSettings().then((s) => { setSettings(s); setForm({}); }).catch(() => {}); }, []);

  if (!settings) return <div className="text-sub">Loading…</div>;

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const save = async () => {
    try {
      const updated = await api.saveSettings(form);
      setSettings(updated); setForm({});
      await refreshStatus();
      setToast({ tone: 'success', msg: 'Settings saved.' });
    } catch (e) { setToast({ tone: 'error', msg: e.message }); }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-xl font-bold">Settings</h1>
        <p className="text-sub text-sm">Credentials are stored server-side in your local database — never in the browser.</p>
      </div>

      <Section title="AI & generation keys" desc="The app runs without these using high-quality templates; add keys to unlock live AI.">
        <Secret label="Anthropic API key (Claude — scripts, metadata, live trend scanning)" k="anthropicApiKey" settings={settings} form={form} set={set} placeholder="sk-ant-…" />
        <Secret label="HuggingFace token (FLUX.1 cover images)" k="huggingfaceApiKey" settings={settings} form={form} set={set} placeholder="hf_…" />
        <Secret label="Higgsfield API key" k="higgsfieldApiKey" settings={settings} form={form} set={set} placeholder="optional" />
        <Secret label="Higgsfield API secret" k="higgsfieldApiSecret" settings={settings} form={form} set={set} placeholder="optional" />
      </Section>

      <Section title="Connected channels — YouTube / Google" desc="For live metrics. A Data API key alone unlocks public stats; OAuth credentials add private analytics (watch time, CTR, revenue).">
        <Secret label="YouTube Data API key (public metrics)" k="youtubeApiKey" settings={settings} form={form} set={set} placeholder="AIza…" />
        <Field label="Google OAuth Client ID (private analytics)" k="googleClientId" settings={settings} form={form} set={set} placeholder="…apps.googleusercontent.com" />
        <Secret label="Google OAuth Client Secret" k="googleClientSecret" settings={settings} form={form} set={set} placeholder="GOCSPX-…" />
        <Field label="OAuth redirect URI" k="googleRedirectUri" settings={settings} form={form} set={set} placeholder="http://localhost:4000/api/auth/youtube/callback" />
        <p className="text-[11px] text-sub">Add this exact redirect URI to your OAuth client in Google Cloud Console, and enable the YouTube Data API v3 + YouTube Analytics API.</p>
      </Section>

      <Section title="Channel preferences">
        <Field label={`${channels.stacksmarter?.name || 'StackSmarter'} — YouTube channel`} k="youtubeChannelStackSmarter" settings={settings} form={form} set={set} placeholder="@yourhandle" />
        <Field label={`${channels.vaultfiles?.name || 'The Vault Files'} — YouTube channel`} k="youtubeChannelVaultFiles" settings={settings} form={form} set={set} placeholder="@yourhandle" />
        <div>
          <label className="label">Default channel</label>
          <select className="input" value={form.defaultChannel ?? settings.defaultChannel ?? ''} onChange={(e) => set('defaultChannel', e.target.value)}>
            <option value="">No default</option>
            {Object.values(channels).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <Field label="Preferred posting schedule note" k="preferredScheduleNote" settings={settings} form={form} set={set} placeholder="e.g. 2 Shorts/week per channel, evenings" />
      </Section>

      <div className="flex justify-end">
        <button className="btn-primary" onClick={save} disabled={Object.keys(form).length === 0}>Save settings</button>
      </div>

      {toast && <Toast msg={toast.msg} tone={toast.tone} />}
    </div>
  );
}

function Section({ title, desc, children }) {
  return (
    <div className="card p-5 space-y-4">
      <div>
        <h2 className="font-semibold">{title}</h2>
        {desc && <p className="text-sub text-sm">{desc}</p>}
      </div>
      {children}
    </div>
  );
}

function Field({ label, k, settings, form, set, placeholder }) {
  const value = form[k] ?? settings[k] ?? '';
  return (
    <div>
      <label className="label">{label}</label>
      <input className="input" value={value} onChange={(e) => set(k, e.target.value)} placeholder={placeholder} />
    </div>
  );
}

function Secret({ label, k, settings, form, set, placeholder }) {
  const isSet = settings[`${k}__set`];
  const editing = form[k] !== undefined;
  return (
    <div>
      <label className="label flex items-center gap-2">
        {label}
        {isSet && !editing && <span className="chip text-emerald-300 border-emerald-700/50">stored ✓</span>}
      </label>
      <div className="flex gap-2">
        <input className="input flex-1" type="text" placeholder={isSet && !editing ? settings[k] : placeholder}
          value={editing ? form[k] : ''} onChange={(e) => set(k, e.target.value)} />
        {editing && <button className="btn-ghost" onClick={() => set(k, undefined)} title="cancel">↺</button>}
      </div>
      {isSet && !editing && <p className="text-[11px] text-sub mt-1">Leave blank to keep the stored key. Type to replace it.</p>}
    </div>
  );
}
