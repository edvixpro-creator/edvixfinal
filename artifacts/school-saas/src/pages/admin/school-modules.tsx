import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useListSchools, getListSchoolsQueryKey } from "@workspace/api-client-react";
import {
  LayoutDashboard, Users, GraduationCap, UserCheck, Search,
  CheckCircle2, XCircle, Layers, ChevronDown, RefreshCw,
  ToggleLeft, ToggleRight, Building2, Shield, Info,
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

type Visibility = Record<string, Record<string, boolean>>;

const ROLE_META: Record<string, { label: string; icon: React.ElementType; color: string; bg: string; border: string }> = {
  admin:   { label: "School Admin",  icon: Shield,       color: "text-blue-700",   bg: "bg-blue-50",   border: "border-blue-200" },
  teacher: { label: "Teacher",       icon: UserCheck,    color: "text-violet-700", bg: "bg-violet-50", border: "border-violet-200" },
  student: { label: "Student",       icon: GraduationCap,color: "text-emerald-700",bg: "bg-emerald-50",border: "border-emerald-200" },
  parent:  { label: "Parent",        icon: Users,        color: "text-amber-700",  bg: "bg-amber-50",  border: "border-amber-200" },
};

// Keys that belong to admin dashboard widgets (vs sidebar nav)
const ADMIN_WIDGET_KEYS = new Set([
  // Student & Staff Stats
  "stat_active_students","stat_active_staff","stat_families","stat_transporters",
  // Daily Stats
  "stat_today_fee","stat_today_expenses","stat_new_admissions","stat_withdrawals",
  // Fee Statistics
  "fee_total_amount","fee_bad_debts","fee_received","fee_defaulters_count",
  // Fee Charts
  "fee_defaulters_chart","fee_breakdown_chart",
  // Other panels
  "payroll_overview","attendance_student","attendance_staff",
  "syllabus_completion","upcoming_ptms","quick_actions","staff_assessment","recent_announcements",
]);

const MODULE_LABELS: Record<string, string> = {
  // ── Admin dashboard — Student & Staff Stats ─────────────────────────────────
  stat_active_students: "Active Students",
  stat_active_staff:    "Active Staff",
  stat_families:        "Families",
  stat_transporters:    "Transporters",
  // ── Admin dashboard — Daily Stats ──────────────────────────────────────────
  stat_today_fee:       "Today Fee Collection",
  stat_today_expenses:  "Today Expenses",
  stat_new_admissions:  "New Admissions",
  stat_withdrawals:     "Withdrawals",
  // ── Admin dashboard — Fee Statistics ───────────────────────────────────────
  fee_total_amount:     "Fee — Total Amount",
  fee_bad_debts:        "Fee — Bad Debts",
  fee_received:         "Fee — Received",
  fee_defaulters_count: "Fee — Defaulters Count",
  // ── Admin dashboard — Fee Charts ───────────────────────────────────────────
  fee_defaulters_chart: "Fee — Defaulters Chart",
  fee_breakdown_chart:  "Fee — Breakdown Chart",
  // ── Admin dashboard — Other panels ─────────────────────────────────────────
  payroll_overview:     "Payroll Overview",
  attendance_student:   "Student Attendance",
  attendance_staff:     "Staff Attendance",
  syllabus_completion:  "Syllabus Completion",
  upcoming_ptms:        "Upcoming PTMs",
  quick_actions:        "Quick Actions",
  staff_assessment:     "Staff of the Month",
  recent_announcements: "Recent Announcements",
  // ── Admin sidebar sections ──────────────────────────────────────────────────
  front_desk:       "Front Desk",
  students:         "Students",
  hr_staff:         "HR / Staff",
  classes:          "Classes",
  attendance:       "Attendance",
  fee:              "Fee",
  examination:      "Examination",
  curriculum:       "Curriculum",
  performance_tests:"Performance Tests",
  timetable:        "Timetable",
  date_sheet:       "Date Sheet",
  payroll:          "Payroll",
  accounting:       "Accounting",
  activity_calendar:"Activity Calendar",
  ptm:              "PTM",
  circulars:        "Circulars AI",
  user_management:  "User Management",
  campus_setting:   "Campus Setting",
  module_manager:   "Module Manager",
  messages:         "Messages",
  announcements:    "Announcements",
  subscription:     "Subscription",
  // ── Teacher modules ─────────────────────────────────────────────────────────
  grades:           "Grades",
  performance_tests_t:"Performance Tests",
  exam_results:     "Exam Results",
  payroll_view:     "Payroll View",
  fee_view:         "Fee View",
  student_profiles: "Student Profiles",
  leave_requests:   "Leave Requests",
  add_test:         "Add Test",
  // ── Student modules ─────────────────────────────────────────────────────────
  fees:             "Fees",
  performance:      "Performance",
  certificates:     "Certificates",
  // ── Parent modules ──────────────────────────────────────────────────────────
  children:         "Children",
  fee_payments:     "Fee Payments",
  attendance_view:  "Attendance View",
  performance_view: "Performance View",
};

export default function SchoolModulesPage() {
  const { toast } = useToast();
  const { data: schools = [], isLoading: schoolsLoading } = useListSchools({ query: { queryKey: getListSchoolsQueryKey() } });

  const [selectedSchoolId, setSelectedSchoolId] = useState<string>("");
  const [visibility, setVisibility] = useState<Visibility | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const selectedSchool = schools.find((s: any) => s.id === selectedSchoolId);

  const fetchModules = useCallback(async (schoolId: string) => {
    setLoading(true);
    setVisibility(null);
    try {
      const res = await fetch(`${BASE}/api/admin/schools/${schoolId}/modules`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load modules");
      const data = await res.json();
      setVisibility(data.visibility);
    } catch {
      toast({ title: "Error", description: "Could not load module settings.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (selectedSchoolId) fetchModules(selectedSchoolId);
  }, [selectedSchoolId, fetchModules]);

  useEffect(() => {
    if (!selectedSchoolId && schools.length > 0) {
      setSelectedSchoolId((schools[0] as any).id);
    }
  }, [schools, selectedSchoolId]);

  const handleToggle = async (role: string, moduleKey: string, enabled: boolean) => {
    const key = `${role}:${moduleKey}`;
    setSaving(key);
    setVisibility(prev => prev ? { ...prev, [role]: { ...prev[role], [moduleKey]: enabled } } : prev);
    try {
      const res = await fetch(`${BASE}/api/admin/schools/${selectedSchoolId}/modules`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role, moduleKey, enabled }),
      });
      if (!res.ok) throw new Error();
      toast({ title: enabled ? "Module enabled" : "Module disabled", description: `${MODULE_LABELS[moduleKey] ?? moduleKey} for ${ROLE_META[role]?.label ?? role}` });
    } catch {
      setVisibility(prev => prev ? { ...prev, [role]: { ...prev[role], [moduleKey]: !enabled } } : prev);
      toast({ title: "Save failed", description: "Could not update module setting.", variant: "destructive" });
    } finally {
      setSaving(null);
    }
  };

  const totalModules = visibility
    ? Object.values(visibility).reduce((a, r) => a + Object.keys(r).length, 0)
    : 0;
  const activeModules = visibility
    ? Object.values(visibility).reduce((a, r) => a + Object.values(r).filter(Boolean).length, 0)
    : 0;

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2.5 mb-1">
              <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center shadow-sm">
                <Layers size={18} className="text-white" />
              </div>
              <h1 className="text-2xl font-black text-[#1e3a5f]">Module Management</h1>
            </div>
            <p className="text-sm text-muted-foreground ml-11">Enable or disable feature modules per role for each school</p>
          </div>
          {visibility && (
            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-xs text-muted-foreground">Active modules</p>
                <p className="text-2xl font-black text-[#1e3a5f]">{activeModules}<span className="text-sm font-normal text-muted-foreground">/{totalModules}</span></p>
              </div>
              <button
                onClick={() => fetchModules(selectedSchoolId)}
                className="p-2 rounded-xl border hover:bg-gray-50 transition-colors"
                title="Refresh"
              >
                <RefreshCw size={15} className="text-gray-400" />
              </button>
            </div>
          )}
        </div>
      </motion.div>

      {/* School selector */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.08 }}>
        <div className="bg-white rounded-2xl border shadow-sm p-4 flex flex-col sm:flex-row gap-3 items-start sm:items-center">
          <div className="flex items-center gap-2 shrink-0">
            <Building2 size={16} className="text-indigo-500" />
            <span className="text-sm font-semibold text-gray-700">Select School</span>
          </div>
          <div className="flex-1 w-full sm:w-auto">
            {schoolsLoading ? (
              <Skeleton className="h-9 w-full" />
            ) : (
              <Select value={selectedSchoolId} onValueChange={setSelectedSchoolId}>
                <SelectTrigger className="h-9 bg-gray-50 border-gray-200">
                  <SelectValue placeholder="Choose a school…" />
                </SelectTrigger>
                <SelectContent>
                  {schools.map((s: any) => (
                    <SelectItem key={s.id} value={s.id}>
                      <span className="font-medium">{s.name}</span>
                      <span className="ml-2 text-xs text-muted-foreground">{s.subscriptionStatus}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
          {selectedSchool && (
            <div className="flex items-center gap-1.5 shrink-0">
              <div className={`w-2 h-2 rounded-full ${(selectedSchool as any).subscriptionStatus === "active" ? "bg-emerald-500" : (selectedSchool as any).subscriptionStatus === "trial" ? "bg-amber-500" : "bg-red-400"}`} />
              <span className="text-xs text-muted-foreground capitalize">{(selectedSchool as any).subscriptionStatus}</span>
            </div>
          )}
        </div>
      </motion.div>

      {/* Search bar */}
      {visibility && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15 }}>
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <Input
              placeholder="Search modules…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-8 h-9 bg-white"
            />
          </div>
        </motion.div>
      )}

      {/* Module cards by role */}
      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {[0, 1, 2, 3].map(i => (
            <div key={i} className="bg-white rounded-2xl border shadow-sm p-5 space-y-3">
              <Skeleton className="h-6 w-32" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-5/6" />
            </div>
          ))}
        </div>
      ) : visibility ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {Object.entries(visibility).flatMap(([role, modules], ri) => {
            const allEntries = Object.entries(modules).filter(([key]) =>
              !search || key.toLowerCase().includes(search.toLowerCase()) || (MODULE_LABELS[key] ?? key).toLowerCase().includes(search.toLowerCase())
            );

            // ── Shared row renderer ──────────────────────────────────────────
            const renderRow = ([moduleKey, enabled]: [string, boolean], mi: number, cardRole: string) => {
              const isSaving = saving === `${cardRole}:${moduleKey}`;
              return (
                <motion.div
                  key={moduleKey}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.05 + mi * 0.028 }}
                  className={`flex items-center justify-between px-5 py-3 transition-colors ${enabled ? "hover:bg-emerald-50/40" : "hover:bg-gray-50"}`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`w-2 h-2 rounded-full shrink-0 ${enabled ? "bg-emerald-500" : "bg-gray-300"}`} />
                    <span className={`text-sm font-medium truncate ${enabled ? "text-gray-800" : "text-gray-400"}`}>
                      {MODULE_LABELS[moduleKey] ?? moduleKey.replace(/_/g, " ")}
                    </span>
                    <span className="text-[10px] text-gray-300 font-mono shrink-0">{moduleKey}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 ml-3">
                    {isSaving && (
                      <motion.div animate={{ rotate: 360 }} transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }}>
                        <RefreshCw size={12} className="text-indigo-400" />
                      </motion.div>
                    )}
                    <Switch checked={enabled} onCheckedChange={v => handleToggle(cardRole, moduleKey, v)} disabled={isSaving} className="data-[state=checked]:bg-emerald-500" />
                  </div>
                </motion.div>
              );
            };

            // ── Admin: emit TWO separate cards ───────────────────────────────
            if (role === "admin") {
              const widgetEntries = allEntries.filter(([k]) => ADMIN_WIDGET_KEYS.has(k));
              const sidebarEntries = allEntries.filter(([k]) => !ADMIN_WIDGET_KEYS.has(k));
              const cards = [];

              if (widgetEntries.length > 0) {
                const active = widgetEntries.filter(([, v]) => v).length;
                cards.push(
                  <motion.div key="admin-widgets" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: ri * 0.07 }}>
                    <div className="bg-white rounded-2xl border border-indigo-200 shadow-sm overflow-hidden">
                      <div className="px-5 py-4 flex items-center justify-between bg-indigo-50 border-b border-indigo-200">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-indigo-100 border border-indigo-200">
                            <LayoutDashboard size={16} className="text-indigo-700" />
                          </div>
                          <div>
                            <p className="font-bold text-sm text-indigo-700">School Admin — Dashboard Widgets</p>
                            <p className="text-xs text-muted-foreground">{active}/{widgetEntries.length} widgets active</p>
                          </div>
                        </div>
                        <Badge variant="outline" className="text-[10px] font-semibold text-indigo-700 border-indigo-200">{active} on</Badge>
                      </div>
                      <div className="divide-y divide-gray-50">
                        <AnimatePresence>{widgetEntries.map((e, mi) => renderRow(e, mi, "admin"))}</AnimatePresence>
                      </div>
                    </div>
                  </motion.div>
                );
              }

              if (sidebarEntries.length > 0) {
                const active = sidebarEntries.filter(([, v]) => v).length;
                cards.push(
                  <motion.div key="admin-sidebar" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: ri * 0.07 + 0.07 }}>
                    <div className="bg-white rounded-2xl border border-blue-200 shadow-sm overflow-hidden">
                      <div className="px-5 py-4 flex items-center justify-between bg-blue-50 border-b border-blue-200">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-blue-100 border border-blue-200">
                            <Shield size={16} className="text-blue-700" />
                          </div>
                          <div>
                            <p className="font-bold text-sm text-blue-700">School Admin — Sidebar Modules</p>
                            <p className="text-xs text-muted-foreground">{active}/{sidebarEntries.length} modules active</p>
                          </div>
                        </div>
                        <Badge variant="outline" className="text-[10px] font-semibold text-blue-700 border-blue-200">{active} on</Badge>
                      </div>
                      <div className="divide-y divide-gray-50">
                        <AnimatePresence>{sidebarEntries.map((e, mi) => renderRow(e, mi, "admin"))}</AnimatePresence>
                      </div>
                    </div>
                  </motion.div>
                );
              }

              return cards;
            }

            // ── Other roles: single card ─────────────────────────────────────
            if (allEntries.length === 0) return [];
            const meta = ROLE_META[role] ?? { label: role, icon: Shield, color: "text-gray-700", bg: "bg-gray-50", border: "border-gray-200" };
            const RoleIcon = meta.icon;
            const roleActive = allEntries.filter(([, v]) => v).length;
            return [
              <motion.div key={role} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: ri * 0.07 }}>
                <div className="bg-white rounded-2xl border shadow-sm overflow-hidden">
                  <div className={`px-5 py-4 flex items-center justify-between ${meta.bg} border-b ${meta.border}`}>
                    <div className="flex items-center gap-2.5">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${meta.bg} border ${meta.border}`}>
                        <RoleIcon size={16} className={meta.color} />
                      </div>
                      <div>
                        <p className={`font-bold text-sm ${meta.color}`}>{meta.label}</p>
                        <p className="text-xs text-muted-foreground">{roleActive}/{allEntries.length} modules active</p>
                      </div>
                    </div>
                    <Badge variant="outline" className={`text-[10px] font-semibold ${meta.color} ${meta.border}`}>{roleActive} on</Badge>
                  </div>
                  <div className="divide-y divide-gray-50">
                    <AnimatePresence>{allEntries.map((e, mi) => renderRow(e, mi, role))}</AnimatePresence>
                  </div>
                </div>
              </motion.div>
            ];
          })}
        </div>
      ) : (
        !schoolsLoading && (
          <div className="flex flex-col items-center justify-center py-20 text-center gap-3">
            <div className="w-16 h-16 rounded-2xl bg-indigo-50 flex items-center justify-center">
              <Layers size={28} className="text-indigo-300" />
            </div>
            <p className="text-base font-semibold text-gray-600">Select a school to manage its modules</p>
            <p className="text-sm text-muted-foreground max-w-xs">Choose a school from the dropdown above to view and toggle its feature modules per role.</p>
          </div>
        )
      )}

      {/* Info note */}
      {visibility && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}>
          <div className="flex items-start gap-2.5 p-4 bg-blue-50 border border-blue-200 rounded-xl text-blue-700">
            <Info size={15} className="shrink-0 mt-0.5" />
            <p className="text-xs leading-relaxed">
              Changes take effect immediately — the school's users will see updated module access on their next page load.
              Disabling a module hides it from that role's interface but does not delete any data.
            </p>
          </div>
        </motion.div>
      )}
    </div>
  );
}
