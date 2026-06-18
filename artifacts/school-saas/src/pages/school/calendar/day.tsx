import { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight, Plus, Clock, MapPin, Tag, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import EventDialog, { CalendarEvent, getCategoryMeta, getStatusMeta } from "./event-dialog";

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const WEEKDAYS = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];

function toDateStr(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function DayView() {
  const today = new Date();
  const [current, setCurrent] = useState(new Date(today));
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [editEvent, setEditEvent] = useState<CalendarEvent | null>(null);

  const dateStr = toDateStr(current);
  const todayStr = toDateStr(today);

  function fetchEvents(date: Date) {
    const ds = toDateStr(date);
    setLoading(true);
    fetch(`/api/calendar/events?startDate=${ds}&endDate=${ds}`)
      .then(r => r.json()).then(setEvents).finally(() => setLoading(false));
  }

  useEffect(() => { fetchEvents(current); }, [current]);

  function prevDay() { const d = new Date(current); d.setDate(d.getDate() - 1); setCurrent(d); }
  function nextDay() { const d = new Date(current); d.setDate(d.getDate() + 1); setCurrent(d); }
  function goToday() { setCurrent(new Date(today)); }

  function openNew() { setEditEvent(null); setShowDialog(true); }
  function openEdit(e: CalendarEvent) { setEditEvent(e); setShowDialog(true); }

  const allDayEvents = events.filter(e => e.allDay);
  const timedEvents = events.filter(e => !e.allDay && e.startTime).sort((a, b) => (a.startTime ?? "").localeCompare(b.startTime ?? ""));

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center gap-3 px-4 py-3 border-b bg-white">
        <div className="flex items-center gap-1">
          <button onClick={prevDay} className="p-1.5 rounded hover:bg-gray-100 text-gray-600"><ChevronLeft size={16} /></button>
          <div className="text-center w-52">
            <div className="text-sm font-bold text-[#1e3a5f]">{WEEKDAYS[current.getDay()]}</div>
            <div className="text-xs text-muted-foreground">{MONTHS[current.getMonth()]} {current.getDate()}, {current.getFullYear()}</div>
          </div>
          <button onClick={nextDay} className="p-1.5 rounded hover:bg-gray-100 text-gray-600"><ChevronRight size={16} /></button>
        </div>
        <Button variant="outline" size="sm" className={`h-7 text-xs ${dateStr === todayStr ? "border-[#1e3a5f] text-[#1e3a5f]" : ""}`}
          onClick={goToday}>Today</Button>
        <div className="ml-auto flex items-center gap-2">
          {loading && <span className="text-xs text-muted-foreground">Loading…</span>}
          <Button size="sm" className="h-7 text-xs bg-[#1e3a5f] hover:bg-[#16304f] text-white gap-1" onClick={openNew}>
            <Plus size={13} />New Event
          </Button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-5 bg-gray-50">
        {loading ? (
          <div className="text-center text-sm text-muted-foreground pt-16">Loading…</div>
        ) : events.length === 0 ? (
          <div className="text-center py-16">
            <div className="text-5xl mb-3">📅</div>
            <p className="text-base font-semibold text-gray-700">No events on this day</p>
            <p className="text-sm text-muted-foreground mt-1 mb-4">Click below to schedule something</p>
            <Button size="sm" className="bg-[#1e3a5f] hover:bg-[#16304f] text-white gap-1" onClick={openNew}>
              <Plus size={13} />Create Event
            </Button>
          </div>
        ) : (
          <div className="max-w-2xl mx-auto space-y-4">
            {/* All-day events */}
            {allDayEvents.length > 0 && (
              <div>
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">All Day</h3>
                <div className="space-y-2">
                  {allDayEvents.map(event => <EventCard key={event.id} event={event} onEdit={openEdit} />)}
                </div>
              </div>
            )}

            {/* Timed events */}
            {timedEvents.length > 0 && (
              <div>
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Timed Events</h3>
                <div className="space-y-2">
                  {timedEvents.map(event => <EventCard key={event.id} event={event} onEdit={openEdit} />)}
                </div>
              </div>
            )}

            {/* Remaining (no time, not all-day) */}
            {events.filter(e => !e.allDay && !e.startTime).map(event => (
              <EventCard key={event.id} event={event} onEdit={openEdit} />
            ))}
          </div>
        )}
      </div>

      <EventDialog isOpen={showDialog} onClose={() => setShowDialog(false)}
        event={editEvent} initialDate={dateStr}
        onSaved={() => fetchEvents(current)}
        onDeleted={() => fetchEvents(current)} />
    </div>
  );
}

function EventCard({ event, onEdit }: { event: CalendarEvent; onEdit: (e: CalendarEvent) => void }) {
  const cat = getCategoryMeta(event.category);
  const st = getStatusMeta(event.status);
  return (
    <div className="bg-white rounded-xl border cursor-pointer hover:shadow-md transition-shadow"
      style={{ borderLeft: `4px solid ${cat.color}` }}
      onClick={() => onEdit(event)}>
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-gray-800">{event.title}</h3>
              <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold" style={{ background: cat.bg, color: cat.color }}>{cat.label}</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold"
                style={{ background: st.color + "15", color: st.color }}>{st.label}</span>
            </div>
            {event.description && <p className="text-xs text-gray-500 mt-1">{event.description}</p>}
          </div>
        </div>
        <div className="flex flex-wrap gap-3 mt-3">
          {!event.allDay && event.startTime && (
            <span className="text-xs text-gray-500 flex items-center gap-1">
              <Clock size={11} />{event.startTime}{event.endTime ? ` – ${event.endTime}` : ""}
            </span>
          )}
          {event.allDay && (
            <span className="text-xs text-gray-400 flex items-center gap-1">
              <Clock size={11} />All Day
            </span>
          )}
          {event.location && (
            <span className="text-xs text-gray-500 flex items-center gap-1">
              <MapPin size={11} />{event.location}
            </span>
          )}
          {event.className && (
            <span className="text-xs text-gray-500 flex items-center gap-1">
              <Tag size={11} />{event.className}
            </span>
          )}
        </div>
        {/* Visibility */}
        <div className="flex gap-2 mt-2">
          {event.visibleToTeachers && <span className="text-[10px] text-gray-400 flex items-center gap-0.5"><Users size={9} />Teachers</span>}
          {event.visibleToStudents && <span className="text-[10px] text-gray-400 flex items-center gap-0.5"><Users size={9} />Students</span>}
          {event.visibleToParents && <span className="text-[10px] text-gray-400 flex items-center gap-0.5"><Users size={9} />Parents</span>}
        </div>
      </div>
    </div>
  );
}
