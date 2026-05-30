import { useState } from 'react';
import { api } from '../../api.js';
import { GenButton, CopyButton } from '../VideoStudio.jsx';
import { useApp } from '../../store.jsx';

export default function MetadataTab({ ctx }) {
  const { video, setVideo, notify, channel } = ctx;
  const { status } = useApp();
  const [busy, setBusy] = useState(false);
  const [coverBusy, setCoverBusy] = useState(false);
  const meta = video.metadata;

  const generate = async () => {
    setBusy(true);
    try {
      const res = await api.generateMetadata(video.id);
      setVideo(res.video);
      notify(res.warning || `Metadata generated (${res.generatedBy === 'claude' ? 'Claude' : 'template'}).`, res.warning ? 'warn' : 'success');
    } catch (e) { notify(e.message, 'error'); }
    finally { setBusy(false); }
  };

  const makeCover = async () => {
    setCoverBusy(true);
    try {
      const res = await api.generateCover(video.id);
      setVideo(res.video);
      notify('Cover image generated.', 'success');
    } catch (e) { notify(e.message.includes('NO_HF_KEY') ? 'Add a HuggingFace token in Settings to generate covers.' : e.message, 'error'); }
    finally { setCoverBusy(false); }
  };

  const allMeta = meta ? buildAll(meta) : '';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-semibold">YouTube optimisation</h2>
          <p className="text-sub text-sm">SEO titles, description, tags & hashtags for Shorts.</p>
        </div>
        <div className="flex gap-2">
          {meta && <CopyButton text={allMeta} label="⧉ Copy all metadata" copiedLabel="Copied for Studio!" />}
          <GenButton onClick={generate} busy={busy} accent={channel.accent} label={meta ? '✦ Regenerate' : '✦ Generate metadata'} />
        </div>
      </div>

      {!meta ? (
        <div className="card p-8 text-center text-sub">Generate optimised metadata — 5 title options, a Shorts-ready description, tags, and hashtags.</div>
      ) : (
        <div className="grid lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-4">
            <div className="card p-4">
              <h3 className="font-semibold text-sm mb-3">Title options <span className="text-sub font-normal">— under 55 chars</span></h3>
              <div className="space-y-2">
                {meta.titles.map((t, i) => (
                  <div key={i} className="flex items-center gap-3 bg-panel2 border border-line rounded-lg px-3 py-2">
                    <span className="text-xs font-mono text-sub w-10">{(t.text || '').length}/55</span>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-sm truncate">{t.text}</div>
                      {t.why && <div className="text-[11px] text-sub">{t.why}</div>}
                    </div>
                    <span className={`pill px-2 py-0.5 ${t.ctrAppeal === 'High' ? 'bg-emerald-900/40 text-emerald-300' : 'bg-panel text-sub'}`}>{t.ctrAppeal || ''} CTR</span>
                    <CopyButton text={t.text} label="Copy" />
                  </div>
                ))}
              </div>
            </div>

            <div className="card p-4">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-semibold text-sm">Description</h3>
                <CopyButton text={meta.description} label="Copy" />
              </div>
              <pre className="text-sm whitespace-pre-wrap font-sans text-gray-300 bg-panel2 border border-line rounded-lg p-3">{meta.description}</pre>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="card p-4">
                <div className="flex items-center justify-between mb-2"><h3 className="font-semibold text-sm">Tags ({meta.tags?.length})</h3><CopyButton text={meta.tags?.join(', ')} label="Copy" /></div>
                <div className="flex flex-wrap gap-1.5">{meta.tags?.map((t) => <span key={t} className="chip">{t}</span>)}</div>
              </div>
              <div className="card p-4">
                <div className="flex items-center justify-between mb-2"><h3 className="font-semibold text-sm">Hashtags</h3><CopyButton text={meta.hashtags?.join(' ')} label="Copy" /></div>
                <div className="flex flex-wrap gap-1.5">{meta.hashtags?.map((t) => <span key={t} className="chip" style={{ color: channel.accent }}>{t}</span>)}</div>
              </div>
            </div>
          </div>

          {/* Cover */}
          <div className="card p-4">
            <h3 className="font-semibold text-sm mb-3">Cover image <span className="text-sub font-normal">9:16</span></h3>
            <div className="aspect-[9/16] rounded-lg border border-line bg-panel2 overflow-hidden flex items-center justify-center mb-3">
              {video.coverUrl ? <img src={video.coverUrl} alt="cover" className="w-full h-full object-cover" />
                : <span className="text-sub text-xs text-center px-4">FLUX.1 cover preview</span>}
            </div>
            <button className="btn-ghost w-full justify-center" onClick={makeCover} disabled={coverBusy}>
              {coverBusy ? 'Generating…' : video.coverUrl ? '↻ Regenerate cover' : '✦ Generate cover'}
            </button>
            {!status?.huggingface && <p className="text-[11px] text-sub mt-2">Needs a HuggingFace token (Settings).</p>}
          </div>
        </div>
      )}
    </div>
  );
}

function buildAll(meta) {
  const best = meta.titles?.[0]?.text || '';
  return [
    `TITLE: ${best}`,
    '',
    'ALT TITLES:',
    ...meta.titles.slice(1).map((t) => `  • ${t.text}`),
    '',
    `DESCRIPTION:\n${meta.description}`,
    '',
    `TAGS: ${meta.tags?.join(', ')}`,
    `HASHTAGS: ${meta.hashtags?.join(' ')}`,
  ].join('\n');
}
