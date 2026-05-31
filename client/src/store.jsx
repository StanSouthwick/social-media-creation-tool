import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api } from './api.js';

const AppCtx = createContext(null);
export const useApp = () => useContext(AppCtx);

// Channel filter for the whole app: 'both' | 'stacksmarter' | 'vaultfiles'.
export function AppProvider({ children }) {
  const [channels, setChannels] = useState({});
  const [stages, setStages] = useState([]);
  const [status, setStatus] = useState(null);
  const [filter, setFilter] = useState('both');
  const [loaded, setLoaded] = useState(false);
  const [theme, setThemeState] = useState(getInitialTheme);

  // Apply the theme class to <html> and remember the choice.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('light', theme === 'light');
    root.classList.toggle('dark', theme === 'dark');
    try { localStorage.setItem('theme', theme); } catch { /* ignore */ }
  }, [theme]);

  const toggleTheme = useCallback(() => setThemeState((t) => (t === 'dark' ? 'light' : 'dark')), []);

  const refreshStatus = useCallback(async () => {
    try { setStatus(await api.status()); } catch { /* ignore */ }
  }, []);

  const refreshChannels = useCallback(async () => {
    const { channels: list, stages } = await api.channels();
    const map = {};
    list.forEach((c) => { map[c.id] = c; });
    setChannels(map);
    if (stages) setStages(stages);
    return map;
  }, []);

  useEffect(() => {
    (async () => {
      try {
        await refreshChannels();
        await refreshStatus();
      } finally {
        setLoaded(true);
      }
    })();
  }, [refreshChannels, refreshStatus]);

  // If the active filter points at a channel that no longer exists, reset.
  useEffect(() => {
    if (filter !== 'both' && loaded && !channels[filter]) setFilter('both');
  }, [channels, filter, loaded]);

  const activeChannelIds = filter === 'both' ? Object.keys(channels) : [filter];

  return (
    <AppCtx.Provider value={{ channels, stages, status, filter, setFilter, activeChannelIds, loaded, refreshStatus, refreshChannels, theme, toggleTheme }}>
      {children}
    </AppCtx.Provider>
  );
}

function getInitialTheme() {
  try {
    const saved = localStorage.getItem('theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch { /* ignore */ }
  return 'dark';
}

export function channelColor(channels, id) {
  return channels[id]?.accent || '#888';
}
