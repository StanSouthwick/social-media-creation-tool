import { NavLink, Route, Routes, useNavigate } from 'react-router-dom';
import { useApp } from './store.jsx';
import Dashboard from './pages/Dashboard.jsx';
import TrendScanner from './pages/TrendScanner.jsx';
import Library from './pages/Library.jsx';
import VideoStudio from './pages/VideoStudio.jsx';
import CalendarPage from './pages/Calendar.jsx';
import Insights from './pages/Insights.jsx';
import Connections from './pages/Connections.jsx';
import Settings from './pages/Settings.jsx';

const NAV = [
  { to: '/', label: 'Dashboard', icon: '◈', end: true },
  { to: '/trends', label: 'Trend Scanner', icon: '◎' },
  { to: '/library', label: 'Content Library', icon: '▤' },
  { to: '/connections', label: 'Channels', icon: '🔗' },
  { to: '/calendar', label: 'Calendar', icon: '▦' },
  { to: '/insights', label: 'Insights', icon: '◑' },
  { to: '/settings', label: 'Settings', icon: '⚙' },
];

export default function App() {
  const { loaded } = useApp();
  if (!loaded) {
    return (
      <div className="h-full grid place-items-center text-sub">
        <div className="animate-pulse">Loading pipeline…</div>
      </div>
    );
  }
  return (
    <div className="h-full flex">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar />
        <main className="flex-1 overflow-y-auto">
          <div className="max-w-6xl mx-auto px-6 py-6">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/trends" element={<TrendScanner />} />
              <Route path="/library" element={<Library />} />
              <Route path="/video/:id" element={<VideoStudio />} />
              <Route path="/calendar" element={<CalendarPage />} />
              <Route path="/insights" element={<Insights />} />
              <Route path="/connections" element={<Connections />} />
              <Route path="/settings" element={<Settings />} />
            </Routes>
          </div>
        </main>
      </div>
    </div>
  );
}

function Sidebar() {
  return (
    <aside className="w-60 shrink-0 bg-panel border-r border-line flex flex-col">
      <div className="px-5 py-5 border-b border-line">
        <div className="text-sm font-extrabold tracking-tight leading-tight">
          DUAL&middot;CHANNEL
        </div>
        <div className="text-[11px] text-sub mt-0.5">AI Video Pipeline</div>
      </div>
      <nav className="flex-1 p-3 space-y-1">
        {NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.end}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                isActive ? 'bg-panel2 text-white' : 'text-sub hover:text-gray-200 hover:bg-panel2/60'
              }`
            }
          >
            <span className="text-base w-4 text-center opacity-80">{n.icon}</span>
            {n.label}
          </NavLink>
        ))}
      </nav>
      <StatusFooter />
    </aside>
  );
}

function StatusFooter() {
  const { status } = useApp();
  const dot = (on) => (on ? 'bg-emerald-400' : 'bg-gray-600');
  return (
    <div className="p-4 border-t border-line text-[11px] text-sub space-y-1.5">
      <Row on={status?.anthropic} label="Claude (scripts)" dot={dot} />
      <Row on={status?.huggingface} label="HuggingFace (covers)" dot={dot} />
      <Row on={status?.higgsfield?.connected} label="Higgsfield" dot={dot} />
      <NavLink to="/settings" className="block pt-1 text-gray-400 hover:text-white">
        Configure keys →
      </NavLink>
    </div>
  );
}
function Row({ on, label, dot }) {
  return (
    <div className="flex items-center gap-2">
      <span className={`w-1.5 h-1.5 rounded-full ${dot(on)}`} />
      <span>{label}</span>
      <span className="ml-auto">{on ? 'on' : 'off'}</span>
    </div>
  );
}

function TopBar() {
  const { channels, filter, setFilter } = useApp();
  const navigate = useNavigate();
  const options = [{ id: 'both', name: 'Both Channels', accent: '#fff' }, ...Object.values(channels)];
  return (
    <header className="h-14 shrink-0 border-b border-line flex items-center gap-3 px-6 bg-ink/80 backdrop-blur">
      <div className="flex items-center gap-1 bg-panel border border-line rounded-lg p-1">
        {options.map((o) => {
          const active = filter === o.id;
          return (
            <button
              key={o.id}
              onClick={() => setFilter(o.id)}
              className="px-3 py-1 rounded-md text-xs font-semibold transition-colors"
              style={{
                background: active ? `${o.accent === '#fff' ? '#ffffff' : o.accent}22` : 'transparent',
                color: active ? (o.accent === '#fff' ? '#fff' : o.accent) : '#8b90a3',
              }}
            >
              {o.name}
            </button>
          );
        })}
      </div>
      <div className="ml-auto flex items-center gap-2">
        <button className="btn-ghost" onClick={() => navigate('/trends')}>◎ Find topics</button>
        <button className="btn-primary" onClick={() => navigate('/trends')}>+ New video</button>
      </div>
    </header>
  );
}
