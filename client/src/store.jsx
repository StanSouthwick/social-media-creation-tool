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

  const refreshStatus = useCallback(async () => {
    try { setStatus(await api.status()); } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const { channels: list, stages } = await api.channels();
        const map = {};
        list.forEach((c) => { map[c.id] = c; });
        setChannels(map);
        setStages(stages);
        await refreshStatus();
      } finally {
        setLoaded(true);
      }
    })();
  }, [refreshStatus]);

  const activeChannelIds = filter === 'both' ? Object.keys(channels) : [filter];

  return (
    <AppCtx.Provider value={{ channels, stages, status, filter, setFilter, activeChannelIds, loaded, refreshStatus }}>
      {children}
    </AppCtx.Provider>
  );
}

export function channelColor(channels, id) {
  return channels[id]?.accent || '#888';
}
