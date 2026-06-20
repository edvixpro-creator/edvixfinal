import { useState, useEffect, useRef, useCallback } from "react";
import { ModuleDisabledPage } from "@/components/portal";
import { useModuleVisibility } from "@/contexts/module-visibility-context";
import {
  useGetTeacherClasses,
  getGetTeacherClassesQueryKey,
  useListExams,
  getListExamsQueryKey,
  useListSections,
  getListSectionsQueryKey,
  useListSubjects,
  getListSubjectsQueryKey,
} from "@workspace/api-client-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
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
import { CheckCircle2, Loader2, TrendingUp, RefreshCw } from "lucide-react";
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

function gradeLetter(pct: number, passingPct = 40) {
  if (pct >= 90) return "A+";
  if (pct >= 80) return "A";
  if (pct >= 70) return "B";
  if (pct >= 60) return "C";
  if (pct >= passingPct) return "D";
  return "F";
}

const DEBOUNCE_MS = 900;

export default function TeacherGradesPage() {
  const { isEnabled } = useModuleVisibility();
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [examId, setExamId] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [totalMarksInput, setTotalMarksInput] = useState("");
  const [passingMarksInput, setPassingMarksInput] = useState("");

  const [localMarks, setLocalMarks] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<Set<string>>(new Set());
  const [saved, setSaved] = useState<Set<string>>(new Set());

  const debounceTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: classes, isLoading: classesLoading } = useGetTeacherClasses({
    query: { queryKey: getGetTeacherClassesQueryKey() },
  });

  const { data: sections } = useListSections(
    classId ? { classId } : undefined,
    { query: { queryKey: getListSectionsQueryKey(classId ? { classId } : undefined), enabled: !!classId } },
  );

  // Load all subjects; filter client-side to those assigned to the selected class or school-wide (no classId)
  const { data: subjects } = useListSubjects({
    query: { queryKey: getListSubjectsQueryKey() },
  });
  const classSubjects = classId
    ? (subjects ?? []).filter((s: any) => !s.classId || s.classId === classId)
    : (subjects ?? []);

  // Exams for this class
  const { data: exams } = useListExams(
    { classId: classId || undefined },
    { query: { queryKey: getListExamsQueryKey({ classId: classId || undefined }), enabled: !!classId } },
  );

  // Filter exams by section + subject
  const matchedExams = (exams ?? []).filter((e) => {
    if (sectionId && e.sectionId && e.sectionId !== sectionId) return false;
    if (subjectId && e.subjectId && e.subjectId !== subjectId) return false;
    return true;
  });

  // Reset examId when it's no longer in the matched list
  useEffect(() => {
    if (examId && !matchedExams.find((e) => e.id === examId)) {
      setExamId("");
      setLoaded(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchedExams.map((e) => e.id).join(",")]);

  const resolvedExam = matchedExams.find((e) => e.id === examId) ?? null;
  const resolvedExamSubjectId = (resolvedExam as any)?.subjectId ?? null;

  // Seed totalMarksInput + passingMarksInput once per exam selection
  const totalMarksSeeded = useRef(false);
  useEffect(() => {
    totalMarksSeeded.current = false;
    setTotalMarksInput("");
    setPassingMarksInput("");
    setLoaded(false);
  }, [examId]);
  useEffect(() => {
    if (resolvedExam && !totalMarksSeeded.current) {
      totalMarksSeeded.current = true;
      setTotalMarksInput(String(resolvedExam.maxMarks));
      setPassingMarksInput(resolvedExam.passingMarks != null ? String(resolvedExam.passingMarks) : "");
    }
  }, [resolvedExam]);

  const maxMarks = totalMarksInput.trim() !== "" && !isNaN(Number(totalMarksInput))
    ? Number(totalMarksInput)
    : resolvedExam?.maxMarks ?? null;

  const passingPct = passingMarksInput.trim() !== "" && !isNaN(Number(passingMarksInput))
    ? Number(passingMarksInput)
    : resolvedExam?.passingMarks ?? 40;

  const { data: roster, isLoading: rosterLoading } = useQuery<GradeRoster>({
    queryKey: gradeRosterKey(examId, classId),
    queryFn: async () => {
      const params = new URLSearchParams({ examId });
      if (classId) params.set("classId", classId);
      const res = await fetch(`/api/grades?${params}`);
      if (!res.ok) throw new Error(await res.text());
      return res.json();
    },
    enabled: !!examId && !!classId && loaded,
  });

  const rosterEntries = roster?.entries ?? [];

  useEffect(() => {
    if (!roster) return;
    const initial: Record<string, string> = {};
    for (const e of roster.entries) {
      initial[e.studentId] = e.marks != null ? String(e.marks) : "";
    }
    setLocalMarks(initial);
    setSaved(new Set());
  }, [roster]);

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
        ...(resolvedExamSubjectId ? { subjectId: resolvedExamSubjectId } : {}),
        entries: [{ studentId, marks }],
      };
      const res = await fetch("/api/grades", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(await res.text());
      queryClient.setQueryData<GradeRoster>(gradeRosterKey(examId, classId), (old) => {
        if (!old) return old;
        return {
          ...old,
          entries: old.entries.map((e) =>
            e.studentId === studentId
              ? { ...e, marks, grade: marks != null && maxMarks ? gradeLetter((marks / maxMarks) * 100, passingPct) : null }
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
  }, [examId, classId, resolvedExamSubjectId, maxMarks, queryClient, toast]);

  const handleMarkChange = useCallback((studentId: string, value: string) => {
    setLocalMarks((prev) => ({ ...prev, [studentId]: value }));
    clearTimeout(debounceTimers.current[studentId]);
    debounceTimers.current[studentId] = setTimeout(() => {
      saveStudent(studentId, value);
    }, DEBOUNCE_MS);
  }, [saveStudent]);

  if (!isEnabled("teacher", "grades")) return <ModuleDisabledPage />;

  // Stats
  const validMarks = rosterEntries
    .map((e) => {
      const v = localMarks[e.studentId];
      return v !== undefined ? (v.trim() === "" ? null : parseFloat(v)) : e.marks;
    })
    .filter((m): m is number => m != null && !isNaN(m));
  const avg = validMarks.length > 0
    ? Math.round((validMarks.reduce((s, m) => s + m, 0) / validMarks.length) * 10) / 10
    : null;
  const avgPct = avg != null && maxMarks ? Math.round((avg / maxMarks) * 100) : null;
  const passingMarkValue = maxMarks != null ? Math.ceil((passingPct / 100) * maxMarks) : null;
  const passedCount = maxMarks != null
    ? validMarks.filter((m) => m >= (passingMarkValue ?? 0)).length
    : 0;
  const passRate = validMarks.length > 0 ? Math.round((passedCount / validMarks.length) * 100) : null;
  const buckets = [0, 20, 40, 60, 80, 100];
  const bucketCounts = buckets.slice(0, -1).map((lo, i) => {
    const hi = buckets[i + 1];
    return validMarks.filter((m) => {
      if (!maxMarks) return false;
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
        <p className="text-muted-foreground">Select filters then click Load to enter marks</p>
      </div>

      {/* Filter panel */}
      <div className="bg-white border rounded-xl p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap gap-3 items-end">

          {/* Class */}
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground font-medium">Class</Label>
            {classesLoading ? <Skeleton className="h-9 w-36" /> : (
              <Select value={classId} onValueChange={(v) => { setClassId(v); setSectionId(""); setSubjectId(""); setExamId(""); setLoaded(false); }}>
                <SelectTrigger className="w-36 h-9"><SelectValue placeholder="Select class" /></SelectTrigger>
                <SelectContent>
                  {classes?.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
          </div>

          {/* Section */}
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground font-medium">Section</Label>
            <Select value={sectionId || "all"} onValueChange={(v) => { setSectionId(v === "all" ? "" : v); setExamId(""); setLoaded(false); }} disabled={!classId}>
              <SelectTrigger className="w-32 h-9"><SelectValue placeholder="All" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All sections</SelectItem>
                {sections?.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Subject — filtered to selected class */}
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground font-medium">Subject</Label>
            <Select value={subjectId || "all"} onValueChange={(v) => { setSubjectId(v === "all" ? "" : v); setExamId(""); setLoaded(false); }} disabled={!classId}>
              <SelectTrigger className="w-36 h-9"><SelectValue placeholder="All" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All subjects</SelectItem>
                {classSubjects.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Exam — always visible once class is selected */}
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground font-medium">Exam</Label>
            <Select value={examId || "_none_"} onValueChange={(v) => { setExamId(v === "_none_" ? "" : v); setLoaded(false); }} disabled={!classId}>
              <SelectTrigger className="w-48 h-9"><SelectValue placeholder="Select exam" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="_none_">Select exam</SelectItem>
                {matchedExams.map((e) => <SelectItem key={e.id} value={e.id}>{e.name}{e.className ? ` — ${e.className}` : ""}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Load button */}
          <div className="space-y-1">
            <Label className="text-xs opacity-0 font-medium">Load</Label>
            <Button
              size="sm"
              className="h-9 gap-1.5 text-xs px-4"
              disabled={!classId || !examId}
              onClick={() => setLoaded(true)}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Load
            </Button>
          </div>

          {saving.size > 0 && (
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground ml-auto self-end pb-1.5">
              <Loader2 size={13} className="animate-spin" /> Saving…
            </span>
          )}
        </div>

        {/* Total Marks + Passing % — only shown when loaded */}
        {loaded && examId && (
          <div className="flex flex-wrap gap-3 items-end pt-1 border-t">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground font-medium">Total Marks</Label>
              <Input
                type="number" min={1}
                value={totalMarksInput}
                onChange={(e) => setTotalMarksInput(e.target.value)}
                placeholder="e.g. 100"
                className="w-28 h-9 text-sm font-semibold"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground font-medium">Passing %</Label>
              <Input
                type="number" min={0} max={100}
                value={passingMarksInput}
                onChange={(e) => setPassingMarksInput(e.target.value)}
                placeholder="e.g. 33"
                className="w-28 h-9 text-sm font-semibold"
              />
            </div>
          </div>
        )}

        {/* No exam hint */}
        {classId && matchedExams.length === 0 && (
          <p className="text-xs text-amber-600 pt-1">
            No exam found for the selected filters. Ask the admin to create an exam for this class.
          </p>
        )}
      </div>

      {/* Inline stats strip */}
      {loaded && examId && maxMarks != null && (
        <div className="bg-white border rounded-xl px-5 py-3 shadow-sm flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
          <span className="text-muted-foreground">
            Pass Rate:{" "}
            <strong className={passRate == null ? "text-foreground" : passRate >= 70 ? "text-green-600" : passRate >= 40 ? "text-amber-600" : "text-red-500"}>
              {passRate != null ? `${passRate}%` : "—"}
            </strong>
          </span>
          <span className="text-muted-foreground">
            Class Avg:{" "}
            <strong className="text-foreground">{avgPct != null ? `${avgPct}%` : "—"}</strong>
          </span>
          <span className="text-muted-foreground">
            Max Marks:{" "}
            <strong className="text-foreground">{maxMarks}</strong>
          </span>
          <span className="text-muted-foreground">
            Passing:{" "}
            <strong className="text-foreground">
              {passingMarkValue != null ? `${passingMarkValue} (${passingPct}%)` : "—"}
            </strong>
          </span>
        </div>
      )}

      {/* Stats bar */}
      {loaded && roster && validMarks.length > 0 && maxMarks && (
        <div className="bg-white rounded-2xl border shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <TrendingUp size={16} className="text-[#1e3a5f]" />
              <h3 className="font-bold text-sm">Class Performance Overview</h3>
            </div>
            {avg != null && (
              <div className="flex items-center gap-3">
                <span className="text-xs text-muted-foreground">{validMarks.length} / {rosterEntries.length} graded</span>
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

      {/* Grade table */}
      {!classId ? (
        <div className="border rounded-xl py-16 text-center text-muted-foreground bg-white">
          Select a class to begin
        </div>
      ) : !examId ? (
        <div className="border rounded-xl py-12 text-center text-muted-foreground bg-white">
          {matchedExams.length === 0
            ? "No matching exam — adjust filters or ask admin to create one"
            : "Select an exam and click Load to enter grades"}
        </div>
      ) : !loaded ? (
        <div className="border rounded-xl py-12 text-center text-muted-foreground bg-white">
          Click <strong>Load</strong> to fetch the grade roster
        </div>
      ) : rosterLoading ? (
        <Skeleton className="h-64 rounded-xl" />
      ) : roster ? (
        <div className="border rounded-xl overflow-hidden shadow-sm">
          <Table>
            <TableHeader>
              <TableRow className="bg-[#1e3a5f] hover:bg-[#1e3a5f]">
                <TableHead className="text-white font-semibold w-10">#</TableHead>
                <TableHead className="text-white font-semibold">Student</TableHead>
                <TableHead className="text-white font-semibold w-44">
                  Marks <span className="font-normal opacity-70">{maxMarks != null ? `/ ${maxMarks}` : ""}</span>
                </TableHead>
                <TableHead className="text-white font-semibold w-16">Grade</TableHead>
                <TableHead className="text-white font-semibold w-10"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rosterEntries.map((entry, idx) => {
                const rawVal = localMarks[entry.studentId] ?? "";
                const parsedMark = rawVal.trim() === "" ? null : parseFloat(rawVal);
                const displayGrade =
                  parsedMark != null && !isNaN(parsedMark) && maxMarks
                    ? gradeLetter((parsedMark / maxMarks) * 100, passingPct)
                    : null;
                const isSaving = saving.has(entry.studentId);
                const isSaved = saved.has(entry.studentId);
                const pct = parsedMark != null && maxMarks ? (parsedMark / maxMarks) * 100 : null;
                const gradeColor = pct == null ? "" : pct >= 80 ? "text-green-600" : pct >= 60 ? "text-amber-600" : "text-red-500";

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
                        max={maxMarks ?? undefined}
                        value={rawVal}
                        onChange={(e) => handleMarkChange(entry.studentId, e.target.value)}
                        placeholder="—"
                        className="w-24 h-8 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]/30 focus:border-[#1e3a5f] transition-colors"
                      />
                    </TableCell>
                    <TableCell>
                      {displayGrade ? (
                        <Badge variant="secondary" className={`text-xs font-semibold ${gradeColor}`}>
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
              {rosterEntries.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-10 text-muted-foreground">
                    No students found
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
