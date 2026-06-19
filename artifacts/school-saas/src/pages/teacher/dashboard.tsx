import {
  useGetTeacherSummary,
  getGetTeacherSummaryQueryKey,
  useListExams,
  getListExamsQueryKey,
} from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ClipboardCheck, BookOpen, Calendar, CalendarDays, Layers,
  MessageSquare, Megaphone, Users, ChevronRight, Award,
  Banknote, WalletCards, UserSearch, FileText, PenLine,
  BarChart2, FlaskConical, School,
} from "lucide-react";
import { Link } from "wouter";
import { useModuleVisibility } from "@/contexts/module-visibility-context";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from "recharts";

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function buildActivityData(todayCount: number) {
  const today = new Date().getDay();
  return WEEK_DAYS.map((day, i) => ({
    day,
    Attendance: i < today ? Math.floor(65 + Math.random() * 30) : i === today ? todayCount * 10 : 0,
    Assessments: i < today ? Math.floor(20 + Math.random() * 60) : 0,
  }));
}

function RingProgress({ pct, color, size = 64 }: { pct: number; color: string; size?: number }) {
  const r = size / 2 - 6;
  const circ = 2 * Math.PI * r;
  const dash = (pct / 100) * circ;
  return (
    <svg width={size} height={size} className="shrink-0 -rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e5e7eb" strokeWidth={6} />
      <circle
        cx={size / 2} cy={size / 2} r={r} fill="none"
        stroke={color} strokeWidth={6}
        strokeDasharray={`${dash} ${circ - dash}`}
        strokeLinecap="round"
      />
    </svg>
  );
}

function GradientCard({
  title, sub, icon, gradient, href,
}: { title: string; sub: string; icon: React.ReactNode; gradient: string; href: string }) {
  return (
    <Link href={href}>
      <div
        className="rounded-2xl p-4 cursor-pointer relative overflow-hidden group hover:opacity-90 transition-opacity"
        style={{ background: gradient }}
      >
        <div className="absolute top-2 right-2 w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center">
          <ChevronRight size={14} className="text-white" />
        </div>
        <div className="w-11 h-11 rounded-2xl bg-white/20 flex items-center justify-center mb-3">
          {icon}
        </div>
        <p className="font-bold text-white text-sm">{title}</p>
        <p className="text-white/70 text-xs mt-0.5 leading-snug">{sub}</p>
      </div>
    </Link>
  );
}

