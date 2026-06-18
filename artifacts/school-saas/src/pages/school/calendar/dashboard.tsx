import { useState, useEffect } from "react";
import { CalendarClock, MapPin, Clock, TrendingUp, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import EventDialog, { CalendarEvent, CATEGORIES, STATUSES, getCategoryMeta, getStatusMeta } from "./event-dialog";

function toDateStr(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

export default function CalendarDashboard() {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [editEvent, setEditEvent] = useState<CalendarEvent | null>(null);

  const today = new Date();
  const todayStr = toDateStr(today);

  function fetchEvents() {
    const start = todayStr;
    const d30 = new Date(today); d30.setDate(d30.getDate() + 30);
    const end = toDateStr(d30);
    setLoading(true);
    fetch(`/api/calendar/events?startDate=${start}&endDate=${end}`)
      .then(r => r.json()).then(setEvents).finally(() => setLoading(false));
  }

  useEffect(() => { fetchEvents(); }, []);

  const todayEvents = events.filter(e => e.startDate <= todayStr && e.endDate >= todayStr);
  const upcomingEvents = events.filter(e => e.startDate > todayStr).slice(0, 10);

  const monthCounts = CATEGORIES.map(cat => ({
    ...cat,
    count: events.filter(e => e.category === cat.id).length,
  })).filter(c => c.count > 0);

  function openEdit(event: CalendarEvent) { setEditEvent(event); setShowDialog(true); }
  function openNew() { setEditEvent(null); setShowDialog(true); }

  return (
    <div className="p-5 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-[#1e3a5f]">Activity Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {today.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
          </p>
        </div>
        <Button size="sm" className="bg-[#1e3a5f] hover:bg-[#16304f] text-white gap-1.5" onClick={openNew}>
          <Plus size={14} />New Event
        </Button>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "Today's Events", value: todayEvents.length, color: "#3b82f6", bg: "#eff6ff" },
          { label: "This Week", value: events.filter(e => { const d = new Date(e.startDate); const diff = (d.getTime() - today.getTime()) / 86400000; return diff >= 0 && diff < 7; }).length, color: "#10b981", bg: "#ecfdf5" },
          { label: "Next 30 Days", value: events.length, color: "#f59e0b", bg: "#fffbeb" },
          { label: "Categories Active", value: monthCounts.length, color: "#6366f1", bg: "#eef2ff" },
        ].map(s => (
          <div key={s.label} className="rounded-xl border p-3" style={{ background: s.bg }}>
            <p className="text-2xl font-bold" style={{ color: s.color }}>{s.value}</p>
            <p className="text-xs text-gray-500 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Today's Events */}
        <div className="bg-white rounded-xl border">
          <div className="flex items-center gap-2 px-4 py-3 border-b">
            <CalendarClock size={15} className="text-[#1e3a5f]" />
            <span className="text-sm font-bold text-[#1e3a5f]">Today's Events</span>
            <span className="ml-auto text-xs text-muted-foreground">{MONTHS[today.getMonth()]} {today.getDate()}</span>
          </div>
          <div className="divide-y max-h-64 overflow-y-auto">
            {loading ? (
              <div className="p-4 text-center text-sm text-muted-foreground">Loading…</div>
            ) : todayEvents.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">
                <CalendarClock size={28} className="mx-auto mb-2 opacity-30" />
                No events scheduled for today
              </div>
            ) : todayEvents.map(event => {
              const cat = getCategoryMeta(event.category);
              const st = getStatusMeta(event.status);
              return (
                <div key={event.id} className="px-4 py-3 cursor-pointer hover:bg-gray-50 flex items-start gap-3"
                  onClick={() => openEdit(event)}>
                  <div className="w-2 h-2 rounded-full mt-1.5 shrink-0" style={{ background: cat.color }} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-800 truncate">{event.title}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      {!event.allDay && event.startTime && (
                        <span className="text-xs text-gray-400 flex items-center gap-0.5">
                          <Clock size={10} />{event.startTime}{event.endTime ? ` – ${event.endTime}` : ""}
                        </span>
                      )}
                      {event.location && (
                        <span className="text-xs text-gray-400 flex items-center gap-0.5">
                          <MapPin size={10} />{event.location}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold shrink-0" style={{ background: cat.bg, color: cat.color }}>{cat.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Upcoming Events */}
        <div className="bg-white rounded-xl border">
          <div className="flex items-center gap-2 px-4 py-3 border-b">
            <TrendingUp size={15} className="text-[#1e3a5f]" />
            <span className="text-sm font-bold text-[#1e3a5f]">Upcoming Events</span>
            <span className="ml-auto text-xs text-muted-foreground">Next 30 days</span>
          </div>
          <div className="divide-y max-h-64 overflow-y-auto">
            {loading ? (
              <div className="p-4 text-center text-sm text-muted-foreground">Loading…</div>
            ) : upcomingEvents.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">
                <TrendingUp size={28} className="mx-auto mb-2 opacity-30" />
                No upcoming events in the next 30 days
              </div>
            ) : upcomingEvents.map(event => {
              const cat = getCategoryMeta(event.category);
              const start = new Date(event.startDate + "T00:00:00");
              const diff = Math.round((start.getTime() - today.getTime()) / 86400000);
              return (
                <div key={event.id} className="px-4 py-3 cursor-pointer hover:bg-gray-50 flex items-start gap-3"
                  onClick={() => openEdit(event)}>
                  <div className="shrink-0 w-10 text-center">
                    <div className="text-lg font-bold text-[#1e3a5f]">{start.getDate()}</div>
                    <div className="text-[10px] text-gray-400 uppercase">{MONTHS[start.getMonth()].slice(0, 3)}</div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-800 truncate">{event.title}</p>
                    <p className="text-xs text-gray-400 mt-0.5">in {diff} day{diff !== 1 ? "s" : ""}</p>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold shrink-0" style={{ background: cat.bg, color: cat.color }}>{cat.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Category breakdown */}
      {monthCounts.length > 0 && (
        <div className="bg-white rounded-xl border">
          <div className="px-4 py-3 border-b">
            <span className="text-sm font-bold text-[#1e3a5f]">Events by Category (Next 30 Days)</span>
          </div>
          <div className="p-4 flex flex-wrap gap-2">
            {monthCounts.map(c => (
              <div key={c.id} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold"
                style={{ background: c.bg, color: c.color }}>
                <span>{c.label}</span>
                <span className="bg-white/70 rounded-full px-1.5 py-0.5 text-[10px]">{c.count}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <EventDialog isOpen={showDialog} onClose={() => setShowDialog(false)}
        event={editEvent}
        onSaved={() => fetchEvents()}
        onDeleted={() => fetchEvents()} />
    </div>
  );
}
