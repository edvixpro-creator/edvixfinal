import { useGetSchoolSummary, getGetSchoolSummaryQueryKey, useGetSchoolSubscription, getGetSchoolSubscriptionQueryKey } from "@workspace/api-client-react";
import { useModuleVisibility } from "@/contexts/module-visibility-context";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { motion } from "framer-motion";
import { useMemo, useState, useEffect } from "react";
import { useLocation } from "wouter";
import {
  Users, GraduationCap, School, Receipt, Megaphone,
  UserCheck, UserX,
  DollarSign, Calendar, Wallet, CreditCard, AlertTriangle,
  ChevronRight, ChevronLeft, BookOpen, Bus,
  BarChart3, Activity, Clock, MapPin,
  Banknote, XCircle, CalendarClock,
  ShieldOff,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from "recharts";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

// ── Greeting ───────────────────────────────────────────────────────────────────
function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

// ── Animated counter ──────────────────────────────────────────────────────────
function useCountUp(to: number, delay = 0, duration = 1.4) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    setVal(0);
    let raf: number;
    const t = setTimeout(() => {
      let start: number | null = null;
      const tick = (ts: number) => {
        if (!start) start = ts;
        const p = Math.min((ts - start) / (duration * 1000), 1);
        const eased = 1 - Math.pow(1 - p, 4);
        setVal(Math.round(eased * to));
        if (p < 1) raf = requestAnimationFrame(tick);
        else setVal(to);
      };
      raf = requestAnimationFrame(tick);
    }, delay * 1000);
    return () => { clearTimeout(t); cancelAnimationFrame(raf); };
  }, [to, delay, duration]);
  return val;
}

function AnimatedNumber({ value, delay = 0 }: { value: number; delay?: number }) {
  const displayed = useCountUp(value, delay);
  return <span className="tabular-nums">{displayed.toLocaleString()}</span>;
}

// ── Stat card ─────────────────────────────────────────────────────────────────
function StickerCard({
  title, value, subtitle, icon: Icon, iconBg, delay = 0,
}: {
  title: string;
  value: number | string;
  subtitle?: string;
  icon: React.ElementType;
  iconBg: string;
  delay?: number;
}) {
  const isPKR = typeof value === "string" && value.startsWith("PKR ");
  const pkrNum = isPKR ? Number((value as string).slice(4).replace(/,/g, "")) : 0;
  const pkrDisplayed = useCountUp(pkrNum, delay);

  return (
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.45, delay, type: "spring", stiffness: 110, damping: 16 }}
      whileHover={{ y: -4, transition: { duration: 0.16 } }}
      className="h-full cursor-default"
    >
      <div className="bg-white rounded-2xl h-full p-5 shadow-sm border border-slate-100 hover:border-violet-200 hover:shadow-md transition-all">
        <div className="flex items-start justify-between mb-3">
          <div className="w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0"
            style={{ background: iconBg }}>
            <Icon size={20} />
          </div>
        </div>
        <div className="text-2xl font-black text-slate-800 leading-none tabular-nums">
          {typeof value === "number" ? (
            <AnimatedNumber value={value} delay={delay} />
          ) : isPKR ? (
            <>
              <span className="text-[11px] font-semibold mr-0.5 align-super text-slate-400">PKR</span>
              <span>{pkrDisplayed.toLocaleString()}</span>
            </>
          ) : value}
        </div>
        <p className="text-xs font-semibold text-slate-500 mt-1">{title}</p>
        {subtitle && <p className="text-[10px] text-slate-400 mt-0.5 truncate">{subtitle}</p>}
      </div>
    </motion.div>
  );
}

// ── Section card wrapper ───────────────────────────────────────────────────────
function SectionCard({ title, icon: Icon, children, delay = 0, className = "", action }: {
  title: string; icon: React.ElementType; children: React.ReactNode; delay?: number; className?: string;
  action?: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 36 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay, type: "spring" }}
      className={className}
    >
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-violet-50 flex items-center justify-center">
              <Icon size={15} className="text-violet-600" />
            </div>
            <h3 className="font-bold text-sm text-slate-800">{title}</h3>
          </div>
          {action && <div>{action}</div>}
        </div>
        <div className="p-5">{children}</div>
      </div>
    </motion.div>
  );
}

// ── Section header row ────────────────────────────────────────────────────────
function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 px-0.5">
      {children}
    </p>
  );
}

// ── Mini progress bar ─────────────────────────────────────────────────────────
function MiniBar({ value, max, color, label }: { value: number; max: number; color: string; label: string }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="w-16 text-slate-400 text-xs shrink-0">{label}</span>
      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.9, delay: 0.4, ease: "easeOut" }}
          className={`h-full rounded-full ${color}`}
        />
      </div>
      <span className="w-8 text-right font-semibold text-xs text-slate-600">{value}</span>
    </div>
  );
}

// ── Activity Calendar Widget (kept intact, colours updated) ───────────────────
const CAL_CATS: Record<string, { color: string; bg: string; label: string }> = {
  academic:    { color: "#7c3aed", bg: "#f5f3ff",  label: "Academic" },
  examination: { color: "#f43f5e", bg: "#fff1f2",  label: "Exam" },
  holiday:     { color: "#10b981", bg: "#ecfdf5",  label: "Holiday" },
  meeting:     { color: "#f59e0b", bg: "#fffbeb",  label: "Meeting" },
  sports:      { color: "#f97316", bg: "#fff7ed",  label: "Sports" },
  workshop:    { color: "#a855f7", bg: "#faf5ff",  label: "Workshop" },
  ptm:         { color: "#14b8a6", bg: "#f0fdfa",  label: "PTM" },
  assembly:    { color: "#6366f1", bg: "#eef2ff",  label: "Assembly" },
  general:     { color: "#6b7280", bg: "#f9fafb",  label: "General" },
};
function getCatColor(cat: string) { return (CAL_CATS[cat] ?? CAL_CATS.general).color; }
function getCatBg(cat: string)    { return (CAL_CATS[cat] ?? CAL_CATS.general).bg; }
function getCatLabel(cat: string) { return (CAL_CATS[cat] ?? CAL_CATS.general).label; }