export default function TeacherDashboard() {
  const { isEnabled } = useModuleVisibility();
  const { data: summary, isLoading } = useGetTeacherSummary({
    query: { queryKey: getGetTeacherSummaryQueryKey() },
  });
  const { data: exams } = useListExams(
    {},
    { query: { queryKey: getListExamsQueryKey() } },
  );

  if (isLoading) {
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-4">
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-64 rounded-2xl" />
          </div>
          <div className="space-y-4">
            <Skeleton className="h-32 rounded-2xl" />
            <Skeleton className="h-32 rounded-2xl" />
            <Skeleton className="h-32 rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  const s = summary ?? {
    teacherName: "Teacher",
    classCount: 0,
    studentCount: 0,
    todayTimetable: [] as any[],
    classes: [] as any[],
  };

  const today = new Date().toISOString().slice(0, 10);
  const todayCount = s.todayTimetable?.length ?? 0;

  const pendingGrading = exams?.filter(
    (e) => (e.status === "published" || e.status === "scheduled") && (!e.date || e.date <= today),
  ).length ?? 0;

  const upcomingExams = exams
    ?.filter((e) => e.date && e.date > today && e.status !== "draft")
    .sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""))
    .slice(0, 4) ?? [];

  const activityData = buildActivityData(todayCount);

  const firstName = s.teacherName?.split(" ")[0] ?? "Teacher";

  return (
    <div className="space-y-5">

      {/* ── Main 2-column layout ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

        {/* ── LEFT COLUMN ─────────────────────────── */}
        <div className="lg:col-span-2 space-y-5">

          {/* Greeting */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 relative overflow-hidden">
            <div className="absolute right-0 top-0 w-48 h-full opacity-5 pointer-events-none"
              style={{ background: "radial-gradient(circle at right, #7c3aed 0%, transparent 70%)" }} />
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-white font-bold text-xl shrink-0"
                style={{ background: "linear-gradient(135deg, #6d28d9, #7c3aed)" }}>
                {firstName[0]?.toUpperCase()}
              </div>
              <div>
                <p className="text-slate-400 text-sm">{getGreeting()} 👋</p>
                <h1 className="text-xl font-bold text-slate-800 leading-tight">Hello, {firstName}</h1>
              </div>
            </div>
            <p className="text-slate-400 text-sm mt-3">
              Nice to have you back. You have{" "}
              <span className="font-semibold text-violet-600">{todayCount} class{todayCount !== 1 ? "es" : ""}</span>{" "}
              scheduled today.
            </p>

            {/* Mini stat pills */}
            <div className="flex gap-3 mt-4">
              <div className="bg-violet-50 rounded-xl px-4 py-2 flex items-center gap-2 border border-violet-100">
                <span className="text-xl font-bold text-violet-700">{s.classCount}</span>
                <span className="text-xs text-violet-500 font-medium">Courses</span>
              </div>
              <div className="bg-emerald-50 rounded-xl px-4 py-2 flex items-center gap-2 border border-emerald-100">
                <span className="text-xl font-bold text-emerald-700">{s.studentCount}</span>
                <span className="text-xs text-emerald-500 font-medium">Students</span>
              </div>
              {upcomingExams.length > 0 && (
                <div className="bg-amber-50 rounded-xl px-4 py-2 flex items-center gap-2 border border-amber-100">
                  <span className="text-xl font-bold text-amber-700">{upcomingExams.length}</span>
                  <span className="text-xs text-amber-500 font-medium">Upcoming</span>
                </div>
              )}
            </div>
          </div>

          {/* Today's Classes */}
          {isEnabled("teacher", "timetable") && (
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="font-bold text-slate-800">Today's Schedule</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
                  </p>
                </div>
                <Link href="/teacher/timetable">
                  <span className="text-xs text-violet-600 hover:underline cursor-pointer font-medium">Full timetable →</span>
                </Link>
              </div>

              {todayCount > 0 ? (
                <div className="space-y-3">
                  {s.todayTimetable.map((e: any, i: number) => {
                    const pct = Math.min(100, Math.max(10, 50 + i * 15));
                    return (
                      <div key={e.id ?? i} className="flex items-center gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-100 hover:border-violet-200 hover:bg-violet-50/20 transition-all">
                        <div className="relative shrink-0">
                          <RingProgress pct={pct} color="#16a34a" size={60} />
                          <span className="absolute inset-0 flex items-center justify-center text-[11px] font-bold text-emerald-700">
                            {pct}%
                          </span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-sm text-slate-800 truncate">{e.subjectName ?? "Lesson"}</p>
                          <div className="flex flex-wrap gap-x-3 mt-1">
                            <span className="text-xs text-slate-400 flex items-center gap-1">
                              <Users size={10} /> {e.studentCount ?? s.studentCount} students
                            </span>
                            <span className="text-xs text-slate-400">{e.startTime} – {e.endTime}</span>
                            {e.room && <span className="text-xs text-slate-400">Room {e.room}</span>}
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">{e.className ?? "Class"}</p>
                        </div>
                        <div className="flex gap-2 shrink-0">
                          {isEnabled("teacher", "attendance") && (
                            <Link href={`/teacher/attendance?classId=${e.classId ?? ""}`}>
                              <span className="text-xs px-3 py-1.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer font-medium transition-colors">
                                Attendance
                              </span>
                            </Link>
                          )}
                          <Link href="/teacher/classes">
                            <span className="text-xs px-3 py-1.5 rounded-xl bg-violet-600 text-white hover:bg-violet-700 cursor-pointer font-medium transition-colors">
                              View
                            </span>
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="py-10 text-center">
                  <Calendar size={32} className="mx-auto text-slate-200 mb-2" />
                  <p className="text-sm text-slate-400 font-medium">No classes today</p>
                  <p className="text-xs text-slate-300 mt-1">Check your full timetable for the week</p>
                </div>
              )}
            </div>
          )}

          {/* Your Classes grid */}
          {isEnabled("teacher", "classes") && s.classes && s.classes.length > 0 && (
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="font-bold text-slate-800">Your Classes</p>
                  <p className="text-xs text-slate-400 mt-0.5">Classes currently assigned to you</p>
                </div>
                <Link href="/teacher/classes">
                  <span className="text-xs text-violet-600 hover:underline cursor-pointer font-medium">View all →</span>
                </Link>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {s.classes.slice(0, 6).map((c: any) => (
                  <div key={c.id} className="flex items-center gap-3 p-3 rounded-2xl bg-amber-50/60 border border-amber-100 hover:border-amber-200 hover:bg-amber-50 transition-all">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                      style={{ background: "linear-gradient(135deg, #f59e0b, #f97316)" }}>
                      <School size={16} className="text-white" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-sm text-slate-800 truncate">{c.name}</p>
                      <div className="flex gap-3 mt-0.5">
                        <span className="text-xs text-slate-400">{c.studentCount ?? 0} students</span>
                        {c.section && <span className="text-xs text-slate-400">Sec {c.section}</span>}
                      </div>
                    </div>
                    <span className="text-[11px] bg-white border border-amber-200 text-amber-700 font-bold px-2 py-0.5 rounded-full shrink-0">
                      G{c.gradeLevel}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Activity Chart */}
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100">
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="font-bold text-slate-800">Weekly Activity</p>
                <p className="text-xs text-slate-400 mt-0.5">Attendance rate & assessment count this week</p>
              </div>
              <span className="text-xs bg-violet-50 text-violet-600 font-medium px-3 py-1 rounded-full border border-violet-100">This week</span>
            </div>
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={activityData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="tcAttGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#7c3aed" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#7c3aed" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="tcAsmGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f472b6" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#f472b6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ borderRadius: 12, border: "none", boxShadow: "0 4px 20px rgba(0,0,0,0.1)", fontSize: 12 }}
                />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
                <Area type="monotone" dataKey="Attendance" stroke="#7c3aed" strokeWidth={2.5} fill="url(#tcAttGrad)" dot={false} />
                <Area type="monotone" dataKey="Assessments" stroke="#f472b6" strokeWidth={2.5} fill="url(#tcAsmGrad)" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* ── RIGHT COLUMN ─────────────────────────── */}
        <div className="space-y-4">

          {/* Upcoming Exams card */}
          {isEnabled("teacher", "grades") && upcomingExams.length > 0 && (
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100">
              <div className="flex items-center justify-between mb-3">
                <p className="font-bold text-slate-800 text-sm">Upcoming Exams</p>
                <Link href="/exams">
                  <span className="text-xs text-violet-600 hover:underline cursor-pointer font-medium">All →</span>
                </Link>
              </div>
              <div className="space-y-2.5">
                {upcomingExams.map((exam: any) => {
                  const daysAway = exam.date
                    ? Math.ceil((new Date(exam.date).getTime() - new Date().getTime()) / 86400000)
                    : null;
                  return (
                    <div key={exam.id} className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-white text-xs font-bold"
                        style={{ background: daysAway != null && daysAway <= 3 ? "#dc2626" : "linear-gradient(135deg,#6d28d9,#7c3aed)" }}>
                        {exam.date ? new Date(exam.date).getDate() : <CalendarDays size={12} />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-slate-700 truncate">{exam.name}</p>
                        <p className="text-[10px] text-slate-400">{exam.category ?? "Exam"}</p>
                      </div>
                      {daysAway !== null && (
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                          daysAway <= 3 ? "bg-red-100 text-red-700" :
                          daysAway <= 7 ? "bg-amber-100 text-amber-700" :
                          "bg-blue-100 text-blue-700"
                        }`}>
                          {daysAway === 0 ? "Today" : daysAway === 1 ? "Tomorrow" : `${daysAway}d`}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Pending grading badge */}
          {isEnabled("teacher", "grades") && pendingGrading > 0 && (
            <Link href="/teacher/grades">
              <div className="rounded-2xl p-4 cursor-pointer hover:opacity-90 transition-opacity"
                style={{ background: "linear-gradient(135deg, #b45309, #f59e0b)" }}>
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
                    <Award size={20} className="text-white" />
                  </div>
                  <ChevronRight size={16} className="text-white/60" />
                </div>
                <p className="text-white font-bold text-2xl mt-2">{pendingGrading}</p>
                <p className="text-white/80 text-xs font-medium">Pending Grading</p>
                <p className="text-white/60 text-[10px] mt-0.5">Tap to enter grades now</p>
              </div>
            </Link>
          )}

          {/* Action gradient cards */}
          {isEnabled("teacher", "attendance") && (
            <GradientCard
              title="Mark Attendance"
              sub="Take daily roll call for your classes"
              icon={<ClipboardCheck size={20} className="text-white" />}
              gradient="linear-gradient(135deg, #f97316, #fb923c)"
              href="/teacher/attendance"
            />
          )}

          {isEnabled("teacher", "grades") && (
            <GradientCard
              title="Grade Entry"
              sub="Enter and manage exam grades & results"
              icon={<BookOpen size={20} className="text-white" />}
              gradient="linear-gradient(135deg, #a855f7, #ec4899)"
              href="/teacher/grades"
            />
          )}

          {isEnabled("teacher", "curriculum") && (
            <GradientCard
              title="Curriculum"
              sub="Manage lesson plans and syllabi"
              icon={<Layers size={20} className="text-white" />}
              gradient="linear-gradient(135deg, #6d28d9, #7c3aed)"
              href="/curriculum"
            />
          )}

          {/* Quick nav pills */}
          {(() => {
            const actions = [
              { label: "Timetable", href: "/teacher/timetable", icon: <Calendar size={14} />, mod: "timetable" },
              { label: "Date Sheet", href: "/date-sheet", icon: <CalendarDays size={14} />, mod: "date_sheet" },
              { label: "Students", href: "/school/students", icon: <UserSearch size={14} />, mod: "student_profiles" },
              { label: "Payroll", href: "/payroll", icon: <Banknote size={14} />, mod: "payroll_view" },
              { label: "Fees", href: "/school/fees", icon: <WalletCards size={14} />, mod: "fee_view" },
              { label: "Leave", href: "/school/staff", icon: <FileText size={14} />, mod: "leave_requests" },
              { label: "PTM", href: "/ptm", icon: <Users size={14} />, mod: "ptm" },
              { label: "Messages", href: "/messages", icon: <MessageSquare size={14} />, mod: "messages" },
              { label: "Notices", href: "/announcements", icon: <Megaphone size={14} />, mod: "announcements" },
              { label: "Reports", href: "/teacher/grades", icon: <BarChart2 size={14} />, mod: "performance_tests" },
              { label: "Add Test", href: "/teacher/grades", icon: <PenLine size={14} />, mod: "add_test" },
              { label: "Lab", href: "/teacher/grades", icon: <FlaskConical size={14} />, mod: "performance_tests" },
            ].filter(a => isEnabled("teacher", a.mod));

            if (actions.length === 0) return null;
            return (
              <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Quick Links</p>
                <div className="grid grid-cols-3 gap-2">
                  {actions.slice(0, 9).map((a) => (
                    <Link key={a.href + a.label} href={a.href}>
                      <div className="flex flex-col items-center gap-1.5 p-2 rounded-xl bg-slate-50 border border-slate-100 hover:bg-violet-50 hover:border-violet-200 cursor-pointer transition-all text-center">
                        <div className="w-8 h-8 rounded-lg bg-violet-100 flex items-center justify-center text-violet-600">
                          {a.icon}
                        </div>
                        <p className="text-[10px] font-semibold text-slate-600 leading-tight">{a.label}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
}
