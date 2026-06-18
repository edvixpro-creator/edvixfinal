import { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight, Plus, Clock, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import EventDialog, { CalendarEvent, CATEGORIES, getCategoryMeta } from "./event-dialog";

const DAYS_FULL = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS_SHORT = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

function toDateStr(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function getWeekStart(date: Date) {
  const d = new Date(date);
  d.setDate(d.getDate() - d.getDay());
  d.setHours(0, 0, 0, 0);
  return d;
}

export default function WeekView() {
  const today = new Date();
  const [weekStart, setWeekStart] = useState(() => getWeekStart(today));
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [editEvent, setEditEvent] = useState<CalendarEvent | null>(null);
  const [initialDate, setInitialDate] = useState<string | undefined>(undefined);

  const todayStr = toDateStr(today);

  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + i);
    return d;
  });

  function fetchEvents(ws: Date) {
    const start = toDateStr(ws);
    const we = new Date(ws); we.setDate(we.getDate() + 6);
    const end = toDateStr(we);
    setLoading(true);
    fetch(`/api/calendar/events?startDate=${start}&endDate=${end}`)
      .then(r => r.json()).then(setEvents).finally(() => setLoading(false));
  }

  useEffect(() => { fetchEvents(weekStart); }, [weekStart]);

  function prevWeek() { const d = new Date(weekStart); d.setDate(d.getDate() - 7); setWeekStart(d); }
  function nextWeek() { const d = new Date(weekStart); d.setDate(d.getDate() + 7); setWeekStart(d); }
  function goToday() { setWeekStart(getWeekStart(today)); }

  const weekEnd = new Date(weekStart); weekEnd.setDate(weekEnd.getDate() + 6);
  const weekLabel = weekStart.getMonth() === weekEnd.getMonth()
    ? `${MONTHS_SHORT[weekStart.getMonth()]} ${weekStart.getDate()} – ${weekEnd.getDate()}, ${weekStart.getFullYear()}`
    : `${MONTHS_SHORT[weekStart.getMonth()]} ${weekStart.getDate()} – ${MONTHS_SHORT[weekEnd.getMonth()]} ${weekEnd.getDate()}, ${weekStart.getFullYear()}`;

  function openNew(date: Date) { setEditEvent(null); setInitialDate(toDateStr(date)); setShowDialog(true); }
  function openEdit(e: CalendarEvent) { setEditEvent(e); setInitialDate(undefined); setShowDialog(true); }

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center gap-3 px-4 py-3 border-b bg-white">
        <div className="flex items-center gap-1">
          <button onClick={prevWeek} className="p-1.5 rounded hover:bg-gray-100 text-gray-600"><ChevronLeft size={16} /></button>
          <h2 className="text-sm font-bold text-[#1e3a5f] w-56 text-center">{weekLabel}</h2>
          <button onClick={nextWeek} className="p-1.5 rounded hover:bg-gray-100 text-gray-600"><ChevronRight size={16} /></button>
        </div>
        <Button variant="outline" size="sm" className="h-7 text-xs" onClick={goToday}>Today</Button>
        <div className="ml-auto flex items-center gap-2">
          {loading && <span className="text-xs text-muted-foreground">Loading…</span>}
          <Button size="sm" className="h-7 text-xs bg-[#1e3a5f] hover:bg-[#16304f] text-white gap-1"
            onClick={() => openNew(new Date())}>
            <Plus size={13} />New Event
          </Button>
        </div>
      </div>

      {/* Week grid */}
      <div className="flex-1 overflow-auto bg-gray-50">
        <div className="min-w-[700px] bg-white">
          {/* Day headers */}
          <div className="grid grid-cols-7 border-b border-l">
            {weekDays.map((day, i) => {
              const ds = toDateStr(day);
              const isToday = ds === todayStr;
              return (
                <div key={i} className={`border-r text-center py-3 ${isToday ? "bg-blue-50" : ""}`}>
                  <div className={`text-xs font-semibold uppercase tracking-wide ${isToday ? "text-[#1e3a5f]" : "text-gray-400"}`}>{DAYS_SHORT[day.getDay()]}</div>
                  <div className={`inline-flex items-center justify-center w-8 h-8 rounded-full text-lg font-bold mt-0.5 ${isToday ? "bg-[#1e3a5f] text-white" : "text-gray-700"}`}>
                    {day.getDate()}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Event columns */}
          <div className="grid grid-cols-7 border-l" style={{ minHeight: 400 }}>
            {weekDays.map((day, i) => {
              const ds = toDateStr(day);
              const isToday = ds === todayStr;
              const dayEvents = events.filter(e => e.startDate <= ds && e.endDate >= ds);
              return (
                <div key={i}
                  className={`border-r border-b p-2 min-h-[300px] cursor-pointer hover:bg-blue-50/30 transition-colors ${isToday ? "bg-blue-50/20" : ""}`}
                  onClick={() => openNew(day)}>
                  {dayEvents.length === 0 && (
                    <div className="h-full flex items-start pt-4 justify-center text-xs text-gray-200 select-none">No events</div>
                  )}
                  <div className="space-y-1">
                    {dayEvents.map(event => {
                      const cat = getCategoryMeta(event.category);
                      return (
                        <div key={event.id}
                          onClick={ev => { ev.stopPropagation(); openEdit(event); }}
                          className="rounded-md p-2 cursor-pointer hover:opacity-80 transition-opacity"
                          style={{ background: cat.bg, borderLeft: `3px solid ${cat.color}` }}>
                          <div className="text-xs font-semibold truncate" style={{ color: cat.color }}>{event.title}</div>
                          {!event.allDay && event.startTime && (
                            <div className="text-[10px] text-gray-500 flex items-center gap-0.5 mt-0.5">
                              <Clock size={9} />{event.startTime}{event.endTime ? ` – ${event.endTime}` : ""}
                            </div>
                          )}
                          {event.location && (
                            <div className="text-[10px] text-gray-400 flex items-center gap-0.5 mt-0.5 truncate">
                              <MapPin size={9} />{event.location}
                            </div>
                          )}
                          <div className="text-[9px] mt-1 px-1.5 py-0.5 rounded-full inline-block font-semibold"
                            style={{ background: cat.color + "20", color: cat.color }}>
                            {cat.label}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <EventDialog isOpen={showDialog} onClose={() => setShowDialog(false)}
        event={editEvent} initialDate={initialDate}
        onSaved={() => fetchEvents(weekStart)}
        onDeleted={() => fetchEvents(weekStart)} />
    </div>
  );
}
