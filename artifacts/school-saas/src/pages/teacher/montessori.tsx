import { useState, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useGetTeacherClasses, useListExams, useGetMe } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import {
  Star, ClipboardList, BookOpen, FileText,
  CheckCircle2, RefreshCw, User, Save, Sparkles, Printer,
} from "lucide-react";

const RATINGS = ["A+", "A", "B+", "B", "C", "D"] as const;
type Rating = typeof RATINGS[number];

const RATING_LABELS: Record<Rating, string> = {
  "A+": "Outstanding", "A": "Excellent", "B+": "Very Good",
  "B": "Good", "C": "Developing", "D": "Needs Support",
};
const RATING_COLORS: Record<Rating, string> = {
  "A+": "bg-emerald-100 text-emerald-800 border-emerald-300",
  "A":  "bg-blue-100 text-blue-800 border-blue-300",
  "B+": "bg-cyan-100 text-cyan-800 border-cyan-300",
  "B":  "bg-indigo-100 text-indigo-800 border-indigo-300",
  "C":  "bg-yellow-100 text-yellow-800 border-yellow-300",
  "D":  "bg-red-100 text-red-800 border-red-300",
};
const DEFAULT_HABITS = ["Participation", "Attention Span", "Following Instructions", "Classroom Behavior", "Neatness", "Teamwork"];

interface Domain { id: string; name: string; skillsDescription: string | null; orderIndex: number }
interface Student { id: string; firstName: string; lastName: string; admissionNo: string | null; classRollNo: number | null; sectionId: string | null }
interface EntryRow { studentId: string; domainId: string; rating: string }
interface MetaRow { studentId: string; teacherRemarks: string | null; learningHabits: Record<string, string> | null; attendancePct: number | null }

const apiGet  = async (url: string) => { const r = await fetch(url); if (!r.ok) throw new Error(await r.text()); return r.json(); };
const apiPost = async (url: string, data: unknown) => { const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }); if (!r.ok) throw new Error(await r.text()); return r.json(); };

export default function TeacherMontessoriPage() {
  const [tab, setTab] = useState("domains");
  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center gap-3">
        <div className="h-9 w-9 rounded-lg bg-purple-100 flex items-center justify-center">
          <Star className="h-5 w-5 text-purple-600" />
        </div>
        <div>
          <h1 className="text-xl font-bold">Montessori Assessment</h1>
          <p className="text-xs text-muted-foreground">Domain-based assessment for early childhood classes</p>
        </div>
      </div>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="h-9">
          <TabsTrigger value="domains"    className="text-xs gap-1.5"><BookOpen     className="h-3.5 w-3.5" />Assessment Domains</TabsTrigger>
          <TabsTrigger value="assessment" className="text-xs gap-1.5"><ClipboardList className="h-3.5 w-3.5" />Assessment Entry</TabsTrigger>
          <TabsTrigger value="report"     className="text-xs gap-1.5"><FileText      className="h-3.5 w-3.5" />Report Cards</TabsTrigger>
        </TabsList>
        <TabsContent value="domains"    className="mt-4"><DomainsTab /></TabsContent>
        <TabsContent value="assessment" className="mt-4"><AssessmentTab /></TabsContent>
        <TabsContent value="report"     className="mt-4"><ReportTab /></TabsContent>
      </Tabs>
    </div>
  );
}

