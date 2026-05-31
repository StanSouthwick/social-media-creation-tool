# Dual-Channel AI Video Pipeline

A full-stack web app that runs the entire YouTube Shorts pipeline — **research → script → shot list → assembly guide → metadata → schedule** — for two channels at once:

| | **StackSmarter** | **The Vault Files** |
|---|---|---|
| **Niche** | AI tools & productivity for freelancers | History, mysteries & the unexplained |
| **Tone** | Honest, punchy, no hype | Suspenseful, evidence-first, never asserts |
| **Look** | Dark studios, neon, glowing screens | Fog, candlelight, aged documents, grain |

Built for a solo creator with ~3–7 hrs/week: every feature removes a step.

---

## Quick start

```bash
# from the repo root — installs root, server and client deps
npm run install:all

# run both API (:4000) and the Vite dev client (:5173)
npm run dev
```

Open **http://localhost:5173**.

**It works with zero API keys** — script/metadata/trend generation fall back to
high-quality, channel-aware templates so you can click through the whole flow
immediately. Add keys in **Settings** (or `.env`) to switch on live AI.

### Production (single origin)

```bash
npm run build       # builds the client into client/dist
npm start           # Express serves the API + the built client on :4000
```

### Keys (all optional)

Copy `.env.example` → `.env`, or paste them into the in-app **Settings** page
(stored server-side in SQLite, never in the browser):

| Key | Powers | Without it |
|---|---|---|
| `ANTHROPIC_API_KEY` | Claude script + metadata generation, **live web-search trend scanning** | Curated templates + seed topics |
| `HUGGINGFACE_API_KEY` | FLUX.1 9:16 cover images | Cover generation disabled |
| `HIGGSFIELD_API_KEY/SECRET` | Stored for the guided generation workflow | Guided workflow still works |

---

## Features

1. **Trend Scanner** — ranks 6–8 topics/channel by a composite *opportunity*
   score (velocity, relevance, volume, minus competition). Live web search via
   Claude when a key is set; curated seeds otherwise. Queue a topic → it becomes
   a video.
2. **Script & Shot-List Generator** — one click produces narration (70–120 words,
   hook-first), 4–6 **Higgsfield-ready cinematic shot prompts**, caption overlays,
   and a CapCut assembly plan. Everything is editable and auto-saved.
3. **Higgsfield integration** — copy-one / copy-all prompts, an *Open Higgsfield*
   launch panel, and a per-shot **generated** checklist that persists.
4. **CapCut assembly guide** — a real visual timeline: clip lane, voiceover bed,
   caption markers, transitions, plus the export-settings reminder (1080×1920,
   9:16, <60s, high bitrate) and the per-channel caption font.
5. **YouTube optimisation** — 5 SEO titles (<55 chars, CTR appeal), Shorts
   description, 8–12 tags, hashtags (always `#Shorts`), FLUX.1 cover, a
   copy-all-metadata button, a **best-posting-time heatmap**, and per-niche
   performance benchmarks. The mandatory **AI/synthetic-content disclosure**
   reminder shows on every Publish screen.
6. **Dashboard & calendar** — both channels side by side, pipeline counts, weekly
   /monthly stats, queue depth, and a month calendar of scheduled/published Shorts.
7. **Persistent storage** — SQLite for scripts, shot lists, metadata, schedules,
   and settings. Searchable content library. No `localStorage`.
8. **Channels & Connections** — channels are database-backed, so you can **add
   unlimited content channels** (each with its own tone, trend scanning, and
   script generation). **Connect real social accounts** to pull **live metrics**
   and get **AI growth suggestions**:
   - **Connect with Google (OAuth)** → private YouTube Analytics (watch time,
     avg view %, est. revenue).
   - **Add by handle / URL** → public stats (subscribers, views, video counts)
     via a YouTube Data API key.
   - **No credentials?** It still works with realistic **sample metrics** so you
     can see the whole flow.
   - Each sync stores a snapshot, so you get **deltas + sparklines** over time,
     and one-click **"Suggest improvements"** (Claude, with a heuristic
     fallback). Built on a **pluggable provider architecture** — TikTok /
     Instagram / X are stubbed for future wiring.

### Connecting a YouTube channel

**Public metrics (quickest):** enable *YouTube Data API v3* in Google Cloud,
create an **API key**, paste it into Settings (or `YOUTUBE_API_KEY`), then
**Channels → Add channel → Add by handle** with `@yourhandle`.

**Private analytics (OAuth):** create an *OAuth 2.0 Web client*, enable
*YouTube Data API v3* + *YouTube Analytics API*, add the redirect URI
(`…/api/auth/youtube/callback`) to the client, and set `GOOGLE_CLIENT_ID/SECRET`
(or paste them in Settings). Then **Add channel → Connect with Google**.
*(The OAuth redirect returns to the app's own origin — run the single-origin
production build, `npm run build && npm start`, when testing OAuth locally.)*

## Built-in guardrails

- **No text in shot prompts** — every generated prompt is textless (AI video
  can't render legible words); enforced in the system prompt *and* in code.
- **The Vault Files never asserts** — its system prompt forces "examine the
  evidence" framing and forbids stating unverified claims as fact.
- **AI disclosure every upload** — surfaced prominently on the Publish tab, no
  exceptions.

---

## Architecture

```
server/   Node + Express + better-sqlite3
  src/config/channels.js   channel personalities, tone, fonts, guardrails
  src/services/            anthropic · trends · huggingface · higgsfield · insights
  src/routes/api.js        REST API
  src/db.js                SQLite schema + settings (secrets masked to client)
client/   React + Vite + Tailwind
  src/pages/               Dashboard · TrendScanner · Library · Calendar · Insights · Settings
  src/pages/VideoStudio    Script · Shots · Assembly · Metadata · Publish tabs
```

**Models:** Claude `claude-sonnet-4-20250514` (override via `ANTHROPIC_MODEL`);
images via `black-forest-labs/FLUX.1-schnell` (override via `HF_IMAGE_MODEL`).

## Deploying

Single Node service — host on Railway/Render/Fly, or split the static client
(Vercel/Netlify) from the API. Set env vars on the host; SQLite needs a
persistent volume, or swap `server/src/db.js` for Postgres/Supabase.
