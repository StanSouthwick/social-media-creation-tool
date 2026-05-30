import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useApp } from '../store.jsx';
import { StageBadge } from '../ui.jsx';

export default function CalendarPage() {
  const { channels, filter } = useApp();
  const [calendar, setCalendar] = useState([]);
  const [cursor, setCursor] = useState(startOfMonth(new Date()));
  const navigate = useNavigate();

  useEffect(() => { api.dashboard().then((d) => setCalendar(d.calendar || [])).catch(() => {}); }, []);

  const items = calendar.filter((c) => filter === 'both' || c.channel === filter);
  const byDay = {};
  items.forEach((c) => { const k = dayKey(c.date); (byDay[k] ||= []).push(c); });

  const days = monthGrid(cursor);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Content Calendar</h1>
          <p className="text-sub text-sm">Scheduled & published videos across both channels.</p>
        </div>
        <div className="flex items-center gap-2">
          <button className="btn-ghost" onClick={() => setCursor(addMonths(cursor, -1))}>←</button>
          <div className="font-semibold w-40 text-center">{cursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</div>
          <button className="btn-ghost" onClick={() => setCursor(addMonths(cursor, 1))}>→</button>
        </div>
      </div>

      <div className="card p-3">
        <div className="grid grid-cols-7 gap-1 mb-1">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
            <div key={d} className="text-[11px] text-sub font-semibold text-center py-1">{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {days.map((d, i) => {
            const inMonth = d.getMonth() === cursor.getMonth();
            const list = byDay[dayKey(d.toISOString())] || [];
            const isToday = sameDay(d, new Date());
            return (
              <div key={i} className={`min-h-[88px] rounded-lg border p-1.5 ${inMonth ? 'bg-panel2 border-line' : 'bg-panel/40 border-transparent'}`}>
                <div className={`text-[11px] mb-1 ${isToday ? 'text-white font-bold' : 'text-sub'}`}>
                  {isToday ? '● ' : ''}{d.getDate()}
                </div>
                <div className="space-y-1">
                  {list.slice(0, 3).map((c) => (
                    <button key={c.id} onClick={() => navigate(`/video/${c.id}`)}
                      className="w-full text-left text-[10px] leading-tight px-1.5 py-1 rounded truncate"
                      style={{ background: `${channels[c.channel]?.accent}22`, color: channels[c.channel]?.accent }}
                      title={c.title}>
                      {c.stage === 'published' ? '✓ ' : '⏰ '}{c.title}
                    </button>
                  ))}
                  {list.length > 3 && <div className="text-[10px] text-sub px-1">+{list.length - 3} more</div>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="card p-4">
        <h3 className="font-semibold text-sm mb-3">All dated videos</h3>
        {items.length === 0 ? (
          <p className="text-sub text-sm">Nothing scheduled yet. Set a posting time from a video’s Publish tab.</p>
        ) : (
          <div className="space-y-2">
            {[...items].sort((a, b) => (a.date || '').localeCompare(b.date || '')).map((c) => (
              <button key={c.id} onClick={() => navigate(`/video/${c.id}`)} className="w-full flex items-center gap-3 text-left bg-panel2 hover:bg-line border border-line rounded-lg px-3 py-2">
                <span className="w-1.5 h-8 rounded" style={{ background: channels[c.channel]?.accent }} />
                <div className="flex-1 min-w-0"><div className="text-sm font-medium truncate">{c.title}</div><div className="text-xs text-sub">{channels[c.channel]?.name}</div></div>
                <StageBadge stage={c.stage} />
                <div className="text-xs text-sub w-28 text-right">{fmt(c.date)}</div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function startOfMonth(d) { return new Date(d.getFullYear(), d.getMonth(), 1); }
function addMonths(d, n) { return new Date(d.getFullYear(), d.getMonth() + n, 1); }
function monthGrid(cursor) {
  const first = startOfMonth(cursor);
  const startDow = (first.getDay() + 6) % 7; // Monday=0
  const start = new Date(first); start.setDate(first.getDate() - startDow);
  return Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
}
function dayKey(iso) { if (!iso) return ''; return new Date(iso.replace(' ', 'T')).toISOString().slice(0, 10); }
function sameDay(a, b) { return a.toDateString() === b.toDateString(); }
function fmt(s) { if (!s) return ''; const d = new Date(s.replace(' ', 'T')); return isNaN(d) ? s : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); }