/* ── Domains tab (read-only for teachers) ───────────────────────── */
function DomainsTab() {
  const { data: domains = [], isLoading } = useQuery<Domain[]>({
    queryKey: ["montessori-domains"],
    queryFn: () => apiGet("/api/montessori/domains"),
  });

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {domains.length} assessment domain{domains.length !== 1 ? "s" : ""} — managed by the school administrator
      </p>

      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground text-sm">Loading…</div>
      ) : domains.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center">
            <Star className="h-10 w-10 text-purple-300 mx-auto mb-3" />
            <p className="font-medium text-sm">No assessment domains yet</p>
            <p className="text-xs text-muted-foreground mt-1">Ask your administrator to add assessment domains.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="rounded-lg border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead className="w-8">#</TableHead>
                <TableHead>Domain Name</TableHead>
                <TableHead>Skills Assessed</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {domains.map((d, i) => (
                <TableRow key={d.id}>
                  <TableCell className="text-muted-foreground text-xs">{i + 1}</TableCell>
                  <TableCell className="font-medium text-sm">{d.name}</TableCell>
                  <TableCell className="text-xs text-muted-foreground max-w-xs truncate">{d.skillsDescription ?? "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <div className="rounded-lg border bg-muted/20 p-4">
        <p className="text-xs font-semibold mb-2">Rating Scale</p>
        <div className="flex flex-wrap gap-2">
          {RATINGS.map(r => (
            <div key={r} className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium ${RATING_COLORS[r]}`}>
              <span className="font-bold">{r}</span><span>— {RATING_LABELS[r]}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── Assessment Entry tab ───────────────────────────────────────── */
function AssessmentTab() {
  const { toast } = useToast();
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [examId, setExamId] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);

  const { data: classes = [] } = useGetTeacherClasses({ query: {} });
  const { data: allExams = [] } = useListExams({}, { query: {} });
  const { data: domains = [] } = useQuery<Domain[]>({ queryKey: ["montessori-domains"], queryFn: () => apiGet("/api/montessori/domains") });
  const { data: sections = [] } = useQuery<any[]>({
    queryKey: ["sections", classId],
    queryFn: () => apiGet(`/api/sections?classId=${classId}`),
    enabled: !!classId,
  });

  const classExams = useMemo(() => (allExams as any[]).filter(e => !e.classId || e.classId === classId), [allExams, classId]);

  const entryUrl = useMemo(() => {
    const p = new URLSearchParams({ examId, classId });
    if (sectionId) p.set("sectionId", sectionId);
    return `/api/montessori/entries?${p}`;
  }, [examId, classId, sectionId]);

  const { data: entryData, isLoading: entryLoading, refetch } = useQuery<{ students: Student[]; entries: EntryRow[]; metas: MetaRow[] }>({
    queryKey: ["montessori-entries", examId, classId, sectionId],
    queryFn: () => apiGet(entryUrl),
    enabled: loaded && !!examId && !!classId,
  });

  const students = entryData?.students ?? [];
  const entries  = entryData?.entries  ?? [];
  const metas    = entryData?.metas    ?? [];

  const ratedCount = (sid: string) => entries.filter(e => e.studentId === sid).length;
  const getMeta    = (sid: string)  => metas.find(m => m.studentId === sid);

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex flex-wrap gap-3 items-end">
            <div>
              <label className="text-xs font-medium block mb-1">Class</label>
              <Select value={classId || "_"} onValueChange={v => { setClassId(v === "_" ? "" : v); setSectionId(""); setExamId(""); setLoaded(false); }}>
                <SelectTrigger className="h-8 text-sm w-40"><SelectValue placeholder="Select class" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_">Select class</SelectItem>
                  {(classes as any[]).map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium block mb-1">Section</label>
              <Select value={sectionId || "_"} onValueChange={v => { setSectionId(v === "_" ? "" : v); setLoaded(false); }} disabled={!classId}>
                <SelectTrigger className="h-8 text-sm w-36"><SelectValue placeholder="All sections" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_">All sections</SelectItem>
                  {sections.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium block mb-1">Exam / Term</label>
              <Select value={examId || "_"} onValueChange={v => { setExamId(v === "_" ? "" : v); setLoaded(false); }} disabled={!classId}>
                <SelectTrigger className="h-8 text-sm w-48"><SelectValue placeholder="Select exam" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_">Select exam</SelectItem>
                  {classExams.map((e: any) => <SelectItem key={e.id} value={e.id}>{e.name}{e.className ? ` — ${e.className}` : ""}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <Button size="sm" className="h-8 text-xs gap-1.5" disabled={!classId || !examId} onClick={() => { setLoaded(true); refetch(); }}>
              <RefreshCw className="h-3.5 w-3.5" />Load Students
            </Button>
          </div>
        </CardContent>
      </Card>

      {!loaded ? (
        <div className="text-center py-16 text-muted-foreground text-sm">Select a class and exam, then click Load Students</div>
      ) : entryLoading ? (
        <div className="text-center py-16 text-muted-foreground text-sm">Loading…</div>
      ) : students.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground text-sm">No students found in this class</div>
      ) : domains.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground text-sm">No assessment domains defined. Ask your administrator to add domains.</div>
      ) : (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">{students.length} students · {domains.length} domains · Click a student to enter ratings</p>
          <div className="rounded-lg border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40">
                  <TableHead className="w-10 text-center">Roll</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead>Domains Rated</TableHead>
                  <TableHead className="w-24 text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {students.map((s, i) => {
                  const rated = ratedCount(s.id);
                  const complete = rated >= domains.length;
                  return (
                    <TableRow key={s.id} className="cursor-pointer hover:bg-muted/20" onClick={() => setSelectedStudent(s)}>
                      <TableCell className="text-center text-muted-foreground text-sm">{s.classRollNo ?? i + 1}</TableCell>
                      <TableCell className="font-medium text-sm">{s.firstName} {s.lastName}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="w-32 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                            <div className="h-full bg-purple-500 rounded-full" style={{ width: `${(rated / domains.length) * 100}%` }} />
                          </div>
                          <span className="text-xs text-muted-foreground">{rated}/{domains.length}</span>
                          {complete && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="outline" size="sm" className="h-7 text-xs" onClick={e => { e.stopPropagation(); setSelectedStudent(s); }}>
                          Enter Ratings
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {selectedStudent && (
        <AssessmentDialog
          student={selectedStudent}
          examId={examId}
          domains={domains}
          currentEntries={entries.filter(e => e.studentId === selectedStudent.id)}
          currentMeta={getMeta(selectedStudent.id) ?? null}
          onClose={() => setSelectedStudent(null)}
          onSaved={() => { refetch(); setSelectedStudent(null); toast({ title: "Assessment saved" }); }}
        />
      )}
    </div>
  );
}

/* ── Assessment dialog (per student) ───────────────────────────── */
function AssessmentDialog({ student, examId, domains, currentEntries, currentMeta, onClose, onSaved }: {
  student: Student; examId: string; domains: Domain[];
  currentEntries: EntryRow[]; currentMeta: MetaRow | null;
  onClose: () => void; onSaved: () => void;
}) {
  const { toast } = useToast();
  const [ratings, setRatings] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    currentEntries.forEach(e => { map[e.domainId] = e.rating; });
    return map;
  });
  const [habits, setHabits] = useState<Record<string, string>>(() => currentMeta?.learningHabits ?? {});
  const [remarks, setRemarks] = useState(currentMeta?.teacherRemarks ?? "");
  const [attendance, setAttendance] = useState(currentMeta?.attendancePct != null ? String(currentMeta.attendancePct) : "");
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);

  const setRating  = (domainId: string, r: string) => setRatings(prev => ({ ...prev, [domainId]: r }));
  const clearRating = (domainId: string) => setRatings(prev => { const n = { ...prev }; delete n[domainId]; return n; });

  const generateRemarks = async () => {
    setGenerating(true);
    try {
      const result = await apiPost("/api/montessori/ai-remarks", {
        studentName: `${student.firstName} ${student.lastName}`,
        domains: domains.map(d => ({ name: d.name, rating: ratings[d.id] ?? null })),
        habits: DEFAULT_HABITS.map(h => ({ name: h, rating: habits[h] ?? null })),
        attendancePct: attendance ? Number(attendance) : null,
      });
      if (result.remark) setRemarks(result.remark);
      toast({ title: "AI remarks generated" });
    } catch (e: any) {
      toast({ title: "Generation failed", description: e.message, variant: "destructive" });
    }
    setGenerating(false);
  };

  const save = async () => {
    setSaving(true);
    try {
      await apiPost("/api/montessori/entries/save", {
        examId, studentId: student.id,
        ratings: domains.map(d => ({ domainId: d.id, rating: ratings[d.id] ?? null })),
      });
      await apiPost("/api/montessori/meta", {
        examId, studentId: student.id,
        teacherRemarks: remarks || null,
        learningHabits: habits,
        attendancePct: attendance ? Number(attendance) : null,
      });
      onSaved();
    } catch (e: any) { toast({ title: "Error", description: e.message, variant: "destructive" }); }
    setSaving(false);
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <User className="h-4 w-4 text-purple-600" />
            {student.firstName} {student.lastName}
            {student.admissionNo && <span className="text-xs font-normal text-muted-foreground">#{student.admissionNo}</span>}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-5">
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Attendance %</p>
            <Input className="h-8 text-sm w-32" type="number" min="0" max="100" value={attendance} onChange={e => setAttendance(e.target.value)} placeholder="e.g. 90" />
          </div>

          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Assessment Domains</p>
            <div className="space-y-2">
              {domains.map(d => (
                <div key={d.id} className="flex items-start gap-3 p-3 rounded-lg border bg-muted/10">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">{d.name}</p>
                    {d.skillsDescription && <p className="text-xs text-muted-foreground mt-0.5">{d.skillsDescription}</p>}
                  </div>
                  <div className="flex gap-1 flex-shrink-0 flex-wrap justify-end">
                    {RATINGS.map(r => (
                      <button
                        key={r}
                        onClick={() => ratings[d.id] === r ? clearRating(d.id) : setRating(d.id, r)}
                        className={`px-2.5 py-1 rounded-full border text-xs font-semibold transition-all ${ratings[d.id] === r ? RATING_COLORS[r] + " ring-2 ring-offset-1 ring-purple-400" : "bg-white text-gray-500 border-gray-200 hover:border-gray-400"}`}
                        title={RATING_LABELS[r]}
                      >{r}</button>
                    ))}
                    {ratings[d.id] && (
                      <span className={`px-2 py-1 rounded text-xs italic ${RATING_COLORS[ratings[d.id] as Rating]}`}>{RATING_LABELS[ratings[d.id] as Rating]}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Learning Habits</p>
            <div className="grid grid-cols-2 gap-2">
              {DEFAULT_HABITS.map(habit => (
                <div key={habit} className="flex items-center justify-between p-2.5 rounded-lg border bg-muted/10">
                  <span className="text-xs font-medium">{habit}</span>
                  <div className="flex gap-1">
                    {RATINGS.slice(0, 4).map(r => (
                      <button
                        key={r}
                        onClick={() => setHabits(h => habits[habit] === r ? (({ [habit]: _, ...rest }) => rest)(h) : { ...h, [habit]: r })}
                        className={`w-7 h-6 rounded text-xs font-semibold border transition-all ${habits[habit] === r ? RATING_COLORS[r] : "bg-white text-gray-400 border-gray-200 hover:border-gray-400"}`}
                      >{r}</button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Teacher Remarks</p>
              <Button variant="outline" size="sm" className="h-7 text-xs gap-1.5 border-purple-200 text-purple-700 hover:bg-purple-50" onClick={generateRemarks} disabled={generating}>
                <Sparkles className="h-3 w-3" />{generating ? "Generating…" : "Generate with AI"}
              </Button>
            </div>
            {generating && (
              <div className="flex items-center gap-2 text-xs text-purple-600 bg-purple-50 border border-purple-200 rounded-lg px-3 py-2 mb-2">
                <Sparkles className="h-3.5 w-3.5 animate-pulse" />AI is writing personalised remarks…
              </div>
            )}
            <Textarea rows={4} className="text-sm resize-none" value={remarks} onChange={e => setRemarks(e.target.value)}
              placeholder="Write your observations about this student, or click 'Generate with AI' to auto-generate…" />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" className="gap-1.5" onClick={save} disabled={saving}>
            <Save className="h-3.5 w-3.5" />{saving ? "Saving…" : "Save Assessment"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ── Report Cards tab ───────────────────────────────────────────── */
function ReportTab() {
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [examId, setExamId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [loaded, setLoaded] = useState(false);
  const { data: me } = useGetMe({ query: {} });

  const { data: classes = [] } = useGetTeacherClasses({ query: {} });
  const { data: allExams = [] } = useListExams({}, { query: {} });
  const { data: domains = [] } = useQuery<Domain[]>({ queryKey: ["montessori-domains"], queryFn: () => apiGet("/api/montessori/domains") });
  const { data: sections = [] } = useQuery<any[]>({
    queryKey: ["sections", classId],
    queryFn: () => apiGet(`/api/sections?classId=${classId}`),
    enabled: !!classId,
  });

  const classExams = useMemo(() => (allExams as any[]).filter(e => !e.classId || e.classId === classId), [allExams, classId]);

  const entryUrl = useMemo(() => {
    const p = new URLSearchParams({ examId, classId });
    if (sectionId) p.set("sectionId", sectionId);
    return `/api/montessori/entries?${p}`;
  }, [examId, classId, sectionId]);

  const { data: entryData, isLoading } = useQuery<{ students: Student[]; entries: EntryRow[]; metas: MetaRow[] }>({
    queryKey: ["montessori-entries", examId, classId, sectionId],
    queryFn: () => apiGet(entryUrl),
    enabled: loaded && !!examId && !!classId,
  });

  const students = entryData?.students ?? [];
  const student  = students.find(s => s.id === studentId) ?? null;
  const studentEntries = entryData?.entries.filter(e => e.studentId === studentId) ?? [];
  const studentMeta    = entryData?.metas.find(m => m.studentId === studentId) ?? null;
  const selectedExam   = (allExams as any[]).find(e => e.id === examId);
  const selectedClass  = (classes as any[]).find(c => c.id === classId);

  const schoolName    = (me as any)?.activeSchoolName    ?? "School Name";
  const schoolAddress = (me as any)?.activeSchoolAddress ?? "";
  const schoolPhone   = (me as any)?.activeSchoolPhone   ?? "";
  const schoolLogo    = (me as any)?.activeSchoolLogoUrl ?? "";

  const printCard = () => {
    if (!student || !selectedExam) return;
    const w = window.open("", "_blank");
    if (!w) return;

    const domainRows = domains.map(d => {
      const r = studentEntries.find(e => e.domainId === d.id)?.rating ?? "—";
      const label = RATING_LABELS[r as Rating] ?? "—";
      const bg = r === "A+" ? "#d1fae5" : r === "A" ? "#dbeafe" : r === "B+" ? "#cffafe" : r === "B" ? "#e0e7ff" : r === "C" ? "#fef9c3" : r === "D" ? "#fee2e2" : "#f3f4f6";
      const skills = d.skillsDescription ? `<div style="font-size:8px;color:#777;margin-top:1px">${d.skillsDescription}</div>` : "";
      return `<tr><td style="text-align:left;padding:5px 8px">${d.name}${skills}</td><td style="text-align:center;padding:5px 8px;background:${bg};font-weight:700;font-size:13px">${r}</td><td style="text-align:center;padding:5px 8px;color:#555;font-size:9px">${label}</td></tr>`;
    }).join("");

    const habitRows = DEFAULT_HABITS.map(h => {
      const r = (studentMeta?.learningHabits ?? {})[h] ?? "—";
      return `<tr><td style="padding:4px 8px">${h}</td><td style="text-align:center;padding:4px 8px;font-weight:700">${r}</td></tr>`;
    }).join("");

    const printDate = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
    const logoHtml = schoolLogo
      ? `<img src="${schoolLogo}" alt="logo" style="width:64px;height:64px;object-fit:contain;border-radius:4px;margin-right:14px;flex-shrink:0" />`
      : `<div style="width:56px;height:56px;border-radius:50%;border:2px solid #555;display:flex;align-items:center;justify-content:center;margin-right:14px;background:#f5f5f5;flex-shrink:0"><svg xmlns="http://www.w3.org/2000/svg" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#555" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 3 7l9 5 9-5-9-5z"/><path d="M3 17l9 5 9-5"/><path d="M3 12l9 5 9-5"/></svg></div>`;

    w.document.write(`<html><head><title>Montessori Report — ${student.firstName} ${student.lastName}</title>
    <style>
      *{box-sizing:border-box}body{font-family:Arial,Helvetica,sans-serif;margin:0;padding:28px 32px;font-size:11px;color:#111}
      .header{display:flex;align-items:center;justify-content:space-between;border-bottom:2.5px solid #222;padding-bottom:14px;margin-bottom:18px}
      .header-left{display:flex;align-items:center}.header-right{text-align:right}
      .school-name{font-size:18px;font-weight:800;color:#111;margin:0 0 3px;line-height:1.1}
      .school-sub{font-size:9.5px;color:#555;margin:1.5px 0}
      .doc-title{font-size:15px;font-weight:900;letter-spacing:0.5px;text-transform:uppercase;margin:0 0 4px;color:#111}
      .doc-meta{font-size:9.5px;color:#555;margin:2px 0}
      .info-table{width:100%;border-collapse:collapse;margin-bottom:16px}.info-table td{padding:4px 8px;font-size:10px;border:1px solid #ccc}
      .info-table .label{color:#555;width:120px;background:#fafafa}.info-table .value{font-weight:bold}
      table.domain{width:100%;border-collapse:collapse;margin-bottom:14px}
      table.domain th{background:#f0f0f0;padding:5px 8px;font-size:10px;font-weight:700;border:1px solid #bbb}
      table.domain td{border:1px solid #ccc;font-size:10px}
      .sec-title{font-size:10.5px;font-weight:700;margin:12px 0 5px;border-left:3px solid #7c3aed;padding-left:6px;text-transform:uppercase;letter-spacing:0.5px}
      .remarks{border:1px solid #ccc;padding:8px;min-height:40px;font-size:10px;margin-bottom:14px;border-radius:4px}
      .scale{display:flex;gap:8px;font-size:9px;margin-bottom:14px;flex-wrap:wrap}
      .scale-item{padding:2px 7px;border-radius:12px;border:1px solid #ccc;background:#f9f9f9}
      .sigs{display:flex;justify-content:space-between;margin-top:28px}
      .sig{text-align:center;width:30%}.sig-line{border-top:1px solid #333;margin-bottom:4px}.sig p{font-size:9px;color:#555;margin:0}
    </style></head><body>
    <div class="header">
      <div class="header-left">${logoHtml}<div><p class="school-name">${schoolName}</p>${schoolAddress ? `<p class="school-sub">📍 ${schoolAddress}</p>` : ""}${schoolPhone ? `<p class="school-sub">📞 ${schoolPhone}</p>` : ""}</div></div>
      <div class="header-right"><p class="doc-title">Montessori Assessment</p><p class="doc-meta">Term: <b>${selectedExam?.name ?? "—"}</b></p><p class="doc-meta">Printed on ${printDate}</p></div>
    </div>
    <table class="info-table">
      <tr><td class="label">Student Name</td><td class="value" colspan="3">${student.firstName} ${student.lastName}</td></tr>
      <tr><td class="label">Admission No.</td><td class="value">${student.admissionNo ?? "—"}</td><td class="label">Roll No.</td><td class="value">${student.classRollNo ?? "—"}</td></tr>
      <tr><td class="label">Class / Level</td><td class="value">${selectedClass?.name ?? "—"}</td><td class="label">Assessment Term</td><td class="value">${selectedExam?.name ?? "—"}</td></tr>
      ${studentMeta?.attendancePct != null ? `<tr><td class="label">Attendance</td><td class="value" colspan="3">${studentMeta.attendancePct}%</td></tr>` : ""}
    </table>
    <div class="sec-title">Assessment Domains</div>
    <table class="domain"><thead><tr><th style="text-align:left">Domain</th><th style="width:60px">Grade</th><th style="width:120px">Description</th></tr></thead><tbody>${domainRows}</tbody></table>
    <div class="scale">Rating Scale: ${RATINGS.map(r => `<span class="scale-item"><b>${r}</b> — ${RATING_LABELS[r]}</span>`).join("")}</div>
    <div class="sec-title">Learning Habits</div>
    <table class="domain" style="width:50%"><thead><tr><th style="text-align:left">Habit</th><th style="width:60px">Grade</th></tr></thead><tbody>${habitRows}</tbody></table>
    <div class="sec-title">Teacher's Remarks</div>
    <div class="remarks">${studentMeta?.teacherRemarks ?? "&nbsp;"}</div>
    <div class="sigs"><div class="sig"><div class="sig-line"></div><p>Class Teacher</p></div><div class="sig"><div class="sig-line"></div><p>Parent / Guardian</p></div><div class="sig"><div class="sig-line"></div><p>Principal</p></div></div>
    </body></html>`);
    w.document.close();
    w.print();
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex flex-wrap gap-3 items-end">
            <div>
              <label className="text-xs font-medium block mb-1">Class</label>
              <Select value={classId || "_"} onValueChange={v => { setClassId(v === "_" ? "" : v); setSectionId(""); setExamId(""); setStudentId(""); setLoaded(false); }}>
                <SelectTrigger className="h-8 text-sm w-40"><SelectValue placeholder="Select class" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_">Select class</SelectItem>
                  {(classes as any[]).map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium block mb-1">Section</label>
              <Select value={sectionId || "_"} onValueChange={v => { setSectionId(v === "_" ? "" : v); setStudentId(""); setLoaded(false); }} disabled={!classId}>
                <SelectTrigger className="h-8 text-sm w-36"><SelectValue placeholder="All sections" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_">All sections</SelectItem>
                  {sections.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium block mb-1">Exam / Term</label>
              <Select value={examId || "_"} onValueChange={v => { setExamId(v === "_" ? "" : v); setStudentId(""); setLoaded(false); }} disabled={!classId}>
                <SelectTrigger className="h-8 text-sm w-48"><SelectValue placeholder="Select exam" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_">Select exam</SelectItem>
                  {classExams.map((e: any) => <SelectItem key={e.id} value={e.id}>{e.name}{e.className ? ` — ${e.className}` : ""}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <Button size="sm" className="h-8 text-xs gap-1.5" disabled={!classId || !examId} onClick={() => setLoaded(true)}>
              <RefreshCw className="h-3.5 w-3.5" />Load
            </Button>
          </div>
        </CardContent>
      </Card>

      {loaded && !isLoading && students.length > 0 && (
        <div>
          <label className="text-xs font-medium block mb-1">Select Student</label>
          <Select value={studentId || "_"} onValueChange={v => setStudentId(v === "_" ? "" : v)}>
            <SelectTrigger className="h-8 text-sm w-72"><SelectValue placeholder="Select student" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="_">Select student</SelectItem>
              {students.map(s => <SelectItem key={s.id} value={s.id}>{s.firstName} {s.lastName}{s.admissionNo ? ` (#${s.admissionNo})` : ""}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      )}

      {student && selectedExam && (
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="font-semibold">{student.firstName} {student.lastName}</p>
                <p className="text-xs text-muted-foreground">{student.admissionNo ? `#${student.admissionNo} · ` : ""}{selectedExam?.name}</p>
              </div>
              <Button size="sm" className="gap-1.5 text-xs" onClick={printCard}>
                <Printer className="h-3.5 w-3.5" />Print Report Card
              </Button>
            </div>

            <div className="space-y-1">
              {domains.map(d => {
                const entry = studentEntries.find(e => e.domainId === d.id);
                const r = entry?.rating as Rating | undefined;
                return (
                  <div key={d.id} className="flex items-center justify-between py-2 border-b last:border-0">
                    <div>
                      <p className="text-sm font-medium">{d.name}</p>
                      {d.skillsDescription && <p className="text-xs text-muted-foreground">{d.skillsDescription}</p>}
                    </div>
                    {r ? (
                      <div className={`flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-semibold ${RATING_COLORS[r]}`}>
                        <span className="font-bold">{r}</span>
                        <span>{RATING_LABELS[r]}</span>
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">Not rated</span>
                    )}
                  </div>
                );
              })}
            </div>

            {studentMeta?.teacherRemarks && (
              <div className="mt-4 p-3 bg-muted/30 rounded-lg">
                <p className="text-xs font-semibold text-muted-foreground mb-1">Teacher's Remarks</p>
                <p className="text-sm">{studentMeta.teacherRemarks}</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {loaded && !isLoading && students.length === 0 && (
        <div className="text-center py-16 text-muted-foreground text-sm">No students found for the selected filters</div>
      )}
      {!loaded && (
        <div className="text-center py-16 text-muted-foreground text-sm">Select a class and exam, then click Load</div>
      )}
    </div>
  );
}
