import { useGetTeacherClasses, getGetTeacherClassesQueryKey } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Users, School, ClipboardCheck, ChevronRight, GraduationCap, Calendar } from "lucide-react";
import { EmptyState, ModuleDisabledPage } from "@/components/portal";
import { useModuleVisibility } from "@/contexts/module-visibility-context";
import { Link } from "wouter";

const PALETTES = [
  { from: "#6d28d9", to: "#7c3aed", light: "#f5f3ff", badge: "#ede9fe", text: "#5b21b6" },
  { from: "#0891b2", to: "#06b6d4", light: "#ecfeff", badge: "#cffafe", text: "#0e7490" },
  { from: "#059669", to: "#10b981", light: "#ecfdf5", badge: "#d1fae5", text: "#047857" },
  { from: "#d97706", to: "#f59e0b", light: "#fffbeb", badge: "#fef3c7", text: "#b45309" },
  { from: "#db2777", to: "#ec4899", light: "#fdf2f8", badge: "#fce7f3", text: "#be185d" },
  { from: "#1e3a5f", to: "#1d4ed8", light: "#eff6ff", badge: "#dbeafe", text: "#1e40af" },
];

export default function TeacherClassesPage() {
  const { isEnabled } = useModuleVisibility();
  const { data: classes, isLoading } = useGetTeacherClasses({
    query: { queryKey: getGetTeacherClassesQueryKey() },
  });
  if (!isEnabled("teacher", "classes")) return <ModuleDisabledPage />;

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-black text-slate-800">My Classes</h1>
          <p className="text-slate-400 text-sm mt-0.5">
            {isLoading ? "Loading…" : `${classes?.length ?? 0} class${(classes?.length ?? 0) !== 1 ? "es" : ""} assigned to you`}
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-64 rounded-2xl" />)}
        </div>
      ) : classes && classes.length > 0 ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {classes.map((c, idx) => {
            const pal = PALETTES[idx % PALETTES.length];
            const roles: string[] = (c as any).roles ?? [];
            const isClassTeacher = roles.includes("class_teacher");
            const classSections: string[] = (c as any).classSections ?? [];

            return (
              <div key={c.id}
                className="group relative bg-white rounded-2xl overflow-hidden shadow-sm border border-slate-100 hover:shadow-md hover:border-slate-200 transition-all duration-200">

                {/* Gradient top strip */}
                <div className="h-2 w-full" style={{ background: `linear-gradient(90deg, ${pal.from}, ${pal.to})` }} />

                <div className="p-5 space-y-4">
                  {/* Icon + role badge row */}
                  <div className="flex items-center justify-between">
                    <div className="w-11 h-11 rounded-2xl flex items-center justify-center shadow-sm"
                      style={{ background: `linear-gradient(135deg, ${pal.from}, ${pal.to})` }}>
                      <School size={20} className="text-white" />
                    </div>
                    {isClassTeacher && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                        style={{ background: pal.badge, color: pal.text }}>
                        Class Teacher
                      </span>
                    )}
                  </div>

                  {/* Class name + meta */}
                  <div>
                    <p className="font-black text-lg text-slate-800 leading-tight">{c.name}</p>

                    {/* Grade pill */}
                    {c.gradeLevel && (
                      <div className="flex items-center gap-1 mt-1.5">
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                          <GraduationCap size={10} /> Grade {c.gradeLevel}
                        </span>
                      </div>
                    )}

                    {/* Sections from sections sub-module */}
                    {classSections.length > 0 && (
                      <div className="mt-2">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Sections</p>
                        <div className="flex flex-wrap gap-1.5">
                          {classSections.map((sec) => (
                            <span key={sec}
                              className="text-[11px] font-bold px-2.5 py-0.5 rounded-full"
                              style={{ background: pal.badge, color: pal.text }}>
                              {sec}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {c.classTeacherName && (
                      <p className="text-xs text-slate-400 mt-2 flex items-center gap-1">
                        <GraduationCap size={11} />
                        <span className="font-medium text-slate-600">{c.classTeacherName}</span>
                      </p>
                    )}
                  </div>

                  {/* Stats */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl p-3 text-center" style={{ background: pal.light }}>
                      <p className="text-2xl font-black" style={{ color: pal.from }}>{c.studentCount ?? 0}</p>
                      <p className="text-[10px] font-bold uppercase tracking-wider mt-0.5 flex items-center justify-center gap-1" style={{ color: pal.text }}>
                        <Users size={9} /> Students
                      </p>
                    </div>
                    <div className="rounded-xl p-3 text-center bg-slate-50">
                      <p className="text-sm font-black text-slate-700 truncate leading-tight pt-1">{c.academicYear ?? "—"}</p>
                      <p className="text-[10px] font-bold uppercase tracking-wider mt-0.5 flex items-center justify-center gap-1 text-slate-400">
                        <Calendar size={9} /> Year
                      </p>
                    </div>
                  </div>

                  {/* Attendance button */}
                  <Link href={`/teacher/attendance?classId=${c.id}`}>
                    <button type="button"
                      className="w-full flex items-center justify-center gap-2 text-sm font-bold py-2.5 px-4 rounded-xl text-white transition-all hover:opacity-90 active:scale-[.98]"
                      style={{ background: `linear-gradient(135deg, ${pal.from}, ${pal.to})` }}>
                      <ClipboardCheck size={14} />
                      Mark Attendance
                      <ChevronRight size={13} className="ml-auto" />
                    </button>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState
          title="No classes assigned"
          sub="You have not been assigned as class teacher or subject teacher in any class yet."
          icon={<School size={40} />}
        />
      )}
    </div>
  );
}
