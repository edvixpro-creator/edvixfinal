import { useState, useEffect, useMemo } from "react";
import { Plus, Search, X, Edit2, Trash2, Clock, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import EventDialog, { CalendarEvent, CATEGORIES, STATUSES, getCategoryMeta, getStatusMeta } from "./event-dialog";

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

function fmtDate(d: string) {
  const dt = new Date(d + "T00:00:00");
  return `${dt.getDate()} ${MONTHS[dt.getMonth()]} ${dt.getFullYear()}`;
}

export default function AllEventsPage() {
  const { toast } = useToast();
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [showDialog, setShowDialog] = useState(false);
  const [editEvent, setEditEvent] = useState<CalendarEvent | null>(null);

  function fetchEvents() {
    setLoading(true);
    fetch("/api/calendar/events").then(r => r.json()).then(setEvents).finally(() => setLoading(false));
  }
  useEffect(() => { fetchEvents(); }, []);

  const filtered = useMemo(() => events.filter(e => {
    if (filterCat !== "all" && e.category !== filterCat) return false;
    if (filterStatus !== "all" && e.status !== filterStatus) return false;
    if (search && !e.title.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  }), [events, filterCat, filterStatus, search]);

  function openNew() { setEditEvent(null); setShowDialog(true); }
  function openEdit(e: CalendarEvent) { setEditEvent(e); setShowDialog(true); }

  async function deleteEvent(e: CalendarEvent) {
    if (!confirm(`Delete "${e.title}"?`)) return;
    await fetch(`/api/calendar/events/${e.id}`, { method: "DELETE" });
    toast({ title: "Event deleted" });
    fetchEvents();
  }

  return (
    <div className="p-5 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-[#1e3a5f]">All Events</h1>
          <p className="text-xs text-muted-foreground mt-0.5">{filtered.length} event{filtered.length !== 1 ? "s" : ""} found</p>
        </div>
        <Button size="sm" className="bg-[#1e3a5f] hover:bg-[#16304f] text-white gap-1.5" onClick={openNew}>
          <Plus size={14} />New Event
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <Input className="pl-8 h-8 text-xs" placeholder="Search events…" value={search} onChange={e => setSearch(e.target.value)} />
          {search && <button onClick={() => setSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400"><X size={12} /></button>}
        </div>
        <select className="border rounded-md h-8 px-2 text-xs bg-white focus:outline-none" value={filterCat} onChange={e => setFilterCat(e.target.value)}>
          <option value="all">All Categories</option>
          {CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
        <select className="border rounded-md h-8 px-2 text-xs bg-white focus:outline-none" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
          <option value="all">All Statuses</option>
          {STATUSES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-gray-50">
              <th className="text-left px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wide">Event</th>
              <th className="text-left px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wide">Category</th>
              <th className="text-left px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wide">Date</th>
              <th className="text-left px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wide">Time</th>
              <th className="text-left px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wide">Status</th>
              <th className="text-right px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wide">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {loading ? (
              <tr><td colSpan={6} className="text-center py-8 text-sm text-muted-foreground">Loading…</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={6} className="text-center py-12">
                <div className="text-3xl mb-2">📅</div>
                <p className="text-sm text-gray-500">No events found</p>
              </td></tr>
            ) : filtered.map(event => {
              const cat = getCategoryMeta(event.category);
              const st = getStatusMeta(event.status);
              const multiDay = event.startDate !== event.endDate;
              return (
                <tr key={event.id} className="hover:bg-gray-50 cursor-pointer" onClick={() => openEdit(event)}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-1.5 h-8 rounded-full shrink-0" style={{ background: cat.color }} />
                      <div>
                        <div className="font-semibold text-gray-800 text-sm">{event.title}</div>
                        {event.location && (
                          <div className="text-xs text-gray-400 flex items-center gap-0.5 mt-0.5">
                            <MapPin size={9} />{event.location}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="text-xs px-2 py-1 rounded-full font-semibold" style={{ background: cat.bg, color: cat.color }}>{cat.label}</span>
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-600">
                    {fmtDate(event.startDate)}{multiDay ? ` – ${fmtDate(event.endDate)}` : ""}
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-500">
                    {event.allDay ? (
                      <span className="text-gray-400">All Day</span>
                    ) : event.startTime ? (
                      <span className="flex items-center gap-1"><Clock size={11} />{event.startTime}{event.endTime ? ` – ${event.endTime}` : ""}</span>
                    ) : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <span className="text-xs px-2 py-1 rounded-full font-semibold" style={{ background: st.color + "15", color: st.color }}>{st.label}</span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1" onClick={e => e.stopPropagation()}>
                      <button onClick={() => openEdit(event)} className="p-1.5 rounded hover:bg-gray-100 text-gray-500"><Edit2 size={13} /></button>
                      <button onClick={() => deleteEvent(event)} className="p-1.5 rounded hover:bg-red-50 text-red-400"><Trash2 size={13} /></button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <EventDialog isOpen={showDialog} onClose={() => setShowDialog(false)}
        event={editEvent}
        onSaved={() => fetchEvents()}
        onDeleted={() => fetchEvents()} />
    </div>
  );
}
