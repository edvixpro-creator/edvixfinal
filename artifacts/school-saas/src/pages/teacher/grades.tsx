import { useState, useEffect, useRef, useCallback } from "react";
import { ModuleDisabledPage } from "@/components/portal";
import { useModuleVisibility } from "@/contexts/module-visibility-context";
import {
  useGetTeacherClasses,
  getGetTeacherClassesQueryKey,
  useListExams,
  getListExamsQueryKey,
} from "@workspace/api-client-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle2, Loader2, TrendingUp } from "lucide-react";
import { RemarkBadge } from "@/components/remark-badge";

interface GradeEntry {
  studentId: string;
  studentName: string;
  marks: number | null;
  grade: string | null;
  isAbsent: boolean;
  teacherRemarks: string | null;
}

interface GradeRoster {
  exam: { id: string; name: string; maxMarks: number; classId?: string | null };
  entries: GradeEntry[];
}

function gradeRosterKey(examId: string, classId: string) {
  return ["grade-roster", examId, classId];
}

function gradeLetter(pct: number) {
  if (pct >= 90) return "A+";
  if (pct >= 80) return "A";
  if (pct >= 70) return "B";
  if (pct >= 60) return "C";
  if (pct >= 50) return "D";
  return "F";
}

const DEBOUNCE_MS = 900;

