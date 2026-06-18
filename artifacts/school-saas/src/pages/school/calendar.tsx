import { useState } from "react";
import { LayoutGrid, CalendarDays, CalendarRange, Calendar, List, Settings2, ChevronRight } from "lucide-react";
import DashboardPage from "./calendar/dashboard";
import MonthView from "./calendar/month";
import WeekView from "./calendar/week";
import DayView from "./calendar/day";
import AllEventsPage from "./calendar/all-events";
import CalendarSettings from "./calendar/settings";

const NAV = [
  {
    group: "OVERVIEW",
    items: [{ id: "dashboard", label: "Dashboard", Icon: LayoutGrid }],
  },
  {
    group: "VIEWS",
    items: [
      { id: "month", label: "Month View", Icon: CalendarDays },
      { id: "week", label: "Week View", Icon: CalendarRange },
      { id: "day", label: "Day View", Icon: Calendar },
    ],
  },
  {
    group: "MANAGEMENT",
    items: [{ id: "all-events", label: "All Events", Icon: List }],
  },
  {
    group: "CONFIGURE",
    items: [{ id: "settings", label: "Settings", Icon: Settings2 }],
  },
];

export default function CalendarPage() {
  const [section, setSection] = useState("dashboard");

  function renderContent() {
    if (section === "dashboard") return <DashboardPage />;
    if (section === "month") return <MonthView />;
    if (section === "week") return <WeekView />;
    if (section === "day") return <DayView />;
    if (section === "all-events") return <AllEventsPage />;
    if (section === "settings") return <CalendarSettings />;
    return null;
  }

  const activeLabel = NAV.flatMap(g => g.items).find(i => i.id === section)?.label ?? "";

  return (
    <div className="flex h-full min-h-0" style={{ minHeight: "calc(100vh - 80px)" }}>
      {/* Sidebar */}
      <aside className="w-52 bg-white border-r border-gray-200 flex-shrink-0 overflow-y-auto">
        <div className="px-4 py-4 border-b border-gray-100">
          <p className="text-xs font-bold text-[#1e3a5f] uppercase tracking-widest">Activity Calendar</p>
          <p className="text-[10px] text-muted-foreground mt-0.5">EdvixPro ERP</p>
        </div>
        <nav className="p-2 space-y-3">
          {NAV.map(({ group, items }) => (
            <div key={group}>
              <p className="px-3 py-1 text-[10px] font-bold text-gray-400 uppercase tracking-widest">{group}</p>
              {items.map(({ id, label, Icon }) => {
                const active = section === id;
                return (
                  <button key={id} onClick={() => setSection(id)}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left transition-colors"
                    style={{ background: active ? "#eff6ff" : "transparent", color: active ? "#1e3a5f" : "#374151", fontWeight: active ? 700 : 500, fontSize: 13 }}>
                    <Icon size={15} style={{ color: active ? "#1e3a5f" : "#9ca3af", flexShrink: 0 }} />
                    <span className="flex-1 truncate">{label}</span>
                    {active && <ChevronRight size={13} style={{ color: "#1e3a5f", flexShrink: 0 }} />}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto bg-gray-50 flex flex-col">
        <div className="px-5 py-3 border-b border-gray-200 bg-white flex items-center gap-2 shrink-0">
          <span className="text-xs text-muted-foreground">Activity Calendar</span>
          <ChevronRight size={12} className="text-muted-foreground" />
          <span className="text-xs font-semibold text-[#1e3a5f]">{activeLabel}</span>
        </div>
        <div className="flex-1 flex flex-col min-h-0">
          {renderContent()}
        </div>
      </main>
    </div>
  );
}