function toCalDateStr(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

interface CalEvt {
  id: string; title: string; category: string;
  startDate: string; endDate: string; startTime: string | null;
  allDay: boolean; location: string | null; color: string | null;
}

const MONTH_NAMES_CAL = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const DAY_LABELS_CAL  = ["Su","Mo","Tu","We","Th","Fr","Sa"];

function ActivityCalendarWidget({ onNavigate }: { onNavigate: () => void }) {
  const today    = new Date();
  const todayStr = toCalDateStr(today);

  const [viewDate, setViewDate]         = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [events, setEvents]             = useState<CalEvt[]>([]);
  const [loading, setLoading]           = useState(true);
  const [selectedDate, setSelectedDate] = useState<string | null>(todayStr);

  useEffect(() => {
    const start = toCalDateStr(new Date(viewDate.getFullYear(), viewDate.getMonth(), 1));
    const end   = toCalDateStr(new Date(viewDate.getFullYear(), viewDate.getMonth() + 2, 0));
    setLoading(true);
    fetch(`${BASE}/api/calendar/events?startDate=${start}&endDate=${end}`, { credentials: "include" })
      .then(r => r.ok ? r.json() : [])
      .then(setEvents).catch(() => setEvents([])).finally(() => setLoading(false));
  }, [viewDate]);

  const year  = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const firstDay    = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  function getEventsForDate(dateStr: string) {
    return events.filter(e => e.startDate <= dateStr && e.endDate >= dateStr);
  }

  const selectedDateEvents = selectedDate ? getEventsForDate(selectedDate) : [];
  const upcomingEvents = events
    .filter(e => e.startDate >= todayStr)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .slice(0, 8);

  function formatEventDate(e: CalEvt) {
    const tomorrowStr = toCalDateStr(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1));
    if (e.startDate === todayStr)    return e.startTime ? `Today · ${e.startTime}` : "Today";
    if (e.startDate === tomorrowStr) return e.startTime ? `Tomorrow · ${e.startTime}` : "Tomorrow";
    const d = new Date(e.startDate + "T12:00:00");
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" }) + (e.startTime ? ` · ${e.startTime}` : "");
  }

  const todayHasEvents = getEventsForDate(todayStr).length > 0;

  return (
    <motion.div initial={{ opacity: 0, y: 36 }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.85, type: "spring" }}>
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden h-full">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-violet-50 flex items-center justify-center">
              <CalendarClock size={15} className="text-violet-600" />
            </div>
            <h3 className="font-bold text-sm text-slate-800">Activity Calendar</h3>
            {todayHasEvents && (
              <span className="text-[10px] font-bold bg-violet-100 text-violet-700 px-1.5 py-0.5 rounded-full">
                {getEventsForDate(todayStr).length} today
              </span>
            )}
          </div>
          <button onClick={onNavigate}
            className="text-xs text-violet-600 hover:underline flex items-center gap-0.5 font-medium">
            Full Calendar <ChevronRight size={12} />
          </button>
        </div>

        <div className="flex flex-col sm:flex-row divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
          {/* Mini calendar */}
          <div className="p-4 sm:w-56 flex-shrink-0">
            <div className="flex items-center justify-between mb-3">
              <button onClick={() => setViewDate(d => new Date(d.getFullYear(), d.getMonth() - 1, 1))}
                className="p-1 rounded-lg hover:bg-slate-100 transition-colors">
                <ChevronLeft size={13} className="text-slate-400" />
              </button>
              <span className="text-[11px] font-bold text-slate-700">
                {MONTH_NAMES_CAL[month].slice(0, 3)} {year}
              </span>
              <button onClick={() => setViewDate(d => new Date(d.getFullYear(), d.getMonth() + 1, 1))}
                className="p-1 rounded-lg hover:bg-slate-100 transition-colors">
                <ChevronRight size={13} className="text-slate-400" />
              </button>
            </div>
            <div className="grid grid-cols-7 mb-0.5">
              {DAY_LABELS_CAL.map(d => (
                <div key={d} className="text-center text-[9px] font-bold text-slate-300 py-0.5">{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-px">
              {cells.map((day, idx) => {
                if (!day) return <div key={idx} className="h-7" />;
                const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
                const dayEvents = getEventsForDate(dateStr);
                const isToday    = dateStr === todayStr;
                const isSelected = dateStr === selectedDate;
                return (
                  <button key={idx} onClick={() => setSelectedDate(dateStr === selectedDate ? null : dateStr)}
                    className={`relative flex flex-col items-center rounded-lg transition-all h-7 ${
                      isSelected ? "bg-violet-600 text-white" :
                      isToday    ? "bg-violet-50 text-violet-700 ring-1 ring-violet-300 font-bold" :
                                   "hover:bg-slate-50 text-slate-600"
                    }`}>
                    <span className="text-[10px] font-medium mt-0.5 leading-none">{day}</span>
                    {dayEvents.length > 0 && (
                      <div className="flex gap-px mt-px">
                        {dayEvents.slice(0, 3).map((e, i) => (
                          <div key={i} className="w-[3px] h-[3px] rounded-full"
                            style={{ background: isSelected ? "rgba(255,255,255,0.75)" : (e.color || getCatColor(e.category)) }} />
                        ))}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-2 gap-x-2 gap-y-1">
              {Object.entries(CAL_CATS).slice(0, 6).map(([id, meta]) => (
                <div key={id} className="flex items-center gap-1">
                  <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: meta.color }} />
                  <span className="text-[9px] text-slate-400 truncate">{meta.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Events list */}
          <div className="flex-1 p-4 overflow-y-auto" style={{ maxHeight: 320 }}>
            {selectedDate && selectedDateEvents.length > 0 ? (
              <>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                  {selectedDate === todayStr ? "Today's Events" :
                   new Date(selectedDate + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}
                </p>
                <div className="space-y-2">
                  {selectedDateEvents.map(e => (
                    <div key={e.id}
                      className="flex items-start gap-2.5 p-2.5 rounded-xl border border-slate-100 hover:shadow-sm transition-all"
                      style={{ borderLeftColor: e.color || getCatColor(e.category), borderLeftWidth: 3 }}>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-slate-800 truncate">{e.title}</p>
                        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                          {e.startTime && <span className="text-[10px] text-slate-400 flex items-center gap-1"><Clock size={9} />{e.startTime}</span>}
                          {e.location  && <span className="text-[10px] text-slate-400 flex items-center gap-1"><MapPin size={9} />{e.location}</span>}
                        </div>
                      </div>
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full flex-shrink-0"
                        style={{ background: getCatBg(e.category), color: getCatColor(e.category) }}>
                        {getCatLabel(e.category)}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            ) : loading ? (
              <div className="space-y-2">
                {[...Array(3)].map((_, i) => <div key={i} className="h-12 rounded-xl bg-slate-100 animate-pulse" />)}
              </div>
            ) : upcomingEvents.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full py-8 text-center">
                <CalendarClock size={28} className="text-slate-200 mb-2" />
                <p className="text-sm text-slate-400 font-medium">No upcoming events</p>
                <button onClick={onNavigate} className="mt-2 text-xs text-violet-500 hover:underline font-medium">Open Calendar →</button>
              </div>
            ) : (
              <>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Upcoming Events</p>
                <div className="space-y-1.5">
                  {upcomingEvents.map((e) => {
                    const isToday2 = e.startDate === todayStr;
                    return (
                      <div key={e.id}
                        onClick={() => setSelectedDate(e.startDate)}
                        className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer hover:shadow-sm transition-all ${isToday2 ? "bg-violet-50/60 border-violet-100" : "border-slate-100"}`}
                        style={{ borderLeftColor: e.color || getCatColor(e.category), borderLeftWidth: 3 }}>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-slate-800 truncate">{e.title}</p>
                          <span className="text-[10px] text-slate-400">{formatEventDate(e)}</span>
                        </div>
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full flex-shrink-0"
                          style={{ background: getCatBg(e.category), color: getCatColor(e.category) }}>
                          {getCatLabel(e.category)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
export default function SchoolAdminDashboard() {
  const { isEnabled } = useModuleVisibility();
  const { data: summary, isLoading } = useGetSchoolSummary({ query: { queryKey: getGetSchoolSummaryQueryKey() } });
  const { data: sub } = useGetSchoolSubscription({ query: { queryKey: getGetSchoolSubscriptionQueryKey(), retry: false } });
  const [, setLocation] = useLocation();

  const subStatus = sub?.school?.subscriptionStatus;
  const isSuspended = subStatus === "past_due" || subStatus === "suspended";
  const [warningDismissed, setWarningDismissed] = useState(false);

  const [syllabusData, setSyllabusData] = useState<any>(null);
  useEffect(() => {
    fetch(`${BASE}/api/curriculum/analytics`, { credentials: "include" })
      .then(r => r.ok ? r.json() : null)
      .then(d => setSyllabusData(d))
      .catch(() => {});
  }, []);

  const [upcomingPtms, setUpcomingPtms] = useState<any[]>([]);
  useEffect(() => {
    fetch(`${BASE}/api/ptm/sessions?status=upcoming`, { credentials: "include" })
      .then(r => r.ok ? r.json() : { sessions: [] })
      .then(d => setUpcomingPtms((d.sessions ?? []).slice(0, 5)))
      .catch(() => {});
  }, []);

  const [topPerformers, setTopPerformers] = useState<{ cycle: any; performers: any[] } | null>(null);
  useEffect(() => {
    fetch(`${BASE}/api/staff-assessment/top-performers`, { credentials: "include" })
      .then(r => r.ok ? r.json() : null)
      .then(d => d && setTopPerformers(d))
      .catch(() => {});
  }, []);

  const defaultersChartData = useMemo(() =>
    summary?.defaultersByMonth?.map((d) => ({ month: d.month, defaulters: d.defaulters, outstanding: d.outstanding })) ?? [],
    [summary?.defaultersByMonth]
  );

  const feePieData = useMemo(() => {
    if (!summary) return [];
    return [
      { name: "Received", value: summary.feesReceived ?? 0, color: "#10b981" },
      { name: "Outstanding", value: summary.feesOutstanding ?? 0, color: "#ef4444" },
      { name: "Bad Debts", value: summary.badDebts ?? 0, color: "#f59e0b" },
    ].filter(d => d.value > 0);
  }, [summary]);

  const payrollPieData = useMemo(() => {
    if (!summary) return [];
    return [
      { name: "Paid", value: summary.salaryPaid ?? 0, color: "#10b981" },
      { name: "Payable", value: summary.salaryPayable ?? 0, color: "#ef4444" },
    ];
  }, [summary]);

  const studentAttendData = useMemo(() => {
    if (!summary) return [];
    return [
      { name: "Present",  value: summary.studentPresent  ?? 0, color: "#10b981" },
      { name: "Absent",   value: summary.studentAbsent   ?? 0, color: "#ef4444" },
      { name: "Late",     value: summary.studentLate     ?? 0, color: "#f59e0b" },
      { name: "Half Day", value: summary.studentHalfday  ?? 0, color: "#f97316" },
      { name: "Leave",    value: summary.studentLeave    ?? 0, color: "#38bdf8" },
      { name: "Holiday",  value: summary.studentHoliday  ?? 0, color: "#a855f7" },
    ].filter(d => d.value > 0);
  }, [summary]);

  const staffAttendData = useMemo(() => {
    if (!summary) return [];
    return [
      { name: "Present",  value: summary.staffPresent  ?? 0, color: "#10b981" },
      { name: "Absent",   value: summary.staffAbsent   ?? 0, color: "#ef4444" },
      { name: "Late",     value: summary.staffLate     ?? 0, color: "#f59e0b" },
      { name: "Half Day", value: summary.staffHalfday  ?? 0, color: "#f97316" },
      { name: "Leave",    value: summary.staffLeave    ?? 0, color: "#38bdf8" },
      { name: "Holiday",  value: summary.staffHoliday  ?? 0, color: "#a855f7" },
    ].filter(d => d.value > 0);
  }, [summary]);

  if (isLoading || !summary) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-28 rounded-2xl" />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[...Array(8)].map((_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-56 rounded-2xl" />)}
        </div>
      </div>
    );
  }

  return (
    <>
    <div className="space-y-6">

      {/* ── Greeting Hero ─────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
      >
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 relative overflow-hidden">
          <div className="absolute right-0 top-0 w-64 h-full opacity-5 pointer-events-none"
            style={{ background: "radial-gradient(circle at right, #7c3aed 0%, transparent 70%)" }} />
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shrink-0"
                style={{ background: "linear-gradient(135deg, #6d28d9, #7c3aed)" }}>
                <School size={22} />
              </div>
              <div>
                <p className="text-slate-400 text-sm">{getGreeting()} 👋</p>
                <h1 className="text-xl font-bold text-slate-800">School Dashboard</h1>
              </div>
            </div>
            {/* Key stats pills */}
            <div className="flex flex-wrap gap-2.5">
              {isEnabled("admin","stat_active_students") && (
                <div className="bg-violet-50 rounded-xl px-4 py-2 flex items-center gap-2 border border-violet-100">
                  <span className="text-lg font-black text-violet-700"><AnimatedNumber value={summary.activeStudents ?? 0} /></span>
                  <span className="text-xs text-violet-500 font-medium">Students</span>
                </div>
              )}
              {isEnabled("admin","stat_active_staff") && (
                <div className="bg-emerald-50 rounded-xl px-4 py-2 flex items-center gap-2 border border-emerald-100">
                  <span className="text-lg font-black text-emerald-700"><AnimatedNumber value={summary.activeStaff ?? 0} /></span>
                  <span className="text-xs text-emerald-500 font-medium">Staff</span>
                </div>
              )}
              {isEnabled("admin","stat_today_fee") && (
                <div className="bg-amber-50 rounded-xl px-4 py-2 flex items-center gap-2 border border-amber-100">
                  <span className="text-lg font-black text-amber-700">
                    {(summary.todayFeeCollection ?? 0).toLocaleString()}
                  </span>
                  <span className="text-xs text-amber-500 font-medium">Today's Fees</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </motion.div>

      {/* ── Section 1: Students & Staff ──────────────────── */}
      {(() => {
        const cards = [
          isEnabled("admin","stat_active_students") && { title: "Active Students", value: summary.activeStudents ?? 0, subtitle: `Total ${summary.totalStudents ?? 0}`, icon: School, iconBg: "#7c3aed", delay: 0 },
          isEnabled("admin","stat_active_staff")    && { title: "Active Staff",    value: summary.activeStaff ?? 0,   subtitle: "Teaching & non-teaching",  icon: GraduationCap, iconBg: "#0e7490", delay: 0.05 },
          isEnabled("admin","stat_families")        && { title: "Families",        value: summary.families ?? 0,      subtitle: "Registered guardians",     icon: Users, iconBg: "#059669", delay: 0.1 },
          isEnabled("admin","stat_transporters")    && { title: "Transporters",    value: 0,                          subtitle: "Transport management",     icon: Bus, iconBg: "#b45309", delay: 0.15 },
        ].filter(Boolean) as any[];
        return cards.length > 0 ? (
          <div>
            <SectionLabel>Students & Staff</SectionLabel>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {cards.map(c => <StickerCard key={c.title} {...c} />)}
            </div>
          </div>
        ) : null;
      })()}

      {/* ── Section 2: Daily Statistics ──────────────────── */}
      {(() => {
        const cards = [
          isEnabled("admin","stat_today_fee")       && { title: "Today Fee Collection", value: `PKR ${(summary.todayFeeCollection ?? 0).toLocaleString()}`, subtitle: "Collected today",  icon: DollarSign, iconBg: "#059669", delay: 0.2 },
          isEnabled("admin","stat_today_expenses")  && { title: "Today Expenses",       value: `PKR ${(summary.todayExpenses ?? 0).toLocaleString()}`,      subtitle: "Spent today",      icon: Wallet, iconBg: "#ef4444", delay: 0.25 },
          isEnabled("admin","stat_new_admissions")  && { title: "New Admissions",       value: summary.newAdmissionsToday ?? 0,   subtitle: "Enrolled today", icon: UserCheck, iconBg: "#0e7490", delay: 0.3 },
          isEnabled("admin","stat_withdrawals")     && { title: "Withdrawals",          value: summary.withdrawalsToday ?? 0,     subtitle: "Left today",     icon: UserX, iconBg: "#b45309", delay: 0.35 },
        ].filter(Boolean) as any[];
        return cards.length > 0 ? (
          <div>
            <SectionLabel>Today's Activity</SectionLabel>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {cards.map(c => <StickerCard key={c.title} {...c} />)}
            </div>
          </div>
        ) : null;
      })()}

      {/* ── Section 3: Fee Statistics ────────────────────── */}
      {(() => {
        const receivedPct = Math.round(((summary.feesReceived ?? 0) / Math.max(summary.totalFeesAmount ?? 0, 1)) * 100);
        const cards = [
          isEnabled("admin","fee_total_amount")     && { title: "Total Fees",  value: `PKR ${(summary.totalFeesAmount ?? 0).toLocaleString()}`,    subtitle: "All time total", icon: CreditCard, iconBg: "#7c3aed", delay: 0.4 },
          isEnabled("admin","fee_bad_debts")        && { title: "Bad Debts",   value: `PKR ${(summary.badDebts ?? 0).toLocaleString()}`,            subtitle: "Unrecoverable", icon: AlertTriangle, iconBg: "#ef4444", delay: 0.45 },
          isEnabled("admin","fee_received")         && { title: "Received",    value: `PKR ${(summary.feesReceived ?? 0).toLocaleString()}`,        subtitle: `${receivedPct}% of total`, icon: Banknote, iconBg: "#059669", delay: 0.5 },
          isEnabled("admin","fee_defaulters_count") && { title: "Defaulters",  value: summary.defaultersCount ?? 0, subtitle: "Unpaid invoices",     icon: XCircle, iconBg: "#f59e0b", delay: 0.55 },
        ].filter(Boolean) as any[];
        return cards.length > 0 ? (
          <div>
            <SectionLabel>Fee Overview</SectionLabel>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {cards.map(c => <StickerCard key={c.title} {...c} />)}
            </div>
          </div>
        ) : null;
      })()}

      {/* ── Charts Row ───────────────────────────────────── */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">

        {isEnabled("admin", "fee_defaulters_chart") && (
          <SectionCard title="Defaulters Month-wise" icon={BarChart3} delay={0.3} className="lg:col-span-2">
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={defaultersChartData} margin={{ top: 4, right: 4, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: "none", boxShadow: "0 4px 20px rgba(0,0,0,0.1)", fontSize: 12 }}
                    cursor={{ fill: "rgba(124,58,237,0.05)" }}
                    formatter={(value: number, name: string) => [name === "outstanding" ? `PKR ${(value ?? 0).toLocaleString()}` : value, name === "outstanding" ? "Outstanding" : "Defaulters"]}
                  />
                  <Bar dataKey="defaulters" fill="#7c3aed" radius={[6,6,0,0]} barSize={24} name="Defaulters" />
                  <Bar dataKey="outstanding" fill="#ef4444" radius={[6,6,0,0]} barSize={24} name="Outstanding" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </SectionCard>
        )}

        {isEnabled("admin", "fee_breakdown_chart") && (
          <SectionCard title="Fee Breakdown" icon={Receipt} delay={0.4}>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={feePieData} cx="50%" cy="45%" innerRadius={45} outerRadius={68}
                    paddingAngle={4} dataKey="value" stroke="none">
                    {feePieData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: 12, border: "none", boxShadow: "0 4px 20px rgba(0,0,0,0.1)", fontSize: 12 }}
                    formatter={(value: number) => [`PKR ${(value ?? 0).toLocaleString()}`, ""]} />
                  <Legend verticalAlign="bottom" height={36} iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </SectionCard>
        )}

        {isEnabled("admin", "payroll_overview") && (
          <SectionCard title="Payroll Overview" icon={Banknote} delay={0.5}
            action={<button onClick={() => setLocation("/payroll")} className="text-xs text-violet-600 hover:underline font-medium flex items-center gap-0.5">View <ChevronRight size={11} /></button>}>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-violet-50 rounded-xl p-3 text-center border border-violet-100">
                  <div className="text-xl font-black text-violet-700">{summary.salarySlips ?? 0}</div>
                  <div className="text-[10px] text-slate-400 font-medium mt-0.5">Salary Slips</div>
                </div>
                <div className="bg-emerald-50 rounded-xl p-3 text-center border border-emerald-100">
                  <div className="text-xl font-black text-emerald-700">{summary.paidSlips ?? 0}</div>
                  <div className="text-[10px] text-slate-400 font-medium mt-0.5">Paid</div>
                </div>
              </div>
              <div className="space-y-2">
                <MiniBar value={summary.totalSalary ?? 0} max={Math.max(summary.totalSalary ?? 0, 1)} color="bg-violet-500" label="Total" />
                <MiniBar value={summary.salaryPaid ?? 0} max={Math.max(summary.totalSalary ?? 0, 1)} color="bg-emerald-500" label="Paid" />
                <MiniBar value={summary.salaryPayable ?? 0} max={Math.max(summary.totalSalary ?? 0, 1)} color="bg-rose-500" label="Payable" />
              </div>
              <div className="h-32">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={payrollPieData} cx="50%" cy="50%" innerRadius={30} outerRadius={48} paddingAngle={4} dataKey="value" stroke="none">
                      {payrollPieData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                    </Pie>
                    <Tooltip formatter={(value: number) => [`PKR ${(value ?? 0).toLocaleString()}`, ""]} contentStyle={{ borderRadius: 12, border: "none", fontSize: 11 }} />
                    <Legend verticalAlign="bottom" height={28} iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </SectionCard>
        )}

        {isEnabled("admin", "attendance_student") && (
          <SectionCard title="Student Attendance" icon={UserCheck} delay={0.6}>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-3xl font-black text-violet-700">{summary.studentAttendanceRate ?? 0}%</div>
                  <div className="text-[10px] text-slate-400 font-medium mt-0.5">Today's Rate</div>
                </div>
                <div className="text-right">
                  <div className="text-lg font-bold text-slate-700">
                    {(summary.studentPresent ?? 0) + (summary.studentAbsent ?? 0) + (summary.studentLate ?? 0) + (summary.studentHalfday ?? 0) + (summary.studentLeave ?? 0) + (summary.studentHoliday ?? 0)}
                  </div>
                  <div className="text-[10px] text-slate-400">Marked</div>
                </div>
              </div>
              {(() => {
                const total = Math.max((summary.studentPresent ?? 0) + (summary.studentAbsent ?? 0) + (summary.studentLate ?? 0) + (summary.studentHalfday ?? 0) + (summary.studentLeave ?? 0) + (summary.studentHoliday ?? 0), 1);
                return (
                  <div className="space-y-1.5">
                    <MiniBar value={summary.studentPresent ?? 0} max={total} color="bg-emerald-500" label="Present" />
                    <MiniBar value={summary.studentAbsent  ?? 0} max={total} color="bg-rose-500"    label="Absent" />
                    <MiniBar value={summary.studentLate    ?? 0} max={total} color="bg-amber-400"   label="Late" />
                    <MiniBar value={summary.studentHalfday ?? 0} max={total} color="bg-orange-400"  label="Half Day" />
                    <MiniBar value={summary.studentLeave   ?? 0} max={total} color="bg-sky-400"     label="Leave" />
                  </div>
                );
              })()}
              {studentAttendData.length > 0 ? (
                <div className="h-32">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={studentAttendData} cx="50%" cy="50%" innerRadius={26} outerRadius={44} paddingAngle={3} dataKey="value" stroke="none">
                        {studentAttendData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                      </Pie>
                      <Tooltip formatter={(value: number, name: string) => [value, name]} contentStyle={{ borderRadius: 12, border: "none", fontSize: 11 }} />
                      <Legend verticalAlign="bottom" height={32} iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="py-6 flex items-center justify-center text-xs text-slate-400">No attendance marked today</div>
              )}
            </div>
          </SectionCard>
        )}

        {isEnabled("admin", "attendance_staff") && (
          <SectionCard title="Staff Attendance" icon={Activity} delay={0.7}>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-3xl font-black text-violet-700">{summary.staffAttendanceRate ?? 0}%</div>
                  <div className="text-[10px] text-slate-400 font-medium mt-0.5">Today's Rate</div>
                </div>
                <div className="text-right">
                  <div className="text-lg font-bold text-slate-700">
                    {(summary.staffPresent ?? 0) + (summary.staffAbsent ?? 0) + (summary.staffLate ?? 0) + (summary.staffHalfday ?? 0) + (summary.staffLeave ?? 0) + (summary.staffHoliday ?? 0)}
                  </div>
                  <div className="text-[10px] text-slate-400">Marked</div>
                </div>
              </div>
              {(() => {
                const total = Math.max((summary.staffPresent ?? 0) + (summary.staffAbsent ?? 0) + (summary.staffLate ?? 0) + (summary.staffHalfday ?? 0) + (summary.staffLeave ?? 0) + (summary.staffHoliday ?? 0), 1);
                return (
                  <div className="space-y-1.5">
                    <MiniBar value={summary.staffPresent  ?? 0} max={total} color="bg-emerald-500" label="Present" />
                    <MiniBar value={summary.staffAbsent   ?? 0} max={total} color="bg-rose-500"    label="Absent" />
                    <MiniBar value={summary.staffLate     ?? 0} max={total} color="bg-amber-400"   label="Late" />
                    <MiniBar value={summary.staffHalfday  ?? 0} max={total} color="bg-orange-400"  label="Half Day" />
                    <MiniBar value={summary.staffLeave    ?? 0} max={total} color="bg-sky-400"     label="Leave" />
                  </div>
                );
              })()}
              {staffAttendData.length > 0 ? (
                <div className="h-32">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={staffAttendData} cx="50%" cy="50%" innerRadius={26} outerRadius={44} paddingAngle={3} dataKey="value" stroke="none">
                        {staffAttendData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                      </Pie>
                      <Tooltip formatter={(value: number, name: string) => [value, name]} contentStyle={{ borderRadius: 12, border: "none", fontSize: 11 }} />
                      <Legend verticalAlign="bottom" height={32} iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="py-6 flex items-center justify-center text-xs text-slate-400">No attendance marked today</div>
              )}
            </div>
          </SectionCard>
        )}
      </div>

      {/* ── Syllabus + PTMs ──────────────────────────────── */}
      {(isEnabled("admin", "syllabus_completion") || isEnabled("admin", "upcoming_ptms")) && (
        <div className="grid gap-4 md:grid-cols-2">

          {isEnabled("admin", "syllabus_completion") && (
            <motion.div initial={{ opacity: 0, y: 36 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, delay: 0.75, type: "spring" }}>
              <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden h-full">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-violet-50 flex items-center justify-center">
                      <BookOpen size={15} className="text-violet-600" />
                    </div>
                    <h3 className="font-bold text-sm text-slate-800">Syllabus Completion</h3>
                  </div>
                  <button onClick={() => setLocation("/curriculum")} className="text-xs text-violet-600 hover:underline flex items-center gap-1 font-medium">View All <ChevronRight size={12} /></button>
                </div>
                <div className="p-5">
                  {!syllabusData ? (
                    <div className="flex flex-col items-center py-8 gap-2">
                      <Skeleton className="w-24 h-24 rounded-full" />
                      <Skeleton className="h-3 w-28 mt-2" />
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="flex items-center gap-5">
                        <div className="relative shrink-0 w-24 h-24">
                          <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                            <circle cx="50" cy="50" r="38" fill="none" stroke="#f1f5f9" strokeWidth="10" />
                            <motion.circle
                              cx="50" cy="50" r="38" fill="none"
                              stroke={syllabusData.overallCompletion >= 75 ? "#10b981" : syllabusData.overallCompletion >= 40 ? "#f59e0b" : "#7c3aed"}
                              strokeWidth="10" strokeLinecap="round"
                              strokeDasharray={`${2 * Math.PI * 38}`}
                              initial={{ strokeDashoffset: 2 * Math.PI * 38 }}
                              animate={{ strokeDashoffset: 2 * Math.PI * 38 * (1 - syllabusData.overallCompletion / 100) }}
                              transition={{ duration: 1.2, ease: "easeOut", delay: 0.3 }}
                            />
                          </svg>
                          <div className="absolute inset-0 flex flex-col items-center justify-center">
                            <span className="text-2xl font-black text-slate-800">{syllabusData.overallCompletion}%</span>
                            <span className="text-[10px] text-slate-400">Overall</span>
                          </div>
                        </div>
                        <div className="flex-1 grid grid-cols-2 gap-2 text-center">
                          <div className="bg-violet-50 rounded-xl p-2 border border-violet-100">
                            <div className="text-lg font-black text-violet-700">{syllabusData.totalMaps}</div>
                            <div className="text-[10px] text-slate-400">Maps</div>
                          </div>
                          <div className="bg-blue-50 rounded-xl p-2 border border-blue-100">
                            <div className="text-lg font-black text-blue-700">{syllabusData.totalChapters}</div>
                            <div className="text-[10px] text-slate-400">Chapters</div>
                          </div>
                          <div className="bg-emerald-50 rounded-xl p-2 border border-emerald-100">
                            <div className="text-lg font-black text-emerald-700">{syllabusData.completedTopics}</div>
                            <div className="text-[10px] text-slate-400">Done</div>
                          </div>
                          <div className="bg-slate-50 rounded-xl p-2 border border-slate-100">
                            <div className="text-lg font-black text-slate-600">{syllabusData.totalTopics}</div>
                            <div className="text-[10px] text-slate-400">Total</div>
                          </div>
                        </div>
                      </div>
                      {syllabusData.subjectCompletion?.length > 0 ? (
                        <div className="space-y-2">
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">By Subject</p>
                          {syllabusData.subjectCompletion.slice(0, 5).map((s: any) => (
                            <div key={s.subjectId} className="space-y-0.5">
                              <div className="flex justify-between text-xs">
                                <span className="text-slate-600 font-medium truncate max-w-[70%]">{s.subjectName}</span>
                                <span className="text-slate-400">{s.completedTopics}/{s.totalTopics}</span>
                              </div>
                              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                <motion.div
                                  initial={{ width: 0 }}
                                  animate={{ width: `${s.percentage}%` }}
                                  transition={{ duration: 0.9, ease: "easeOut", delay: 0.5 }}
                                  className={`h-full rounded-full ${s.percentage >= 75 ? "bg-emerald-500" : s.percentage >= 40 ? "bg-amber-400" : "bg-violet-500"}`}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-center text-slate-400 py-2">No subject data yet</p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {isEnabled("admin", "upcoming_ptms") && (
            <motion.div initial={{ opacity: 0, y: 36 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, delay: 0.85, type: "spring" }}>
              <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden h-full">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-indigo-50 flex items-center justify-center">
                      <CalendarClock size={15} className="text-indigo-600" />
                    </div>
                    <h3 className="font-bold text-sm text-slate-800">Upcoming PTMs</h3>
                  </div>
                  <button onClick={() => setLocation("/ptm")} className="text-xs text-violet-600 hover:underline flex items-center gap-1 font-medium">View All <ChevronRight size={12} /></button>
                </div>
                <div className="p-5">
                  {upcomingPtms.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-10 text-center gap-2">
                      <div className="w-12 h-12 rounded-2xl bg-indigo-50 flex items-center justify-center">
                        <CalendarClock size={20} className="text-indigo-300" />
                      </div>
                      <p className="text-sm text-slate-400">No upcoming PTM sessions</p>
                      <button onClick={() => setLocation("/ptm")} className="text-xs text-violet-500 hover:underline font-medium">Schedule a session →</button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {upcomingPtms.map((s: any, i: number) => {
                        const dateObj = s.scheduledDate ? new Date(s.scheduledDate) : null;
                        const isToday = dateObj ? dateObj.toDateString() === new Date().toDateString() : false;
                        const dayLabel = isToday ? "Today" :
                          dateObj ? dateObj.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }) : "—";
                        const typeColor: Record<string, string> = { annual: "bg-violet-100 text-violet-700", mid_term: "bg-blue-100 text-blue-700", class_specific: "bg-sky-100 text-sky-700", emergency: "bg-rose-100 text-rose-700" };
                        return (
                          <div key={s.id} className="flex items-start gap-3 p-3 rounded-2xl border border-slate-100 hover:border-violet-200 hover:bg-violet-50/20 transition-all">
                            <div className={`shrink-0 w-10 h-10 rounded-xl flex flex-col items-center justify-center text-center ${isToday ? "bg-violet-600 text-white" : "bg-violet-50 text-violet-600"}`}>
                              {dateObj ? (
                                <>
                                  <span className="text-[9px] font-bold leading-none uppercase">{dateObj.toLocaleDateString(undefined, { month: "short" })}</span>
                                  <span className="text-sm font-black leading-tight">{dateObj.getDate()}</span>
                                </>
                              ) : <CalendarClock size={14} />}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold text-slate-700 truncate">{s.title}</p>
                              <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${isToday ? "bg-rose-100 text-rose-600 font-bold" : "bg-slate-100 text-slate-500"}`}>{dayLabel}</span>
                                {s.startTime && <span className="text-[10px] text-slate-400">{s.startTime.slice(0, 5)}</span>}
                                <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${typeColor[s.ptmType] ?? "bg-slate-100 text-slate-500"}`}>{(s.ptmType ?? "").replace(/_/g, " ")}</span>
                              </div>
                              {s.venue && <p className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-1"><MapPin size={9} />{s.venue}</p>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </div>
      )}

      {/* ── Staff of the Month (kept as-is — golden gradient) ── */}
      {isEnabled("admin", "staff_assessment") && (
        <motion.div initial={{ opacity: 0, y: 36 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.88, type: "spring" }}>
          <div className="relative rounded-2xl overflow-hidden"
            style={{ background: "linear-gradient(135deg, #78350f 0%, #92400e 35%, #b45309 65%, #d97706 100%)", boxShadow: "0 8px 32px rgba(180,83,9,0.35)" }}>
            <div className="absolute inset-0 pointer-events-none overflow-hidden">
              <div className="absolute -top-10 -right-10 w-56 h-56 rounded-full opacity-20" style={{ background: "radial-gradient(circle, #fde68a 0%, transparent 70%)" }} />
              <div className="absolute -bottom-8 -left-8 w-40 h-40 rounded-full opacity-15" style={{ background: "radial-gradient(circle, #fbbf24 0%, transparent 70%)" }} />
              {[{ top: "12%", left: "8%", size: 4 }, { top: "70%", left: "15%", size: 3 }, { top: "25%", left: "92%", size: 5 }, { top: "55%", left: "85%", size: 3 }].map((dot, i) => (
                <motion.div key={i} className="absolute rounded-full bg-amber-200/60"
                  style={{ top: dot.top, left: dot.left, width: dot.size, height: dot.size }}
                  animate={{ opacity: [0.3, 1, 0.3], scale: [0.8, 1.3, 0.8] }}
                  transition={{ duration: 2.5 + i * 0.4, repeat: Infinity, ease: "easeInOut", delay: i * 0.5 }} />
              ))}
            </div>
            <div className="relative z-10 px-6 pt-5 pb-6">
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-3">
                  <motion.div className="w-10 h-10 rounded-xl flex items-center justify-center text-xl"
                    style={{ background: "rgba(255,255,255,0.15)", backdropFilter: "blur(8px)" }}
                    animate={{ rotate: [0, 8, -8, 0] }} transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}>
                    👑
                  </motion.div>
                  <div>
                    <p className="text-amber-200 text-[10px] font-bold uppercase tracking-[0.18em] leading-none mb-0.5">Excellence Award</p>
                    <h3 className="text-white font-black text-lg leading-none">Staff of the Month</h3>
                  </div>
                </div>
                {topPerformers?.cycle && (
                  <div className="text-right">
                    <p className="text-amber-300 text-[10px] font-medium uppercase tracking-wider">Cycle</p>
                    <p className="text-amber-100 text-xs font-bold truncate max-w-[140px]">{topPerformers.cycle.name}</p>
                  </div>
                )}
              </div>
              {!topPerformers ? (
                <div className="flex items-center justify-center py-6 gap-3">
                  <div className="w-5 h-5 border-2 border-amber-200/60 border-t-amber-100 rounded-full animate-spin" />
                  <span className="text-amber-200 text-sm">Loading…</span>
                </div>
              ) : topPerformers.performers.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 gap-3 text-center">
                  <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-3xl" style={{ background: "rgba(255,255,255,0.1)" }}>🎯</div>
                  <div>
                    <p className="text-amber-100 font-semibold text-sm">No A+ performers yet</p>
                    <p className="text-amber-300/80 text-xs mt-0.5">Complete an assessment cycle to recognize your top staff</p>
                  </div>
                  <button onClick={() => setLocation("/school/staff-assessment")}
                    className="mt-1 px-4 py-1.5 rounded-full text-xs font-semibold text-amber-900 hover:scale-105 transition-transform"
                    style={{ background: "rgba(253,230,138,0.9)" }}>
                    Go to Assessments →
                  </button>
                </div>
              ) : (
                <div className="flex gap-4 overflow-x-auto pb-1">
                  {topPerformers.performers.map((p: any, i: number) => {
                    const name = `${p.staff.firstName} ${p.staff.lastName}`;
                    const initials = `${p.staff.firstName?.[0] ?? ""}${p.staff.lastName?.[0] ?? ""}`.toUpperCase();
                    const pct = p.overallPercent != null ? Math.round(p.overallPercent) : null;
                    return (
                      <motion.div key={p.assessmentId}
                        initial={{ opacity: 0, scale: 0.85, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }}
                        transition={{ delay: 0.15 + i * 0.12, type: "spring", stiffness: 120, damping: 14 }}
                        whileHover={{ y: -6, transition: { duration: 0.18 } }}
                        className="flex-shrink-0 flex flex-col items-center gap-2.5" style={{ minWidth: 116 }}>
                        <div className="w-full rounded-2xl flex flex-col items-center py-4 px-3 gap-2 relative overflow-hidden"
                          style={{ background: "rgba(255,255,255,0.13)", backdropFilter: "blur(12px)", border: "1px solid rgba(255,255,255,0.22)" }}>
                          {i === 0 && (
                            <motion.div className="absolute -top-1 -right-1 w-8 h-8 flex items-center justify-center text-base"
                              animate={{ scale: [1, 1.2, 1], rotate: [0, 10, -10, 0] }}
                              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}>⭐</motion.div>
                          )}
                          <div className="relative">
                            {p.staff.photoUrl ? (
                              <img src={p.staff.photoUrl} alt={name} className="w-16 h-16 rounded-full object-cover"
                                style={{ border: "3px solid rgba(253,230,138,0.7)", boxShadow: "0 0 16px rgba(251,191,36,0.5)" }} />
                            ) : (
                              <div className="w-16 h-16 rounded-full flex items-center justify-center text-xl font-black text-amber-900"
                                style={{ background: "linear-gradient(135deg, #fde68a 0%, #fbbf24 100%)", border: "3px solid rgba(253,230,138,0.7)", boxShadow: "0 0 16px rgba(251,191,36,0.5)" }}>
                                {initials}
                              </div>
                            )}
                            <motion.div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-black text-amber-900"
                              style={{ background: "linear-gradient(135deg, #fef08a 0%, #fbbf24 100%)", border: "2px solid rgba(255,255,255,0.8)" }}
                              animate={{ scale: [1, 1.15, 1] }} transition={{ duration: 2, repeat: Infinity, ease: "easeInOut", delay: i * 0.3 }}>
                              A+
                            </motion.div>
                          </div>
                          <div className="text-center w-full">
                            <p className="text-white font-bold text-xs leading-tight truncate">{name}</p>
                            {p.staff.designation && <p className="text-amber-200/90 text-[10px] truncate mt-0.5">{p.staff.designation}</p>}
                            {pct !== null && (
                              <div className="mt-2">
                                <div className="text-amber-100 text-[11px] font-semibold mb-1">{pct}%</div>
                                <div className="h-1.5 w-full rounded-full" style={{ background: "rgba(255,255,255,0.2)" }}>
                                  <motion.div className="h-full rounded-full"
                                    style={{ background: "linear-gradient(90deg, #fef08a 0%, #fbbf24 100%)" }}
                                    initial={{ width: 0 }} animate={{ width: `${pct}%` }}
                                    transition={{ duration: 1, delay: 0.4 + i * 0.15, ease: "easeOut" }} />
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </motion.div>
      )}

      {/* ── Calendar + Announcements ──────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ActivityCalendarWidget onNavigate={() => setLocation("/calendar")} />

        {isEnabled("admin", "recent_announcements") && (
          <SectionCard title="Recent Announcements" icon={Megaphone} delay={0.8}
            action={
              summary.recentAnnouncements?.length ? (
                <button onClick={() => setLocation("/announcements")} className="text-xs text-violet-600 hover:underline font-medium flex items-center gap-0.5">
                  View All <ChevronRight size={11} />
                </button>
              ) : undefined
            }>
            <div className="space-y-1">
              {summary.recentAnnouncements?.map((ann, i) => (
                <div key={ann.id}
                  onClick={() => setLocation("/announcements")}
                  className="flex items-start gap-3 py-2.5 px-3 rounded-2xl hover:bg-amber-50 hover:border-amber-100 border border-transparent transition-all cursor-pointer">
                  <div className="w-8 h-8 rounded-xl bg-amber-100 flex items-center justify-center shrink-0 mt-0.5">
                    <Megaphone size={13} className="text-amber-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-700 truncate">{ann.title}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {ann.authorName ?? "Admin"} · {new Date(ann.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <ChevronRight size={13} className="text-amber-400 shrink-0 mt-1.5" />
                </div>
              ))}
              {(!summary.recentAnnouncements || summary.recentAnnouncements.length === 0) && (
                <div className="py-8 text-center">
                  <Megaphone size={28} className="mx-auto text-slate-200 mb-2" />
                  <p className="text-sm text-slate-400">No recent announcements</p>
                </div>
              )}
            </div>
          </SectionCard>
        )}
      </div>

    </div>

    {/* ── Suspended account popup ── */}
    <Dialog open={isSuspended && !warningDismissed} onOpenChange={() => {}}>
      <DialogContent className="max-w-md p-0 overflow-hidden" onPointerDownOutside={e => e.preventDefault()} onEscapeKeyDown={e => e.preventDefault()}>
        <div className="bg-gradient-to-r from-red-600 to-red-500 px-6 py-5 text-white">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-white/20"><ShieldOff size={22} className="text-white" /></div>
            <div>
              <h2 className="font-bold text-lg leading-tight">Account Suspended</h2>
              <p className="text-red-200 text-xs mt-0.5">Your subscription payment is overdue</p>
            </div>
          </div>
        </div>
        <div className="px-6 py-5 space-y-4">
          <p className="text-sm text-slate-700 leading-relaxed">
            Your school account has been suspended. Platform features are <strong>read-only</strong> until payment is confirmed.
          </p>
          {sub?.invoices?.filter((i: any) => i.status === "unpaid").length ? (
            <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3">
              <p className="text-xs font-semibold text-red-700 mb-1 uppercase tracking-wider">Outstanding Invoice</p>
              <p className="text-sm text-red-800 font-medium">
                PKR {(sub.invoices.find((i: any) => i.status === "unpaid")?.amount ?? 0).toLocaleString()}
              </p>
            </div>
          ) : null}
          <div className="flex flex-col gap-2">
            <Button className="w-full bg-red-600 hover:bg-red-700 text-white gap-2"
              onClick={() => { setWarningDismissed(true); setLocation("/school/subscription"); }}>
              <Receipt size={14} /> View Invoice & Pay
            </Button>
            <Button variant="ghost" className="w-full text-slate-500 text-sm"
              onClick={() => setWarningDismissed(true)}>
              Dismiss — I'll handle it later
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
    </>
  );
}