export default function TeacherGradesPage() {
  const { isEnabled } = useModuleVisibility();
  const [classId, setClassId] = useState("");
  const [examId, setExamId] = useState("");

  // local marks state: studentId → string value in the input
  const [localMarks, setLocalMarks] = useState<Record<string, string>>({});
  // which students are currently saving
  const [saving, setSaving] = useState<Set<string>>(new Set());
  // which students saved successfully (show tick briefly)
  const [saved, setSaved] = useState<Set<string>>(new Set());

  const debounceTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: classes, isLoading: classesLoading } = useGetTeacherClasses({
    query: { queryKey: getGetTeacherClassesQueryKey() },
  });

  const { data: exams, isLoading: examsLoading } = useListExams(
    { classId: classId || undefined },
    { query: { queryKey: getListExamsQueryKey({ classId: classId || undefined }), enabled: !!classId } },
  );

  const { data: roster, isLoading: rosterLoading } = useQuery<GradeRoster>({
    queryKey: gradeRosterKey(examId, classId),
    queryFn: async () => {
      const params = new URLSearchParams({ examId });
      if (classId) params.set("classId", classId);
      const res = await fetch(`/api/grades?${params}`);
      if (!res.ok) throw new Error(await res.text());
      return res.json();
    },
    enabled: !!examId && !!classId,
  });

  // Populate local marks when roster loads
  useEffect(() => {
    if (!roster) return;
    const initial: Record<string, string> = {};
    for (const e of roster.entries) {
      initial[e.studentId] = e.marks != null ? String(e.marks) : "";
    }
    setLocalMarks(initial);
    setSaved(new Set());
  }, [roster]);

  // Reset on class/exam change
  useEffect(() => {
    setLocalMarks({});
    setSaved(new Set());
    setSaving(new Set());
    Object.values(debounceTimers.current).forEach(clearTimeout);
    debounceTimers.current = {};
  }, [classId, examId]);

  const saveStudent = useCallback(async (studentId: string, marksStr: string) => {
    const marks = marksStr.trim() === "" ? null : parseFloat(marksStr);
    if (marksStr.trim() !== "" && (isNaN(marks as number) || (marks as number) < 0)) return;

    setSaving((prev) => new Set(prev).add(studentId));
    try {
      const body: Record<string, unknown> = {
        examId,
        classId: classId || undefined,
        entries: [{ studentId, marks }],
      };
      const res = await fetch("/api/grades", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(await res.text());
      // update cache entry in place
      queryClient.setQueryData<GradeRoster>(gradeRosterKey(examId, classId), (old) => {
        if (!old) return old;
        return {
          ...old,
          entries: old.entries.map((e) =>
            e.studentId === studentId
              ? {
                  ...e,
                  marks,
                  grade: marks != null ? gradeLetter((marks / old.exam.maxMarks) * 100) : null,
                }
              : e
          ),
        };
      });
      setSaved((prev) => {
        const next = new Set(prev).add(studentId);
        setTimeout(() => setSaved((s) => { const n = new Set(s); n.delete(studentId); return n; }), 2000);
        return next;
      });
    } catch {
      toast({ title: "Could not save marks", variant: "destructive" });
    } finally {
      setSaving((prev) => { const n = new Set(prev); n.delete(studentId); return n; });
    }
  }, [examId, classId, queryClient, toast]);

  const handleMarkChange = useCallback((studentId: string, value: string) => {
    setLocalMarks((prev) => ({ ...prev, [studentId]: value }));
    clearTimeout(debounceTimers.current[studentId]);
    debounceTimers.current[studentId] = setTimeout(() => {
      saveStudent(studentId, value);
    }, DEBOUNCE_MS);
  }, [saveStudent]);

  if (!isEnabled("teacher", "grades")) return <ModuleDisabledPage />;

  const selectedExam = exams?.find((e) => e.id === examId);
  const maxMarks = selectedExam?.maxMarks ?? roster?.exam?.maxMarks ?? 100;

  // compute stats from local marks
  const allEntries = roster?.entries ?? [];
  const validMarks = allEntries
    .map((e) => {
      const v = localMarks[e.studentId];
      if (v === undefined) return e.marks;
      return v.trim() === "" ? null : parseFloat(v);
    })
    .filter((m): m is number => m != null && !isNaN(m));
  const avg = validMarks.length > 0
    ? Math.round((validMarks.reduce((s, m) => s + m, 0) / validMarks.length) * 10) / 10
    : null;
  const avgPct = avg != null ? Math.round((avg / maxMarks) * 100) : null;
  const buckets = [0, 20, 40, 60, 80, 100];
  const bucketCounts = buckets.slice(0, -1).map((lo, i) => {
    const hi = buckets[i + 1];
    return validMarks.filter((m) => {
      const p = (m / maxMarks) * 100;
      return i === buckets.length - 2 ? p >= lo && p <= hi : p >= lo && p < hi;
    }).length;
  });
  const maxBucket = Math.max(...bucketCounts, 1);
  const bucketLabels = ["0–20", "21–40", "41–60", "61–80", "81–100"];
  const bucketColors = ["#ef4444", "#f97316", "#f59e0b", "#84cc16", "#22c55e"];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Grade Entry</h1>
        <p className="text-muted-foreground">Marks auto-save as you type</p>
      </div>

      {/* Selectors */}
      <div className="bg-white border rounded-lg p-4 shadow-sm">
        <div className="flex flex-wrap gap-4 items-end">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Class</Label>
            {classesLoading ? (
              <Skeleton className="h-9 w-44" />
            ) : (
              <Select value={classId} onValueChange={(v) => { setClassId(v); setExamId(""); }}>
                <SelectTrigger className="w-44"><SelectValue placeholder="Select class" /></SelectTrigger>
                <SelectContent>
                  {classes?.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Exam</Label>
            {examsLoading && classId ? (
              <Skeleton className="h-9 w-52" />
            ) : (
              <Select value={examId} onValueChange={(v) => setExamId(v)} disabled={!classId}>
                <SelectTrigger className="w-52"><SelectValue placeholder="Select exam" /></SelectTrigger>
                <SelectContent>
                  {exams?.map((e) => <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
          </div>
          {selectedExam && (
            <span className="text-sm text-muted-foreground">
              Max marks: <span className="font-semibold text-foreground">{selectedExam.maxMarks}</span>
            </span>
          )}
          {saving.size > 0 && (
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground ml-auto">
              <Loader2 size={13} className="animate-spin" /> Saving…
            </span>
          )}
        </div>
      </div>

      {/* Stats bar */}
      {roster && validMarks.length > 0 && (
        <div className="bg-white rounded-2xl border shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <TrendingUp size={16} className="text-[#1e3a5f]" />
              <h3 className="font-bold text-sm">Class Performance Overview</h3>
            </div>
            {avg != null && (
              <div className="flex items-center gap-3">
                <span className="text-xs text-muted-foreground">{validMarks.length} / {allEntries.length} graded</span>
                <span
                  className="text-sm font-bold px-3 py-1 rounded-full"
                  style={{
                    background: avgPct! >= 80 ? "#dcfce7" : avgPct! >= 60 ? "#fef3c7" : "#fee2e2",
                    color: avgPct! >= 80 ? "#16a34a" : avgPct! >= 60 ? "#d97706" : "#dc2626",
                  }}
                >
                  Avg: {avg} / {maxMarks} ({avgPct}%)
                </span>
              </div>
            )}
          </div>
          <div className="flex items-end gap-2 h-16">
            {bucketCounts.map((cnt, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-1">
                <span className="text-[10px] font-bold">{cnt > 0 ? cnt : ""}</span>
                <div
                  className="w-full rounded-t-sm transition-all"
                  style={{
                    height: `${Math.max((cnt / maxBucket) * 44, cnt > 0 ? 4 : 0)}px`,
                    background: bucketColors[i],
                    opacity: cnt === 0 ? 0.2 : 1,
                  }}
                />
                <span className="text-[9px] text-muted-foreground">{bucketLabels[i]}%</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Grade roster table */}
      {!examId ? (
        <div className="border rounded-lg py-16 text-center text-muted-foreground bg-white">
          Select a class and exam to enter grades
        </div>
      ) : rosterLoading ? (
        <Skeleton className="h-64 rounded-lg" />
      ) : roster ? (
        <div className="border rounded-lg overflow-hidden shadow-sm">
          <Table>
            <TableHeader>
              <TableRow className="bg-[#1e3a5f] hover:bg-[#1e3a5f]">
                <TableHead className="text-white font-semibold w-10">#</TableHead>
                <TableHead className="text-white font-semibold">Student</TableHead>
                <TableHead className="text-white font-semibold w-44">
                  Marks <span className="font-normal opacity-70">/ {maxMarks}</span>
                </TableHead>
                <TableHead className="text-white font-semibold w-16">Grade</TableHead>
                <TableHead className="text-white font-semibold w-10"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {allEntries.map((entry, idx) => {
                const rawVal = localMarks[entry.studentId] ?? "";
                const parsedMark = rawVal.trim() === "" ? null : parseFloat(rawVal);
                const displayGrade =
                  parsedMark != null && !isNaN(parsedMark)
                    ? gradeLetter((parsedMark / maxMarks) * 100)
                    : null;
                const isSaving = saving.has(entry.studentId);
                const isSaved = saved.has(entry.studentId);
                const pct = parsedMark != null ? (parsedMark / maxMarks) * 100 : null;
                const gradeColor =
                  pct == null ? "" :
                  pct >= 80 ? "text-green-600" :
                  pct >= 60 ? "text-amber-600" :
                  "text-red-500";

                return (
                  <TableRow key={entry.studentId} className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                    <TableCell className="text-muted-foreground text-sm">{idx + 1}</TableCell>
                    <TableCell className="font-medium text-sm">
                      <span className="inline-flex items-center gap-1.5">
                        {entry.studentName}
                        <RemarkBadge studentId={entry.studentId} />
                      </span>
                    </TableCell>
                    <TableCell>
                      <input
                        type="number"
                        min={0}
                        max={maxMarks}
                        value={rawVal}
                        onChange={(e) => handleMarkChange(entry.studentId, e.target.value)}
                        placeholder="—"
                        className="w-24 h-8 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]/30 focus:border-[#1e3a5f] transition-colors"
                      />
                    </TableCell>
                    <TableCell>
                      {displayGrade ? (
                        <Badge
                          variant="secondary"
                          className={`text-xs font-semibold ${gradeColor}`}
                        >
                          {displayGrade}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground text-sm">—</span>
                      )}
                    </TableCell>
                    <TableCell className="w-8">
                      {isSaving ? (
                        <Loader2 size={14} className="animate-spin text-muted-foreground" />
                      ) : isSaved ? (
                        <CheckCircle2 size={14} className="text-green-500" />
                      ) : null}
                    </TableCell>
                  </TableRow>
                );
              })}
              {allEntries.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-10 text-muted-foreground">
                    No students in this class
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      ) : null}
    </div>
  );
}
