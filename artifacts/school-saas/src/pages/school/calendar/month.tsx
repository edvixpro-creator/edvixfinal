import { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight, Plus, Filter } from "lucide-react";
import { Button } from "@/components/ui/button";
import EventDialog, { CalendarEvent, CATEGORIES, getCategoryMeta } from "./event-dialog";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

function toDateStr(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function getCalendarCells(year: number, month: number) {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevMonthDays = new Date(year, month, 0).getDate();
  const cells: { date: Date; isCurrentMonth: boolean }[] = [];
  for (let i = firstDay - 1; i >= 0; i--)
    cells.push({ date: new Date(year, month - 1, prevMonthDays - i), isCurrentMonth: false });
  for (let d = 1; d <= daysInMonth; d++)
    cells.push({ date: new Date(year, month, d), isCurrentMonth: true });
  const rows = Math.ceil(cells.length / 7);
  for (let d = 1; cells.length < rows * 7; d++)
    cells.push({ date: new Date(year, month + 1, d), isCurrentMonth: false });
  return cells;
}

export default function MonthView() {
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [editEvent, setEditEvent] = useState<CalendarEvent | null>(null);
  const [initialDate, setInitialDate] = useState<string | undefined>(undefined);
  const [filterCat, setFilterCat] = useState<string>("all");
  const [showFilter, setShowFilter] = useState(false);

  const todayStr = toDateStr(today);

  function fetchEvents(y: number, m: number) {
    const start = `${y}-${String(m + 1).padStart(2, "0")}-01`;
    const lastDay = new Date(y, m + 1, 0).getDate();
    const end = `${y}-${String(m + 1).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
    setLoading(true);
    fetch(`/api/calendar/events?startDate=${start}&endDate=${end}`)
      .then(r => r.json()).then(setEvents).finally(() => setLoading(false));
  }

  useEffect(() => { fetchEvents(year, month); }, [year, month]);

  function prevMonth() { if (month === 0) { setYear(y => y - 1); setMonth(11); } else setMonth(m => m - 1); }
  function nextMonth() { if (month === 11) { setYear(y => y + 1); setMonth(0); } else setMonth(m => m + 1); }
  function goToday() { setYear(today.getFullYear()); setMonth(today.getMonth()); }

  function openNewEvent(date: Date) {
    setEditEvent(null);
    setInitialDate(toDateStr(date));
    setShowDialog(true);
  }
  function openEditEvent(e: CalendarEvent, ev: React.MouseEvent) {
    ev.stopPropagation();
    setEditEvent(e);
    setInitialDate(undefined);
    setShowDialog(true);
  }

  const cells = getCalendarCells(year, month);
  const filteredEvents = filterCat === "all" ? events : events.filter(e => e.category === filterCat);

  function getEventsForDay(dateStr: string) {
    return filteredEvents.filter(e => e.startDate <= dateStr && e.endDate >= dateStr);
  }

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center gap-3 px-4 py-3 border-b bg-white">
        <div className="flex items-center gap-1">
          <button onClick={prevMonth} className="p-1.5 rounded hover:bg-gray-100 text-gray-600"><ChevronLeft size={16} /></button>
          <h2 className="text-sm font-bold text-[#1e3a5f] w-40 text-center">{MONTHS[month]} {year}</h2>
          <button onClick={nextMonth} className="p-1.5 rounded hover:bg-gray-100 text-gray-600"><ChevronRight size={16} /></button>
        </div>
        <Button variant="outline" size="sm" className="h-7 text-xs" onClick={goToday}>Today</Button>

        {/* Category filter */}
        <div className="relative ml-1">
          <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={() => setShowFilter(f => !f)}>
            <Filter size={11} />
            {filterCat === "all" ? "All Categories" : CATEGORIES.find(c => c.id === filterCat)?.label ?? filterCat}
          </Button>
          {showFilter && (
            <div className="absolute top-full left-0 mt-1 bg-white border rounded-lg shadow-lg z-20 py-1 min-w-[180px]">
              <button className="w-full text-left px-3 py-1.5 text-xs hover:bg-gray-50 font-medium"
                onClick={() => { setFilterCat("all"); setShowFilter(false); }}>All Categories</button>
              {CATEGORIES.map(c => (
                <button key={c.id} className="w-full text-left px-3 py-1.5 text-xs hover:bg-gray-50 flex items-center gap-2"
                  onClick={() => { setFilterCat(c.id); setShowFilter(false); }}>
                  <span className="w-2 h-2 rounded-full" style={{ background: c.color }} />
                  {c.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="ml-auto flex items-center gap-2">
          {loading && <span className="text-xs text-muted-foreground">Loading…</span>}
          <Button size="sm" className="h-7 text-xs bg-[#1e3a5f] hover:bg-[#16304f] text-white gap-1"
            onClick={() => openNewEvent(new Date())}>
            <Plus size={13} />New Event
          </Button>
        </div>
      </div>

      {/* Category legend */}
      <div className="px-4 py-2 border-b bg-white flex flex-wrap gap-1.5">
        {CATEGORIES.filter(c => events.some(e => e.category === c.id)).map(c => (
          <span key={c.id} className="text-[10px] px-2 py-0.5 rounded-full font-semibold"
            style={{ background: c.bg, color: c.color }}>{c.label}</span>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="flex-1 overflow-auto bg-gray-50">
        <div className="min-w-[700px]">
          {/* Day headers */}
          <div className="grid grid-cols-7 border-b border-l bg-white">
            {DAYS.map(d => (
              <div key={d} className="text-center text-xs font-bold text-gray-400 py-2 border-r uppercase tracking-wide">{d}</div>
            ))}
          </div>

          {/* Cells */}
          <div className="grid grid-cols-7 border-l">
            {cells.map(({ date, isCurrentMonth }) => {
              const ds = toDateStr(date);
              const dayEvents = getEventsForDay(ds);
              const isToday = ds === todayStr;
              const isWeekend = date.getDay() === 0 || date.getDay() === 6;

              return (
                <div key={ds}
                  className={`min-h-[110px] border-b border-r p-1 cursor-pointer transition-colors ${
                    !isCurrentMonth ? "bg-gray-50/80" : isWeekend ? "bg-blue-50/20" : "bg-white"
                  } hover:bg-blue-50/40`}
                  onClick={() => openNewEvent(date)}>
                  <div className="flex items-center justify-end mb-1">
                    <span className={`w-6 h-6 flex items-center justify-center rounded-full text-xs font-semibold ${
                      isToday ? "bg-[#1e3a5f] text-white" : isCurrentMonth ? "text-gray-700" : "text-gray-300"
                    }`}>
                      {date.getDate()}
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    {dayEvents.slice(0, 3).map(event => {
                      const cat = getCategoryMeta(event.category);
                      const isStart = event.startDate === ds;
                      const isMultiDay = event.startDate !== event.endDate;
                      return (
                        <div key={event.id}
                          onClick={ev => openEditEvent(event, ev)}
                          className={`text-[10px] truncate px-1.5 py-0.5 font-semibold cursor-pointer transition-opacity hover:opacity-80 ${
                            isMultiDay && !isStart ? "opacity-90" : ""
                          }`}
                          style={{
                            background: cat.bg,
                            color: cat.color,
                            borderLeft: isStart ? `2px solid ${cat.color}` : "2px solid transparent",
                            borderRadius: isStart ? "0 3px 3px 0" : "2px",
                          }}>
                          {isStart || ds === event.startDate ? event.title : `↳ ${event.title}`}
                        </div>
                      );
                    })}
                    {dayEvents.length > 3 && (
                      <div className="text-[10px] text-blue-600 font-semibold px-1 cursor-pointer hover:text-blue-800"
                        onClick={ev => { ev.stopPropagation(); openEditEvent(dayEvents[3], ev); }}>
                        +{dayEvents.length - 3} more
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <EventDialog
        isOpen={showDialog}
        onClose={() => setShowDialog(false)}
        event={editEvent}
        initialDate={initialDate}
        onSaved={() => fetchEvents(year, month)}
        onDeleted={() => fetchEvents(year, month)}
      />
    </div>
  );
}
