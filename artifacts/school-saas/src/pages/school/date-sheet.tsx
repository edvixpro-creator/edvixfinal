import { useState, useMemo, useRef } from "react";
import {
  useListDateSheetEntries,
  getListDateSheetEntriesQueryKey,
  useCreateDateSheetEntry,
  useUpdateDateSheetEntry,
  useDeleteDateSheetEntry,
  useListClasses,
  getListClassesQueryKey,
  useListSubjects,
  getListSubjectsQueryKey,
  useListSections,
  getListSectionsQueryKey,
  useListExams,
  getListExamsQueryKey,
  useListTerms,
  getListTermsQueryKey,
  useGetMe,
  getGetMeQueryKey,
  useListStudents,
  getListStudentsQueryKey,
} from "@workspace/api-client-react";
import type { DateSheetEntry } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import {
  CalendarDays, Plus, Pencil, Trash2, Printer, Bell, ChevronDown,
  TriangleAlert, CheckCircle2, Clock, BookOpen, LayoutGrid, List,
  CalendarCheck, Zap, Send, TableIcon, X, RefreshCw, FileText,
  QrCode, Settings2, Users, Download, Eye, GraduationCap, Award, ToggleLeft, Hash,
} from "lucide-react";

// ─── Extended type with new server fields ────────────────────────────────────
type DSEntry = DateSheetEntry & {
  examId?: string | null;
  sectionId?: string | null;
  sectionName?: string | null;
  duration?: number | null;
  status?: "draft" | "published";
  publishedAt?: string | null;
  updatedAt?: string | null;
};

const EMPTY_FORM = {
  examId: "", examName: "", classId: "", className: "",
  classIds: [] as string[],
  sectionId: "", sectionName: "", subjectId: "", subjectName: "",
  examDate: "", startTime: "", endTime: "", duration: "",
  venue: "", syllabus: "", notes: "", status: "draft" as "draft" | "published",
};

// "Create New Datesheet" simple form — generates a full datesheet from school subjects
const EMPTY_DS = {
  classIds: [] as string[],  // empty = all classes
  title: "",            // datesheet / exam name
  startDate: "",        // first paper date
  startTime: "09:00",   // default start time
  endTime: "12:00",     // default end time
  interval: "1",        // days to advance between papers
  saturdayOff: "yes",   // skip Saturdays
  sundayOff: "yes",     // skip Sundays
  examCenter: "",       // venue
};

// ─── Time helpers ─────────────────────────────────────────────────────────────
function timeToMins(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}
function minsToTime(m: number): string {
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}
function timesOverlap(s1: string, e1: string, s2: string, e2: string): boolean {
  return timeToMins(s1) < timeToMins(e2) && timeToMins(s2) < timeToMins(e1);
}
function calcDuration(start: string, end: string): number {
  return Math.max(0, timeToMins(end) - timeToMins(start));
}
function fmtDate(d: string | Date): string {
  const dt = typeof d === "string" ? new Date(d) : d;
  return dt.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

// ─── Conflict detection ───────────────────────────────────────────────────────
function findConflicts(entries: DSEntry[]): Set<string> {
  const conflicted = new Set<string>();
  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      const a = entries[i], b = entries[j];
      if (!a.classId || !b.classId || a.classId !== b.classId) continue;
      if (a.examDate !== b.examDate) continue;
      if (!a.startTime || !a.endTime || !b.startTime || !b.endTime) continue;
      if (timesOverlap(a.startTime, a.endTime, b.startTime, b.endTime)) {
        conflicted.add(a.id);
        conflicted.add(b.id);
      }
    }
  }
  return conflicted;
}

// ─── Calendar helpers ─────────────────────────────────────────────────────────
function getDaysInMonth(year: number, month: number): Date[] {
  const days: Date[] = [];
  const d = new Date(year, month, 1);
  while (d.getMonth() === month) {
    days.push(new Date(d));
    d.setDate(d.getDate() + 1);
  }
  return days;
}

const STATUS_COLORS = ["bg-blue-500", "bg-purple-500", "bg-green-500", "bg-orange-500", "bg-pink-500", "bg-cyan-500"];

export default function DateSheetPage() {
  const qc = useQueryClient();
  const { toast } = useToast();

  // ── form/dialog state
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<DSEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DSEntry | null>(null);
  const [deleteGroupTarget, setDeleteGroupTarget] = useState<{ name: string; items: DSEntry[] } | null>(null);
  const [notifyOpen, setNotifyOpen] = useState(false);
  const [autoOpen, setAutoOpen] = useState(false);
  const [notifyEntry, setNotifyEntry] = useState<DSEntry | null>(null);
  const [notifyChannels, setNotifyChannels] = useState({ sms: true, whatsapp: false, email: false });
  const [form, setForm] = useState(EMPTY_FORM);

  // ── multi-class picker open state
  const [classPickerOpen, setClassPickerOpen] = useState(false);

  // ── auto-schedule form
  const [autoForm, setAutoForm] = useState({ classIds: [] as string[], dateFrom: "", dateTo: "", startTime: "09:00", duration: "90" });
  const [autoClassPickerOpen, setAutoClassPickerOpen] = useState(false);

  // ── create-new-datesheet (simple) form
  const [createDsOpen, setCreateDsOpen] = useState(false);
  const [dsClassPickerOpen, setDsClassPickerOpen] = useState(false);
  const [dsForm, setDsForm] = useState(EMPTY_DS);

  // ── filters
  const [search, setSearch] = useState("");
  const [filterTerm, setFilterTerm] = useState("_all_");
  const [filterClass, setFilterClass] = useState("_all_");
  const [filterStatus, setFilterStatus] = useState("_all_");
  const [filterDateFrom, setFilterDateFrom] = useState("");
  const [filterDateTo, setFilterDateTo] = useState("");

  // ── form-level term filter (filters exam dropdown in dialog)
  const [formTerm, setFormTerm] = useState("_all_");

  // ── view state
  const [activeTab, setActiveTab] = useState("datesheets");
  const [calMonth, setCalMonth] = useState(() => { const n = new Date(); return { year: n.getFullYear(), month: n.getMonth() }; });

  // ── Roll Number Slip state
  const [slipSubTab, setSlipSubTab] = useState<"generate" | "reports" | "settings">("generate");
  const [slipExam, setSlipExam] = useState("_all_");
  const [slipClass, setSlipClass] = useState("_all_");
  const [slipSection, setSlipSection] = useState("_all_");
  const [slipStudentSearch, setSlipStudentSearch] = useState("");
  const [slipGenerated, setSlipGenerated] = useState(false);
  const [slipSyllabusDraft, setSlipSyllabusDraft] = useState<Record<string, string>>({});
  const [savingSyllabus, setSavingSyllabus] = useState(false);
  const [slipSyllabusOpen, setSlipSyllabusOpen] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const slipGridRef = useRef<HTMLDivElement>(null);
  const [slipSettings, setSlipSettings] = useState({
    showPhoto: true, showSyllabus: true, showQr: true,
    showInstructions: true, rollFormat: "CLASS-ROLL",
    reportingTime: "08:30", examCenter: "", instructions: [
      "Bring your Roll Number Slip to the examination hall.",
      "Mobile phones and electronic devices are strictly prohibited.",
      "Students must wear school uniform.",
      "Arrive 15 minutes before the examination time.",
      "Only allowed stationery items are permitted.",
    ],
    showPrincipalSig: true,
    principalName: "",
    principalTitle: "Principal",
    showControllerSig: true,
    controllerName: "",
    controllerTitle: "Controller of Exams",
  });
  const [compOpen, setCompOpen] = useState(false);
  const [compReloading, setCompReloading] = useState(false);
  // Stack of entries deleted this session, so they can be restored ("Reload deleted subjects")
  const [deletedStack, setDeletedStack] = useState<DSEntry[]>([]);

  // ── bulk select
  const [selected, setSelected] = useState<Set<string>>(new Set());

  // ── data
  const { data: rawEntries = [], isLoading } = useListDateSheetEntries(undefined, {
    query: { queryKey: getListDateSheetEntriesQueryKey() },
  });
  const entries = rawEntries as DSEntry[];
  const { data: classes = [] } = useListClasses({ query: { queryKey: getListClassesQueryKey() } });
  const { data: subjects = [] } = useListSubjects({ query: { queryKey: getListSubjectsQueryKey() } });
  const { data: sections = [] } = useListSections(undefined, { query: { queryKey: getListSectionsQueryKey() } });
  const { data: exams = [] } = useListExams({}, { query: { queryKey: getListExamsQueryKey() } });
  const { data: terms = [] } = useListTerms({ query: { queryKey: getListTermsQueryKey() } });
  const { data: me } = useGetMe({ query: { queryKey: getGetMeQueryKey() } });
  const { data: rawStudents = [] } = useListStudents({}, { query: { queryKey: getListStudentsQueryKey({}) } });
  const students = rawStudents as any[];

  const create = useCreateDateSheetEntry();
  const update = useUpdateDateSheetEntry();
  const remove = useDeleteDateSheetEntry();

  function invalidate() {
    qc.invalidateQueries({ queryKey: getListDateSheetEntriesQueryKey() });
  }

  async function saveSlipSyllabus(entriesToSave: any[]) {
    setSavingSyllabus(true);
    try {
      const changed = entriesToSave.filter(
        (e) => (slipSyllabusDraft[e.id] ?? e.syllabus ?? "") !== (e.syllabus ?? ""),
      );
      for (const e of changed) {
        await update.mutateAsync({
          entryId: e.id,
          data: { examName: e.examName, examDate: e.examDate, syllabus: slipSyllabusDraft[e.id] || null } as never,
        });
      }
      invalidate();
      toast({ title: changed.length ? `Syllabus saved for ${changed.length} subject${changed.length !== 1 ? "s" : ""}` : "No changes to save" });
    } catch {
      toast({ title: "Failed to save syllabus", variant: "destructive" });
    } finally {
      setSavingSyllabus(false);
    }
  }

  function printSlipsOnly() {
    document.body.classList.add("printing-slips");
    window.print();
    document.body.classList.remove("printing-slips");
  }

  async function downloadPdf() {
    if (!slipGridRef.current) return;
    setPdfLoading(true);
    try {
      const html2canvas = (await import("html2canvas")).default;
      const { jsPDF } = await import("jspdf");
      const grid = slipGridRef.current;
      const canvas = await html2canvas(grid, { scale: 2, useCORS: true, backgroundColor: "#ffffff", logging: false });
      const imgData = canvas.toDataURL("image/jpeg", 0.92);
      const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const ratio = pageW / canvas.width;
      const scaledH = canvas.height * ratio;
      let y = 0;
      let page = 0;
      while (y < scaledH) {
        if (page > 0) pdf.addPage();
        pdf.addImage(imgData, "JPEG", 0, -y, pageW, scaledH);
        y += pageH;
        page++;
      }
      pdf.save("roll-number-slips.pdf");
    } catch {
      toast({ title: "Failed to generate PDF", variant: "destructive" });
    } finally {
      setPdfLoading(false);
    }
  }

  // ── conflicts
  const conflictIds = useMemo(() => findConflicts(entries), [entries]);

  // ── exams filtered by term (for form dialog dropdown)
  const termFilteredExams = useMemo(() =>
    formTerm === "_all_" ? exams : exams.filter((e) => (e as any).termId === formTerm),
    [exams, formTerm]
  );

  // ── filtered entries
  const filtered = useMemo(() => {
    // build a set of examIds that belong to selected term
    const termExamIds = filterTerm === "_all_"
      ? null
      : new Set(exams.filter((e) => (e as any).termId === filterTerm).map((e) => e.id));
    return entries.filter((e) => {
      if (search && !e.examName.toLowerCase().includes(search.toLowerCase()) &&
        !(e.className ?? "").toLowerCase().includes(search.toLowerCase()) &&
        !(e.subjectName ?? "").toLowerCase().includes(search.toLowerCase())) return false;
      if (termExamIds !== null && (!e.examId || !termExamIds.has(e.examId))) return false;
      if (filterClass !== "_all_" && e.classId !== filterClass) return false;
      if (filterStatus !== "_all_" && (e.status ?? "draft") !== filterStatus) return false;
      if (filterDateFrom && e.examDate < filterDateFrom) return false;
      if (filterDateTo && e.examDate > filterDateTo) return false;
      return true;
    });
  }, [entries, exams, search, filterTerm, filterClass, filterStatus, filterDateFrom, filterDateTo]);

  // ── stats
  const stats = useMemo(() => ({
    total: entries.length,
    published: entries.filter((e) => e.status === "published").length,
    drafts: entries.filter((e) => (e.status ?? "draft") === "draft").length,
    upcoming: entries.filter((e) => e.examDate >= new Date().toISOString().slice(0, 10)).length,
    conflicts: conflictIds.size,
  }), [entries, conflictIds]);

  // ── group entries into datesheets (one row per exam / series title)
  const datesheetGroups = useMemo(() => {
    const map = new Map<string, DSEntry[]>();
    for (const e of filtered) {
      const arr = map.get(e.examName) ?? [];
      arr.push(e);
      map.set(e.examName, arr);
    }
    const totalClasses = classes.length;
    return [...map.entries()]
      .map(([name, items]) => {
        const classIds = new Set(items.map((i) => i.classId).filter(Boolean));
        const classNames = [...new Set(items.map((i) => i.className).filter(Boolean))] as string[];
        const startDate = items.reduce((min, i) => (i.examDate < min ? i.examDate : min), items[0].examDate);
        const allPublished = items.every((i) => i.status === "published");
        const classesLabel = totalClasses > 0 && classIds.size >= totalClasses
          ? "ALL"
          : classNames.length ? classNames.join(", ") : "—";
        return { name, items, classesLabel, startDate, allPublished, count: items.length };
      })
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
  }, [filtered, classes]);

  // ── sections filtered by class
  const filteredSections = useMemo(() =>
    form.classId ? sections.filter((s) => s.classId === form.classId) : sections,
    [sections, form.classId]
  );

  // ── calendar entries map
  const calEntryMap = useMemo(() => {
    const map: Record<string, DSEntry[]> = {};
    for (const e of entries) {
      if (!map[e.examDate]) map[e.examDate] = [];
      map[e.examDate].push(e);
    }
    return map;
  }, [entries]);

  // ── by-class grouping
  const byClass = useMemo(() => {
    const map: Record<string, { name: string; entries: DSEntry[] }> = {};
    for (const e of filtered) {
      const key = e.classId ?? "_none_";
      if (!map[key]) map[key] = { name: e.className ?? "Unassigned", entries: [] };
      map[key].entries.push(e);
    }
    return Object.values(map).sort((a, b) => a.name.localeCompare(b.name));
  }, [filtered]);

  // ── dialog helpers
  function openNew() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormTerm("_all_");
    setClassPickerOpen(false);
    setOpen(true);
  }
  function openEdit(e: DSEntry) {
    setEditing(e);
    setClassPickerOpen(false);
    setForm({
      examId: e.examId ?? "",
      examName: e.examName,
      classId: e.classId ?? "",
      className: e.className ?? "",
      classIds: [],
      sectionId: e.sectionId ?? "",
      sectionName: e.sectionName ?? "",
      subjectId: e.subjectId ?? "",
      subjectName: e.subjectName ?? "",
      examDate: e.examDate,
      startTime: e.startTime ?? "",
      endTime: e.endTime ?? "",
      duration: e.duration ? String(e.duration) : "",
      venue: e.venue ?? "",
      syllabus: e.syllabus ?? "",
      notes: e.notes ?? "",
      status: e.status ?? "draft",
    });
    setOpen(true);
  }

  function handleExamSelect(examId: string) {
    if (examId === "_none_") { setForm((f) => ({ ...f, examId: "", examName: "" })); return; }
    const ex = exams.find((e) => e.id === examId);
    setForm((f) => ({ ...f, examId: examId, examName: ex?.name ?? "" }));
  }
  function handleClassChange(classId: string) {
    if (classId === "_none_") { setForm((f) => ({ ...f, classId: "", className: "", sectionId: "", sectionName: "" })); return; }
    const cls = classes.find((c) => c.id === classId);
    setForm((f) => ({ ...f, classId, className: cls?.name ?? "", sectionId: "", sectionName: "" }));
  }
  function handleSectionChange(sectionId: string) {
    if (sectionId === "_none_") { setForm((f) => ({ ...f, sectionId: "", sectionName: "" })); return; }
    const sec = sections.find((s) => s.id === sectionId);
    setForm((f) => ({ ...f, sectionId, sectionName: sec?.name ?? "" }));
  }
  function handleSubjectChange(subjectId: string) {
    if (subjectId === "_none_") { setForm((f) => ({ ...f, subjectId: "", subjectName: "" })); return; }
    const sub = subjects.find((s) => s.id === subjectId);
    setForm((f) => ({ ...f, subjectId, subjectName: sub?.name ?? "" }));
  }
  function handleTimeChange(field: "startTime" | "endTime", val: string) {
    setForm((f) => {
      const next = { ...f, [field]: val };
      if (next.startTime && next.endTime) {
        next.duration = String(calcDuration(next.startTime, next.endTime));
      }
      return next;
    });
  }

  async function handleSave() {
    if (!form.examName.trim()) { toast({ title: "Exam name is required", variant: "destructive" }); return; }
    if (!form.examDate) { toast({ title: "Exam date is required", variant: "destructive" }); return; }
    const basePayload = {
      examName: form.examName,
      examId: form.examId || null,
      sectionId: form.sectionId || null,
      sectionName: form.sectionName || null,
      subjectId: form.subjectId || null,
      subjectName: form.subjectName || null,
      examDate: form.examDate,
      startTime: form.startTime || null,
      endTime: form.endTime || null,
      duration: form.duration ? parseInt(form.duration) : null,
      venue: form.venue || null,
      syllabus: form.syllabus || null,
      notes: form.notes || null,
      status: form.status,
    };
    try {
      if (editing) {
        const payload = { ...basePayload, classId: form.classId || null, className: form.className || null } as Parameters<typeof update.mutateAsync>[0]["data"];
        await update.mutateAsync({ entryId: editing.id, data: payload as never });
        toast({ title: "Entry updated" });
      } else if (form.classIds.length > 1) {
        // Create one entry per selected class
        for (const cid of form.classIds) {
          const cls = classes.find((c) => c.id === cid);
          await create.mutateAsync({ data: { ...basePayload, classId: cid, className: cls?.name ?? null } as never });
        }
        toast({ title: `${form.classIds.length} entries added (one per class)` });
      } else {
        const classId = form.classIds[0] ?? form.classId ?? null;
        const cls = form.classIds[0] ? classes.find((c) => c.id === form.classIds[0]) : null;
        const className = cls?.name ?? form.className ?? null;
        await create.mutateAsync({ data: { ...basePayload, classId, className } as never });
        toast({ title: "Entry added" });
      }
      invalidate();
      setOpen(false);
    } catch {
      toast({ title: "Failed to save entry", variant: "destructive" });
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    const removed = deleteTarget;
    try {
      await remove.mutateAsync({ entryId: removed.id });
      // Remember the deleted entry so it can be restored via "Reload deleted subjects"
      setDeletedStack((s) => [removed, ...s.filter((d) => d.id !== removed.id)]);
      invalidate();
      toast({ title: "Entry deleted" });
    } catch {
      toast({ title: "Failed to delete", variant: "destructive" });
    } finally {
      setDeleteTarget(null);
    }
  }

  async function handleDeleteGroup() {
    if (!deleteGroupTarget) return;
    const { name, items } = deleteGroupTarget;
    // Delete every paper independently so one failure doesn't abort the rest.
    const results = await Promise.allSettled(items.map((it) => remove.mutateAsync({ entryId: it.id })));
    const deleted = items.filter((_, i) => results[i].status === "fulfilled");
    const failed = items.length - deleted.length;
    if (deleted.length) {
      setDeletedStack((s) => [...deleted, ...s.filter((d) => !deleted.some((i) => i.id === d.id))]);
    }
    invalidate();
    if (failed === 0) {
      toast({ title: "Datesheet deleted", description: `Removed "${name}" (${deleted.length} papers).` });
    } else {
      toast({
        title: "Partly deleted",
        description: `Removed ${deleted.length} of ${items.length} papers from "${name}"; ${failed} failed.`,
        variant: "destructive",
      });
    }
    setDeleteGroupTarget(null);
  }

  async function handleRestoreDeleted() {
    if (deletedStack.length === 0) {
      toast({ title: "Nothing to restore", description: "No deleted entries from this session." });
      return;
    }
    setCompReloading(true);
    const toRestore = deletedStack;
    try {
      for (const e of toRestore) {
        const payload = {
          examName: e.examName,
          examId: e.examId ?? null,
          classId: e.classId ?? null,
          className: e.className ?? null,
          sectionId: e.sectionId ?? null,
          sectionName: e.sectionName ?? null,
          subjectId: e.subjectId ?? null,
          subjectName: e.subjectName ?? null,
          examDate: e.examDate,
          startTime: e.startTime ?? null,
          endTime: e.endTime ?? null,
          duration: e.duration ?? null,
          venue: e.venue ?? null,
          notes: e.notes ?? null,
          status: e.status ?? "draft",
        };
        await create.mutateAsync({ data: payload as never });
      }
      setDeletedStack([]);
      invalidate();
      const n = toRestore.length;
      toast({ title: `Restored ${n} deleted ${n === 1 ? "entry" : "entries"}` });
    } catch {
      toast({ title: "Failed to restore deleted entries", variant: "destructive" });
    } finally {
      setCompReloading(false);
    }
  }

  async function toggleStatus(e: DSEntry) {
    const newStatus = (e.status ?? "draft") === "draft" ? "published" : "draft";
    try {
      await update.mutateAsync({ entryId: e.id, data: { ...e, status: newStatus } as never });
      invalidate();
      toast({ title: newStatus === "published" ? "Entry published" : "Reverted to draft" });
    } catch {
      toast({ title: "Failed to update status", variant: "destructive" });
    }
  }

  async function toggleGroupStatus(name: string, items: DSEntry[]) {
    if (!items.length) return;
    // If every paper is already published, revert the whole datesheet to draft; otherwise publish all.
    const status: "draft" | "published" = items.every((i) => i.status === "published") ? "draft" : "published";
    const results = await Promise.allSettled(
      items.map((it) => update.mutateAsync({ entryId: it.id, data: { ...it, status } as never }))
    );
    const ok = results.filter((r) => r.status === "fulfilled").length;
    const failed = items.length - ok;
    invalidate();
    if (failed === 0) {
      toast({
        title: status === "published" ? "Datesheet published" : "Reverted to draft",
        description: `${ok} paper${ok === 1 ? "" : "s"} in "${name}" set to ${status}.`,
      });
    } else {
      toast({
        title: "Partly updated",
        description: `${ok} of ${items.length} papers in "${name}" set to ${status}; ${failed} failed.`,
        variant: "destructive",
      });
    }
  }

  async function handleBulkPublish(status: "draft" | "published") {
    const ids = [...selected];
    if (!ids.length) return;
    try {
      await Promise.all(ids.map((id) => {
        const e = entries.find((x) => x.id === id);
        if (!e) return Promise.resolve();
        return update.mutateAsync({ entryId: id, data: { ...e, status } as never });
      }));
      invalidate();
      setSelected(new Set());
      toast({ title: `${ids.length} entries ${status === "published" ? "published" : "reverted to draft"}` });
    } catch {
      toast({ title: "Bulk update failed", variant: "destructive" });
    }
  }

  function handleSelectAll(checked: boolean) {
    setSelected(checked ? new Set(filtered.map((e) => e.id)) : new Set());
  }

  function handleNotify(e: DSEntry) {
    setNotifyEntry(e);
    setNotifyOpen(true);
  }

  function sendNotification() {
    const channels = Object.entries(notifyChannels).filter(([, v]) => v).map(([k]) => k.toUpperCase());
    toast({ title: `Notification queued via ${channels.join(", ")} (mock)`, description: `For: ${notifyEntry?.examName}` });
    setNotifyOpen(false);
  }

  async function handleAutoSchedule() {
    if (!autoForm.classIds.length || !autoForm.dateFrom || !autoForm.dateTo) {
      toast({ title: "Select at least one class and a date range", variant: "destructive" }); return;
    }
    const startMins = timeToMins(autoForm.startTime);
    const dur = parseInt(autoForm.duration) || 90;
    const allSubjects = subjects.filter(() => true);
    const days: string[] = [];
    const cursor = new Date(autoForm.dateFrom);
    const endDate = new Date(autoForm.dateTo);
    while (cursor <= endDate) {
      const dow = cursor.getDay();
      if (dow !== 0 && dow !== 6) days.push(cursor.toISOString().slice(0, 10));
      cursor.setDate(cursor.getDate() + 1);
    }
    if (!days.length || !allSubjects.length) {
      toast({ title: "No working days or subjects found", variant: "destructive" }); return;
    }
    const toCreate = autoForm.classIds.flatMap((cid) => {
      const cls = classes.find((c) => c.id === cid);
      return days.slice(0, allSubjects.length).map((date, i) => ({
        examName: `Auto-Scheduled Exam`,
        examId: null, classId: cid, className: cls?.name ?? null,
        sectionId: null, sectionName: null,
        subjectId: allSubjects[i].id, subjectName: allSubjects[i].name,
        examDate: date,
        startTime: minsToTime(startMins),
        endTime: minsToTime(startMins + dur),
        duration: dur, venue: null, notes: "Auto-generated (draft)", status: "draft" as const,
      }));
    });
    try {
      for (const payload of toCreate) {
        await create.mutateAsync({ data: payload as never });
      }
      invalidate();
      setAutoOpen(false);
      toast({ title: `${toCreate.length} exam slots auto-scheduled as drafts (${autoForm.classIds.length} class${autoForm.classIds.length > 1 ? "es" : ""})` });
    } catch {
      toast({ title: "Auto-schedule failed", variant: "destructive" });
    }
  }

  function openCreateDatesheet() {
    const sName = (me as any)?.activeSchoolName ?? "";
    const sAddr = (me as any)?.activeSchoolAddress ?? "";
    const center = [sName, sAddr].filter(Boolean).join(", ");
    setDsForm({ ...EMPTY_DS, examCenter: center });
    setDsClassPickerOpen(false);
    setCreateDsOpen(true);
  }

  async function handleCreateDatesheet() {
    if (!dsForm.title.trim()) { toast({ title: "Datesheet title is required", variant: "destructive" }); return; }
    if (!dsForm.startDate) { toast({ title: "Exam start date is required", variant: "destructive" }); return; }
    if (dsForm.startTime && dsForm.endTime && timeToMins(dsForm.endTime) <= timeToMins(dsForm.startTime)) {
      toast({ title: "End time must be after start time", variant: "destructive" }); return;
    }
    if (!subjects.length) { toast({ title: "No subjects found", description: "Add subjects first to build a datesheet.", variant: "destructive" }); return; }

    const interval = Math.max(1, parseInt(dsForm.interval) || 1);
    const satOff = dsForm.saturdayOff === "yes";
    const sunOff = dsForm.sundayOff === "yes";
    const isOffDay = (d: Date) => (satOff && d.getDay() === 6) || (sunOff && d.getDay() === 0);
    // Timezone-safe local YYYY-MM-DD (avoid toISOString which shifts the day in non-UTC zones)
    const localDateStr = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

    // Target classes: the selected ones, or all classes when none are chosen
    const targetClasses = dsForm.classIds.length
      ? classes.filter((c) => dsForm.classIds.includes(c.id))
      : classes;
    if (!targetClasses.length) { toast({ title: "No classes found", variant: "destructive" }); return; }

    // Build a date for each subject (sequential, skipping off days, spaced by interval)
    const paperDates: string[] = [];
    const cursor = new Date(dsForm.startDate + "T00:00:00");
    for (let i = 0; i < subjects.length; i++) {
      while (isOffDay(cursor)) cursor.setDate(cursor.getDate() + 1);
      paperDates.push(localDateStr(cursor));
      cursor.setDate(cursor.getDate() + interval);
    }

    const toCreate = targetClasses.flatMap((cls) =>
      subjects.map((sub, i) => ({
        examName: dsForm.title.trim(),
        examId: null,
        classId: cls.id,
        className: cls.name,
        sectionId: null, sectionName: null,
        subjectId: sub.id, subjectName: sub.name,
        examDate: paperDates[i],
        startTime: dsForm.startTime || null,
        endTime: dsForm.endTime || null,
        duration: (dsForm.startTime && dsForm.endTime) ? calcDuration(dsForm.startTime, dsForm.endTime) : null,
        venue: dsForm.examCenter || null,
        notes: null,
        status: "draft" as const,
      }))
    );

    try {
      for (const payload of toCreate) {
        await create.mutateAsync({ data: payload as never });
      }
      invalidate();
      setCreateDsOpen(false);
      toast({
        title: "Datesheet created",
        description: `${toCreate.length} papers added across ${targetClasses.length} class${targetClasses.length > 1 ? "es" : ""} (draft).`,
      });
    } catch {
      toast({ title: "Failed to create datesheet", variant: "destructive" });
    }
  }

  function handlePrint() { window.print(); }

  // ── Calendar nav helpers
  function prevMonth() {
    setCalMonth((c) => c.month === 0 ? { year: c.year - 1, month: 11 } : { ...c, month: c.month - 1 });
  }
  function nextMonth() {
    setCalMonth((c) => c.month === 11 ? { year: c.year + 1, month: 0 } : { ...c, month: c.month + 1 });
  }
  const calDays = getDaysInMonth(calMonth.year, calMonth.month);
  const calMonthName = new Date(calMonth.year, calMonth.month, 1)
    .toLocaleDateString("en-US", { month: "long", year: "numeric" });

  // ── unique exam names for coloring
  const examColorMap = useMemo(() => {
    const names = [...new Set(entries.map((e) => e.examName))];
    return Object.fromEntries(names.map((n, i) => [n, STATUS_COLORS[i % STATUS_COLORS.length]]));
  }, [entries]);

  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-5 print:space-y-3">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <CalendarDays className="text-[#1e3a5f]" size={24} />
            Date Sheet
          </h1>
          <p className="text-muted-foreground text-sm">Examination schedule management • Draft → Publish workflow</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {selected.size > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  {selected.size} selected <ChevronDown size={14} className="ml-1" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onClick={() => handleBulkPublish("published")}>
                  <CheckCircle2 size={14} className="mr-2 text-green-600" /> Publish All
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleBulkPublish("draft")}>
                  <Clock size={14} className="mr-2 text-orange-500" /> Revert to Draft
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => setSelected(new Set())}>Clear selection</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <Button variant="outline" size="sm" onClick={() => setCompOpen(true)}>
            <TableIcon size={14} className="mr-1 text-[#1e3a5f]" /> School Date Sheet
          </Button>
          <Button size="sm" onClick={openCreateDatesheet} className="bg-green-600 hover:bg-green-700 text-white">
            <CalendarCheck size={14} className="mr-1" /> Create Datesheet
          </Button>
        </div>
      </div>

      {/* Print header (only visible on print) */}
      <div className="hidden print:block text-center border-b pb-3 mb-4">
        <h1 className="text-2xl font-bold">Date Sheet / Examination Schedule</h1>
        <p className="text-sm text-gray-500">Printed on {new Date().toLocaleDateString()}</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 print:grid-cols-5 print:gap-2">
        {[
          { label: "Total Entries", value: stats.total, icon: <CalendarDays size={16} />, color: "text-[#1e3a5f]" },
          { label: "Published", value: stats.published, icon: <CheckCircle2 size={16} />, color: "text-green-600" },
          { label: "Drafts", value: stats.drafts, icon: <Clock size={16} />, color: "text-orange-500" },
          { label: "Upcoming", value: stats.upcoming, icon: <CalendarCheck size={16} />, color: "text-blue-600" },
          { label: "Conflicts", value: stats.conflicts, icon: <TriangleAlert size={16} />, color: stats.conflicts > 0 ? "text-red-600" : "text-muted-foreground" },
        ].map((s) => (
          <Card key={s.label} className="print:shadow-none print:border">
            <CardHeader className="pb-1 pt-3 px-4">
              <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1">
                <span className={s.color}>{s.icon}</span>{s.label}
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-3">
              <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 print:hidden">
        <Input
          placeholder="Search exam, class, subject..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-64 h-8 text-sm"
        />
        <Select value={filterTerm} onValueChange={setFilterTerm}>
          <SelectTrigger className="w-40 h-8 text-sm"><SelectValue placeholder="All Terms" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="_all_">All Terms</SelectItem>
            {terms.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterClass} onValueChange={setFilterClass}>
          <SelectTrigger className="w-40 h-8 text-sm"><SelectValue placeholder="All Classes" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="_all_">All Classes</SelectItem>
            {classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-36 h-8 text-sm"><SelectValue placeholder="All Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="_all_">All Status</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="published">Published</SelectItem>
          </SelectContent>
        </Select>
        <Input type="date" value={filterDateFrom} onChange={(e) => setFilterDateFrom(e.target.value)} className="w-36 h-8 text-sm" placeholder="From date" />
        <Input type="date" value={filterDateTo} onChange={(e) => setFilterDateTo(e.target.value)} className="w-36 h-8 text-sm" placeholder="To date" />
        {(search || filterTerm !== "_all_" || filterClass !== "_all_" || filterStatus !== "_all_" || filterDateFrom || filterDateTo) && (
          <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => {
            setSearch(""); setFilterTerm("_all_"); setFilterClass("_all_"); setFilterStatus("_all_"); setFilterDateFrom(""); setFilterDateTo("");
          }}>Clear filters</Button>
        )}
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="print:block">
        <TabsList className="print:hidden">
          <TabsTrigger value="datesheets" className="flex items-center gap-1"><CalendarCheck size={14} />Datesheets</TabsTrigger>
          <TabsTrigger value="schedule" className="flex items-center gap-1"><List size={14} />Schedule</TabsTrigger>
          <TabsTrigger value="calendar" className="flex items-center gap-1"><LayoutGrid size={14} />Calendar</TabsTrigger>
          <TabsTrigger value="byclass" className="flex items-center gap-1"><BookOpen size={14} />By Class</TabsTrigger>
          <TabsTrigger value="examslips" className="flex items-center gap-1"><FileText size={14} />Exam Slips</TabsTrigger>
        </TabsList>

        {/* ── Datesheets Tab (grouped — one row per datesheet) ─────────────── */}
        <TabsContent value="datesheets" className="mt-3">
          <Card className="print:shadow-none">
            <CardContent className="p-0">
              {isLoading ? (
                <div className="p-6 space-y-2">
                  {[1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}
                </div>
              ) : datesheetGroups.length === 0 ? (
                <div className="p-12 text-center">
                  <CalendarCheck className="mx-auto mb-3 text-muted-foreground" size={40} />
                  <p className="text-muted-foreground font-medium">No datesheets yet</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    {entries.length === 0 ? 'Click "Create Datesheet" to build one.' : "Try adjusting your filters."}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="bg-[#1e3a5f] text-white w-12">Sr.</TableHead>
                        <TableHead className="bg-[#1e3a5f] text-white">Classes</TableHead>
                        <TableHead className="bg-[#1e3a5f] text-white">Datesheet</TableHead>
                        <TableHead className="bg-[#1e3a5f] text-white">Start Date</TableHead>
                        <TableHead className="bg-[#1e3a5f] text-white">Status</TableHead>
                        <TableHead className="bg-[#1e3a5f] text-white">Options</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {datesheetGroups.map((g, idx) => (
                        <TableRow key={g.name}>
                          <TableCell>{idx + 1}</TableCell>
                          <TableCell className="font-medium">{g.classesLabel}</TableCell>
                          <TableCell>
                            {g.name}{" "}
                            <span className="text-muted-foreground text-xs">({g.count} {g.count === 1 ? "paper" : "papers"})</span>
                          </TableCell>
                          <TableCell className="whitespace-nowrap">{fmtDate(g.startDate)}</TableCell>
                          <TableCell>
                            <Badge
                              variant={g.allPublished ? "default" : "outline"}
                              className={`cursor-pointer select-none ${g.allPublished ? "bg-green-600 hover:bg-green-700 text-white text-xs" : "text-orange-600 border-orange-300 hover:bg-orange-50 text-xs"}`}
                              title={g.allPublished ? "Click to revert all papers to draft" : "Click to publish all papers"}
                              onClick={() => toggleGroupStatus(g.name, g.items)}
                            >
                              {g.allPublished ? "Published" : "Draft"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost" size="icon" className={`h-7 w-7 ${g.allPublished ? "text-orange-500 hover:text-orange-700" : "text-green-600 hover:text-green-800"}`}
                                onClick={() => toggleGroupStatus(g.name, g.items)}
                                title={g.allPublished ? "Unpublish all papers" : "Publish all papers"}
                              >
                                {g.allPublished ? <Clock size={14} /> : <CheckCircle2 size={14} />}
                              </Button>
                              <Button
                                variant="ghost" size="icon" className="h-7 w-7 text-orange-500 hover:text-orange-700"
                                onClick={() => { setSearch(g.name); setActiveTab("schedule"); }}
                                title="View / edit the exam schedule for this datesheet"
                              >
                                <CalendarCheck size={14} />
                              </Button>
                              <Button
                                variant="ghost" size="icon" className="h-7 w-7 text-destructive"
                                title="Delete datesheet"
                                onClick={() => setDeleteGroupTarget({ name: g.name, items: g.items })}
                              >
                                <Trash2 size={14} />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Schedule Tab ─────────────────────────────────────────────────── */}
        <TabsContent value="schedule" className="mt-3">
          <Card className="print:shadow-none">
            <CardContent className="p-0">
              {isLoading ? (
                <div className="p-6 space-y-2">
                  {[1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}
                </div>
              ) : filtered.length === 0 ? (
                <div className="p-12 text-center">
                  <CalendarDays className="mx-auto mb-3 text-muted-foreground" size={40} />
                  <p className="text-muted-foreground font-medium">No date sheet entries found</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    {entries.length === 0 ? 'Click "Add Entry" to get started.' : "Try adjusting your filters."}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="bg-[#1e3a5f] text-white w-10 print:hidden">
                          <Checkbox
                            checked={selected.size === filtered.length && filtered.length > 0}
                            onCheckedChange={handleSelectAll}
                            className="border-white"
                          />
                        </TableHead>
                        <TableHead className="bg-[#1e3a5f] text-white">Exam / Series</TableHead>
                        <TableHead className="bg-[#1e3a5f] text-white">Class / Section</TableHead>
                        <TableHead className="bg-[#1e3a5f] text-white">Subject</TableHead>
                        <TableHead className="bg-[#1e3a5f] text-white">Date</TableHead>
                        <TableHead className="bg-[#1e3a5f] text-white">Time</TableHead>
                        <TableHead className="bg-[#1e3a5f] text-white">Dur.</TableHead>
                        <TableHead className="bg-[#1e3a5f] text-white">Venue</TableHead>
                        <TableHead className="bg-[#1e3a5f] text-white">Status</TableHead>
                        <TableHead className="bg-[#1e3a5f] text-white print:hidden">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filtered.map((e) => {
                        const isConflict = conflictIds.has(e.id);
                        const isPublished = e.status === "published";
                        return (
                          <TableRow key={e.id} className={isConflict ? "bg-red-50" : undefined}>
                            <TableCell className="print:hidden">
                              <Checkbox
                                checked={selected.has(e.id)}
                                onCheckedChange={(c) => {
                                  setSelected((s) => { const ns = new Set(s); c ? ns.add(e.id) : ns.delete(e.id); return ns; });
                                }}
                              />
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                {isConflict && <TriangleAlert size={14} className="text-red-500 shrink-0" />}
                                <span className="font-medium">{e.examName}</span>
                              </div>
                            </TableCell>
                            <TableCell>
                              {e.className
                                ? <span>{e.className}{e.sectionName ? <span className="text-muted-foreground"> / {e.sectionName}</span> : null}</span>
                                : <span className="text-muted-foreground">—</span>}
                            </TableCell>
                            <TableCell>{e.subjectName ?? <span className="text-muted-foreground">—</span>}</TableCell>
                            <TableCell className="whitespace-nowrap">{fmtDate(e.examDate)}</TableCell>
                            <TableCell className="whitespace-nowrap text-sm">
                              {e.startTime && e.endTime
                                ? `${e.startTime} – ${e.endTime}`
                                : e.startTime ?? <span className="text-muted-foreground">—</span>}
                            </TableCell>
                            <TableCell className="text-sm">
                              {e.duration ? `${e.duration}m` : (e.startTime && e.endTime ? `${calcDuration(e.startTime, e.endTime)}m` : <span className="text-muted-foreground">—</span>)}
                            </TableCell>
                            <TableCell>{e.venue ?? <span className="text-muted-foreground">—</span>}</TableCell>
                            <TableCell>
                              <Badge
                                variant={isPublished ? "default" : "outline"}
                                className={isPublished ? "bg-green-600 text-white text-xs" : "text-orange-600 border-orange-300 text-xs"}
                              >
                                {isPublished ? "Published" : "Draft"}
                              </Badge>
                            </TableCell>
                            <TableCell className="print:hidden">
                              <div className="flex gap-0.5">
                                <Button
                                  variant="ghost" size="icon" className="h-7 w-7"
                                  title={isPublished ? "Revert to Draft" : "Publish"}
                                  onClick={() => toggleStatus(e)}
                                >
                                  {isPublished
                                    ? <Clock size={13} className="text-orange-500" />
                                    : <CheckCircle2 size={13} className="text-green-600" />}
                                </Button>
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleNotify(e)} title="Send notification">
                                  <Bell size={13} />
                                </Button>
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(e)} title="Edit">
                                  <Pencil size={13} />
                                </Button>
                                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeleteTarget(e)} title="Delete">
                                  <Trash2 size={13} />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Conflict warning */}
          {conflictIds.size > 0 && (
            <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2 print:hidden">
              <TriangleAlert size={15} />
              <span><strong>{conflictIds.size} entries</strong> have scheduling conflicts — same class, same date, overlapping time slots.</span>
            </div>
          )}
        </TabsContent>

        {/* ── Calendar Tab ─────────────────────────────────────────────────── */}
        <TabsContent value="calendar" className="mt-3">
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">{calMonthName}</CardTitle>
                <div className="flex gap-1">
                  <Button variant="outline" size="sm" onClick={prevMonth}>‹</Button>
                  <Button variant="outline" size="sm" onClick={() => setCalMonth({ year: new Date().getFullYear(), month: new Date().getMonth() })}>Today</Button>
                  <Button variant="outline" size="sm" onClick={nextMonth}>›</Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-muted-foreground mb-2">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d}>{d}</div>)}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {/* Empty leading cells */}
                {Array.from({ length: calDays[0].getDay() }).map((_, i) => <div key={`pre-${i}`} />)}
                {calDays.map((day) => {
                  const key = day.toISOString().slice(0, 10);
                  const dayEntries = calEntryMap[key] ?? [];
                  const isToday = key === new Date().toISOString().slice(0, 10);
                  return (
                    <div key={key} className={`min-h-[64px] border rounded p-1 text-xs ${isToday ? "border-[#1e3a5f] bg-blue-50" : "border-border"}`}>
                      <div className={`font-semibold mb-1 ${isToday ? "text-[#1e3a5f]" : ""}`}>{day.getDate()}</div>
                      <div className="space-y-0.5">
                        {dayEntries.slice(0, 3).map((e) => (
                          <div
                            key={e.id}
                            className={`truncate rounded px-1 text-white text-[10px] cursor-pointer ${examColorMap[e.examName] ?? "bg-blue-500"} ${conflictIds.has(e.id) ? "ring-1 ring-red-500" : ""}`}
                            title={`${e.examName} — ${e.className ?? ""} — ${e.subjectName ?? ""} — ${e.startTime ?? ""}`}
                            onClick={() => openEdit(e)}
                          >
                            {e.subjectName ?? e.examName}
                          </div>
                        ))}
                        {dayEntries.length > 3 && (
                          <div className="text-muted-foreground text-[10px]">+{dayEntries.length - 3} more</div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              {/* Legend */}
              {Object.keys(examColorMap).length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  {Object.entries(examColorMap).map(([name, color]) => (
                    <span key={name} className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-white ${color}`}>{name}</span>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── By Class Tab ─────────────────────────────────────────────────── */}
        <TabsContent value="byclass" className="mt-3">
          {byClass.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground">No entries match your filters.</div>
          ) : (
            <div className="space-y-4">
              {byClass.map((group) => (
                <Card key={group.name}>
                  <CardHeader className="pb-2 pt-3 px-4">
                    <CardTitle className="text-sm font-semibold flex items-center gap-2">
                      <BookOpen size={14} className="text-[#1e3a5f]" />
                      {group.name}
                      <Badge variant="outline" className="ml-1 text-xs">{group.entries.length} exam{group.entries.length !== 1 ? "s" : ""}</Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="text-xs bg-[#1e3a5f] text-white py-2">Exam / Series</TableHead>
                          <TableHead className="text-xs bg-[#1e3a5f] text-white py-2">Subject</TableHead>
                          <TableHead className="text-xs bg-[#1e3a5f] text-white py-2">Date</TableHead>
                          <TableHead className="text-xs bg-[#1e3a5f] text-white py-2">Time</TableHead>
                          <TableHead className="text-xs bg-[#1e3a5f] text-white py-2">Dur.</TableHead>
                          <TableHead className="text-xs bg-[#1e3a5f] text-white py-2">Venue</TableHead>
                          <TableHead className="text-xs bg-[#1e3a5f] text-white py-2">Status</TableHead>
                          <TableHead className="text-xs bg-[#1e3a5f] text-white py-2 print:hidden">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {group.entries.sort((a, b) => a.examDate.localeCompare(b.examDate)).map((e) => (
                          <TableRow key={e.id} className={conflictIds.has(e.id) ? "bg-red-50" : undefined}>
                            <TableCell className="text-sm py-2 text-muted-foreground">{e.examName ?? <span className="text-muted-foreground">—</span>}</TableCell>
                            <TableCell className="text-sm py-2">
                              <span className="flex items-center gap-1">
                                {conflictIds.has(e.id) && <TriangleAlert size={12} className="text-red-500" />}
                                {e.subjectName ?? <span className="text-muted-foreground">—</span>}
                              </span>
                            </TableCell>
                            <TableCell className="text-sm py-2 whitespace-nowrap">{fmtDate(e.examDate)}</TableCell>
                            <TableCell className="text-sm py-2 whitespace-nowrap">
                              {e.startTime && e.endTime ? `${e.startTime} – ${e.endTime}` : <span className="text-muted-foreground">—</span>}
                            </TableCell>
                            <TableCell className="text-sm py-2">{e.duration != null ? `${e.duration}m` : <span className="text-muted-foreground">—</span>}</TableCell>
                            <TableCell className="text-sm py-2">{e.venue ?? <span className="text-muted-foreground">—</span>}</TableCell>
                            <TableCell className="py-2">
                              <Badge variant={e.status === "published" ? "default" : "outline"}
                                className={e.status === "published" ? "bg-green-600 text-white text-xs" : "text-orange-600 border-orange-300 text-xs"}>
                                {e.status === "published" ? "Published" : "Draft"}
                              </Badge>
                            </TableCell>
                            <TableCell className="py-2 print:hidden">
                              <div className="flex gap-0.5">
                                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => openEdit(e)}><Pencil size={12} /></Button>
                                <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => setDeleteTarget(e)}><Trash2 size={12} /></Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* ── Roll Number Slip Tab ─────────────────────────────────────────── */}
        <TabsContent value="examslips" className="mt-3 space-y-3">
          {/* Module header */}
          <Card className="border-[#1e3a5f]/20">
            <CardContent className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-[#1e3a5f]/10 flex items-center justify-center shrink-0">
                  <Award size={20} className="text-[#1e3a5f]" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold">Roll Number Slip Module</h2>
                  <p className="text-xs text-muted-foreground">Generate & print examination admit cards with date sheet, syllabus and instructions</p>
                </div>
              </div>
              <div className="flex items-center gap-1 border rounded-lg p-0.5 bg-muted/30 shrink-0">
                {(["generate", "reports", "settings"] as const).map((t) => (
                  <button key={t} onClick={() => setSlipSubTab(t)}
                    className={`px-3 py-1.5 text-xs rounded-md capitalize transition-colors font-medium ${slipSubTab === t ? "bg-white shadow-sm text-[#1e3a5f]" : "text-muted-foreground hover:text-foreground"}`}>
                    {t === "generate" ? <span className="flex items-center gap-1"><FileText size={12} />Generate</span>
                      : t === "reports" ? <span className="flex items-center gap-1"><Eye size={12} />Reports</span>
                      : <span className="flex items-center gap-1"><Settings2 size={12} />Settings</span>}
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* ── GENERATE sub-tab ── */}
          {slipSubTab === "generate" && (() => {
            const examNames = [...new Set(entries.map((e) => e.examName).filter(Boolean))];
            const slipEntries = entries.filter((e) =>
              (slipExam === "_all_" || e.examName === slipExam) &&
              (slipClass === "_all_" || e.classId === slipClass)
            ).sort((a, b) => a.examDate.localeCompare(b.examDate));

            const filteredStudents = students.filter((s: any) => {
              const matchClass = slipClass === "_all_" || s.classId === slipClass || s.className === classes.find(c => c.id === slipClass)?.name;
              const matchSection = slipSection === "_all_" || s.sectionId === slipSection || s.section === sections.find(c => c.id === slipSection)?.name;
              const matchSearch = !slipStudentSearch || `${s.firstName} ${s.lastName}`.toLowerCase().includes(slipStudentSearch.toLowerCase()) || (s.admissionNo ?? "").toLowerCase().includes(slipStudentSearch.toLowerCase());
              return matchClass && matchSection && matchSearch;
            });

            const schoolName = (me as any)?.activeSchoolName ?? "School Name";
            const schoolLogo = (me as any)?.activeSchoolLogoUrl ?? null;
            const session = new Date().getFullYear() + "-" + (new Date().getFullYear() + 1);

            return (
              <div className="space-y-3">
                {/* Filters */}
                <Card>
                  <CardContent className="px-4 py-3">
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-medium">Exam / Datesheet</label>
                        <Select value={slipExam} onValueChange={(v) => { setSlipExam(v); setSlipGenerated(false); }}>
                          <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="All exams" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="_all_">All exams</SelectItem>
                            {examNames.map((n) => <SelectItem key={n!} value={n!}>{n}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-medium">Class</label>
                        <Select value={slipClass} onValueChange={(v) => { setSlipClass(v); setSlipGenerated(false); }}>
                          <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="All classes" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="_all_">All classes</SelectItem>
                            {classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-medium">Section</label>
                        <Select value={slipSection} onValueChange={(v) => { setSlipSection(v); setSlipGenerated(false); }}>
                          <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="All sections" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="_all_">All sections</SelectItem>
                            {sections.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-medium">Student Search</label>
                        <Input className="h-8 text-xs" placeholder="Name or Adm. No…" value={slipStudentSearch} onChange={(e) => { setSlipStudentSearch(e.target.value); setSlipGenerated(false); }} />
                      </div>
                      <div className="flex items-end gap-2">
                        <Button className="h-8 bg-[#1e3a5f] hover:bg-[#162d4a] text-white text-xs flex-1"
                          onClick={() => setSlipGenerated(true)}
                          disabled={slipExam === "_all_" && slipClass === "_all_"}>
                          <GraduationCap size={13} className="mr-1" /> Generate
                        </Button>
                        {slipGenerated && (
                          <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => window.print()}>
                            <Printer size={13} className="mr-1" /> Print
                          </Button>
                        )}
                      </div>
                    </div>
                    {(slipExam === "_all_" && slipClass === "_all_") && (
                      <p className="text-xs text-amber-600 mt-2 flex items-center gap-1"><TriangleAlert size={12} /> Select at least an exam or a class to generate slips.</p>
                    )}
                  </CardContent>
                </Card>

                {/* Manual syllabus editor */}
                {!(slipExam === "_all_" && slipClass === "_all_") && slipEntries.length > 0 && (
                  <Card>
                    <button
                      type="button"
                      onClick={() => setSlipSyllabusOpen((o) => !o)}
                      className="w-full flex items-center justify-between px-4 py-2.5 text-left"
                    >
                      <div className="flex items-center gap-2">
                        <BookOpen size={15} className="text-[#1e3a5f]" />
                        <span className="text-sm font-semibold">Syllabus (manual entry)</span>
                        <span className="text-xs text-muted-foreground">— type each subject's syllabus for the slip</span>
                      </div>
                      <ChevronDown size={16} className={`text-muted-foreground transition-transform ${slipSyllabusOpen ? "rotate-180" : ""}`} />
                    </button>
                    {slipSyllabusOpen && (
                      <CardContent className="px-4 pb-4 pt-0 space-y-2">
                        <div className="space-y-2">
                          {slipEntries.map((e) => (
                            <div key={e.id} className="grid grid-cols-1 md:grid-cols-[180px_1fr] gap-2 items-center">
                              <div className="text-xs">
                                <div className="font-medium">{e.subjectName ?? "—"}</div>
                                <div className="text-muted-foreground">{fmtDate(e.examDate)}{slipClass === "_all_" && e.className ? ` · ${e.className}` : ""}</div>
                              </div>
                              <Input
                                className="h-8 text-xs"
                                placeholder="e.g. Ch. 1–5, Algebra, Geometry…"
                                value={slipSyllabusDraft[e.id] ?? e.syllabus ?? ""}
                                onChange={(ev) => setSlipSyllabusDraft((d) => ({ ...d, [e.id]: ev.target.value }))}
                              />
                            </div>
                          ))}
                        </div>
                        <div className="flex justify-end pt-1">
                          <Button
                            size="sm"
                            className="h-8 bg-[#1e3a5f] hover:bg-[#162d4a] text-white text-xs"
                            disabled={savingSyllabus}
                            onClick={() => saveSlipSyllabus(slipEntries)}
                          >
                            {savingSyllabus ? "Saving…" : "Save Syllabus"}
                          </Button>
                        </div>
                      </CardContent>
                    )}
                  </Card>
                )}

                {/* Slip preview / grid */}
                {!slipGenerated ? (
                  <div className="rounded-lg border border-dashed border-muted-foreground/30 bg-muted/20 flex flex-col items-center justify-center py-16 gap-3 text-center">
                    <Award size={36} className="text-muted-foreground/30" />
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">No slips generated yet</p>
                      <p className="text-xs text-muted-foreground/70 mt-1">Select an exam and/or class, then click <strong>Generate</strong> to preview roll number slips.</p>
                    </div>
                  </div>
                ) : filteredStudents.length === 0 ? (
                  <div className="rounded-lg border border-dashed flex flex-col items-center justify-center py-12 gap-2 text-center">
                    <Users size={28} className="text-muted-foreground/30" />
                    <p className="text-sm text-muted-foreground">No students match the selected filters.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-sm text-muted-foreground">{filteredStudents.length} slip{filteredStudents.length !== 1 ? "s" : ""} generated</p>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" className="h-7 text-xs" onClick={printSlipsOnly}>
                          <Printer size={12} className="mr-1" /> Bulk Print
                        </Button>
                        <Button variant="outline" size="sm" className="h-7 text-xs text-[#1e3a5f]" onClick={downloadPdf} disabled={pdfLoading}>
                          <Download size={12} className="mr-1" /> {pdfLoading ? "Generating…" : "PDF"}
                        </Button>
                      </div>
                    </div>

                    {/* Slip cards grid — each card is the printable slip */}
                    <div id="slip-print-area" ref={slipGridRef} className="grid grid-cols-1 lg:grid-cols-2 gap-4 print:grid-cols-2">
                      {filteredStudents.map((student: any, idx: number) => {
                        const rollNo = String(idx + 1).padStart(3, "0");
                        const className = classes.find((c) => c.id === student.classId)?.name ?? student.className ?? "—";
                        const sectionName = sections.find((s: any) => s.id === student.sectionId)?.name ?? student.section ?? "";
                        return (
                          <div key={student.id} className="border-2 border-[#1e3a5f] rounded-lg overflow-hidden bg-white text-[#1a1a1a] print:break-inside-avoid">
                            {/* Header */}
                            <div className="bg-[#1e3a5f] text-white px-4 py-2 flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                {schoolLogo
                                  ? <img src={schoolLogo} alt="logo" className="h-8 w-8 rounded object-contain bg-white p-0.5" />
                                  : <div className="h-8 w-8 rounded bg-white/20 flex items-center justify-center text-xs font-bold">{schoolName.charAt(0)}</div>}
                                <div>
                                  <div className="text-xs font-bold leading-tight">{schoolName}</div>
                                  <div className="text-[10px] text-white/70">Session {session}</div>
                                </div>
                              </div>
                              <div className="text-right">
                                <div className="text-base font-extrabold tracking-widest uppercase leading-tight">Roll Number</div>
                                <div className="text-base font-extrabold tracking-widest uppercase leading-tight">Slip</div>
                              </div>
                            </div>

                            <div className="p-3 space-y-2.5 text-xs">
                              {/* Student info */}
                              <div className="flex gap-3">
                                {slipSettings.showPhoto && (
                                  <div className="shrink-0">
                                    {student.photoUrl
                                      ? <img src={student.photoUrl} alt="photo" className="h-16 w-14 object-cover border rounded" />
                                      : <div className="h-16 w-14 border-2 border-dashed border-muted-foreground/30 rounded flex items-center justify-center bg-muted/20">
                                          <Users size={20} className="text-muted-foreground/40" />
                                        </div>}
                                  </div>
                                )}
                                <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 flex-1 text-[11px]">
                                  {[
                                    ["Student Name", `${student.firstName ?? ""} ${student.lastName ?? ""}`.trim() || "—"],
                                    ["Father's Name", student.fatherName ?? "—"],
                                    ["Adm. Number", student.admissionNo ?? "—"],
                                    ["Roll Number", rollNo],
                                    ["Class", `${className}${sectionName ? " – " + sectionName : ""}`],
                                    ["Exam", slipExam === "_all_" ? "—" : slipExam],
                                  ].map(([label, value]) => (
                                    <div key={label}>
                                      <span className="text-muted-foreground">{label}: </span>
                                      <span className="font-medium">{value}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>

                              {/* Exam center / reporting time */}
                              <div className="bg-blue-50 border border-blue-100 rounded px-2.5 py-1.5 grid grid-cols-2 gap-2 text-[11px]">
                                <div><span className="text-muted-foreground">Exam Center: </span><span className="font-medium">{slipSettings.examCenter || "School Hall"}</span></div>
                                <div><span className="text-muted-foreground">Reporting Time: </span><span className="font-medium">{slipSettings.reportingTime}</span></div>
                              </div>

                              {/* Date sheet table */}
                              {slipEntries.length > 0 && (
                                <div>
                                  <div className="text-[10px] font-semibold uppercase tracking-wide text-[#1e3a5f] mb-1">Examination Schedule</div>
                                  <table className="w-full text-[10px] border-collapse">
                                    <thead>
                                      <tr className="bg-[#1e3a5f]/10">
                                        <th className="border border-[#1e3a5f]/20 px-1.5 py-0.5 text-left font-semibold">Sr.</th>
                                        <th className="border border-[#1e3a5f]/20 px-1.5 py-0.5 text-left font-semibold">Subject</th>
                                        <th className="border border-[#1e3a5f]/20 px-1.5 py-0.5 text-left font-semibold">Date</th>
                                        <th className="border border-[#1e3a5f]/20 px-1.5 py-0.5 text-left font-semibold">Day</th>
                                        <th className="border border-[#1e3a5f]/20 px-1.5 py-0.5 text-left font-semibold">Time</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {slipEntries.slice(0, 8).map((e, si) => (
                                        <tr key={e.id} className="even:bg-muted/20">
                                          <td className="border border-[#1e3a5f]/20 px-1.5 py-0.5 text-center text-muted-foreground">{si + 1}</td>
                                          <td className="border border-[#1e3a5f]/20 px-1.5 py-0.5 font-medium">{e.subjectName ?? "—"}</td>
                                          <td className="border border-[#1e3a5f]/20 px-1.5 py-0.5">{fmtDate(e.examDate)}</td>
                                          <td className="border border-[#1e3a5f]/20 px-1.5 py-0.5">{new Date(e.examDate + "T00:00:00").toLocaleDateString("en-US", { weekday: "short" })}</td>
                                          <td className="border border-[#1e3a5f]/20 px-1.5 py-0.5">{e.startTime && e.endTime ? `${e.startTime}–${e.endTime}` : "—"}</td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                  {slipEntries.length > 8 && <p className="text-[10px] text-muted-foreground mt-0.5">+{slipEntries.length - 8} more exams…</p>}
                                </div>
                              )}

                              {/* Syllabus */}
                              {slipSettings.showSyllabus && subjects.length > 0 && (
                                <div>
                                  <div className="text-[10px] font-semibold uppercase tracking-wide text-[#1e3a5f] mb-1">Subject Syllabus</div>
                                  <table className="w-full text-[10px] border-collapse">
                                    <thead>
                                      <tr className="bg-[#1e3a5f]/10">
                                        <th className="border border-[#1e3a5f]/20 px-1.5 py-0.5 text-left font-semibold">Subject</th>
                                        <th className="border border-[#1e3a5f]/20 px-1.5 py-0.5 text-left font-semibold">Syllabus Coverage</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {slipEntries.filter((e) => e.subjectName).slice(0, 8).map((e) => (
                                        <tr key={e.id} className="even:bg-muted/20">
                                          <td className="border border-[#1e3a5f]/20 px-1.5 py-0.5 font-medium align-top whitespace-nowrap">{e.subjectName}</td>
                                          <td className={`border border-[#1e3a5f]/20 px-1.5 py-0.5 ${e.syllabus ? "" : "text-muted-foreground italic"}`}>{e.syllabus || "As per curriculum"}</td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              )}

                              {/* Instructions */}
                              {slipSettings.showInstructions && (
                                <div className="bg-amber-50 border border-amber-100 rounded px-2.5 py-1.5">
                                  <div className="text-[10px] font-semibold text-amber-800 mb-1">Examination Instructions</div>
                                  <ol className="text-[10px] text-amber-700 space-y-0.5 pl-3 list-decimal">
                                    {slipSettings.instructions.map((ins, i) => <li key={i}>{ins}</li>)}
                                  </ol>
                                </div>
                              )}

                              {/* QR + signatures */}
                              {(slipSettings.showPrincipalSig || slipSettings.showQr || slipSettings.showControllerSig) && (
                                <div className="flex items-end justify-between pt-1 border-t gap-2">
                                  {slipSettings.showPrincipalSig ? (
                                    <div className="space-y-1 text-center min-w-[72px]">
                                      {slipSettings.principalName && (
                                        <div className="text-[10px] font-semibold text-[#1a1a1a] leading-tight">{slipSettings.principalName}</div>
                                      )}
                                      <div className="w-20 border-b border-dashed border-muted-foreground/50" />
                                      <div className="text-[10px] text-muted-foreground">{slipSettings.principalTitle || "Principal"}</div>
                                      <div className="text-[9px] text-muted-foreground/60">Signature & Stamp</div>
                                    </div>
                                  ) : <div />}
                                  {slipSettings.showQr && (
                                    <div className="flex flex-col items-center gap-0.5">
                                      <div className="h-10 w-10 border rounded bg-muted/30 flex items-center justify-center">
                                        <QrCode size={22} className="text-muted-foreground/50" />
                                      </div>
                                      <div className="text-[9px] text-muted-foreground/60">Scan to verify</div>
                                    </div>
                                  )}
                                  {slipSettings.showControllerSig ? (
                                    <div className="space-y-1 text-center min-w-[80px]">
                                      {slipSettings.controllerName && (
                                        <div className="text-[10px] font-semibold text-[#1a1a1a] leading-tight">{slipSettings.controllerName}</div>
                                      )}
                                      <div className="w-24 border-b border-dashed border-muted-foreground/50" />
                                      <div className="text-[10px] text-muted-foreground">{slipSettings.controllerTitle || "Controller of Exams"}</div>
                                      <div className="text-[9px] text-muted-foreground/60">Signature & Stamp</div>
                                    </div>
                                  ) : <div />}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* ── REPORTS sub-tab ── */}
          {slipSubTab === "reports" && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { label: "Total Students", value: students.length, icon: <Users size={16} />, color: "text-[#1e3a5f]" },
                  { label: "Slips Issued", value: slipGenerated ? students.length : 0, icon: <FileText size={16} />, color: "text-green-600" },
                  { label: "Datesheets", value: [...new Set(entries.map((e) => e.examName).filter(Boolean))].length, icon: <CalendarCheck size={16} />, color: "text-orange-500" },
                  { label: "Classes Covered", value: classes.length, icon: <GraduationCap size={16} />, color: "text-purple-600" },
                ].map((s) => (
                  <Card key={s.label}>
                    <CardContent className="p-4 flex items-center gap-3">
                      <div className={`${s.color}`}>{s.icon}</div>
                      <div>
                        <div className="text-xl font-bold">{s.value}</div>
                        <div className="text-xs text-muted-foreground">{s.label}</div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
              <Card>
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardTitle className="text-sm">Class-wise Distribution</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  {classes.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-8">No classes configured yet.</p>
                  ) : (
                    <table className="w-full text-sm">
                      <thead>
                        <tr>
                          <th className="bg-[#1e3a5f] text-white text-xs px-4 py-2 text-left">Class</th>
                          <th className="bg-[#1e3a5f] text-white text-xs px-4 py-2 text-left">Total Students</th>
                          <th className="bg-[#1e3a5f] text-white text-xs px-4 py-2 text-left">Slips Generated</th>
                          <th className="bg-[#1e3a5f] text-white text-xs px-4 py-2 text-left">Exam Papers</th>
                          <th className="bg-[#1e3a5f] text-white text-xs px-4 py-2 text-left">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {classes.map((cls) => {
                          const clsStudents = students.filter((s: any) => s.classId === cls.id || s.className === cls.name);
                          const clsEntries = entries.filter((e) => e.classId === cls.id);
                          return (
                            <tr key={cls.id} className="border-b hover:bg-muted/30">
                              <td className="px-4 py-2 font-medium">{cls.name}</td>
                              <td className="px-4 py-2">{clsStudents.length}</td>
                              <td className="px-4 py-2">{slipGenerated ? clsStudents.length : 0}</td>
                              <td className="px-4 py-2">{clsEntries.length}</td>
                              <td className="px-4 py-2">
                                <Badge variant={slipGenerated && clsStudents.length > 0 ? "default" : "outline"}
                                  className={slipGenerated && clsStudents.length > 0 ? "bg-green-600 text-white text-xs" : "text-muted-foreground text-xs"}>
                                  {slipGenerated && clsStudents.length > 0 ? "Issued" : "Pending"}
                                </Badge>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {/* ── SETTINGS sub-tab ── */}
          {slipSubTab === "settings" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Toggle options */}
              <Card>
                <CardHeader className="pb-2 pt-4 px-4"><CardTitle className="text-sm flex items-center gap-2"><ToggleLeft size={15} />Slip Sections</CardTitle></CardHeader>
                <CardContent className="px-4 pb-4 space-y-3">
                  {([
                    ["showPhoto", "Student Photograph", "Display student photo on the slip"],
                    ["showSyllabus", "Subject Syllabus", "Show syllabus coverage table"],
                    ["showQr", "QR Code", "Enable QR code for student verification"],
                    ["showInstructions", "Examination Instructions", "Print rules and instructions on slip"],
                  ] as [keyof typeof slipSettings, string, string][]).map(([key, label, desc]) => (
                    <div key={key} className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-medium">{label}</div>
                        <div className="text-xs text-muted-foreground">{desc}</div>
                      </div>
                      <button
                        onClick={() => setSlipSettings((s) => ({ ...s, [key]: !s[key as keyof typeof s] }))}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${(slipSettings as any)[key] ? "bg-[#1e3a5f]" : "bg-muted"}`}
                      >
                        <span className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow-lg transform transition-transform ${(slipSettings as any)[key] ? "translate-x-4" : "translate-x-0"}`} />
                      </button>
                    </div>
                  ))}
                </CardContent>
              </Card>

              {/* Roll number format + exam center + reporting time */}
              <Card>
                <CardHeader className="pb-2 pt-4 px-4"><CardTitle className="text-sm flex items-center gap-2"><Hash size={15} />Slip Configuration</CardTitle></CardHeader>
                <CardContent className="px-4 pb-4 space-y-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium">Roll Number Format</label>
                    <Select value={slipSettings.rollFormat} onValueChange={(v) => setSlipSettings((s) => ({ ...s, rollFormat: v }))}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="CLASS-ROLL">CLASS-ROLL (e.g. 6A-001)</SelectItem>
                        <SelectItem value="SEQUENTIAL">Sequential (e.g. 001, 002)</SelectItem>
                        <SelectItem value="ADMISSION">Admission No based</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium">Exam Center / Hall</label>
                    <Input className="h-8 text-xs" placeholder="e.g. Main Examination Hall"
                      value={slipSettings.examCenter}
                      onChange={(e) => setSlipSettings((s) => ({ ...s, examCenter: e.target.value }))} />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium">Reporting Time</label>
                    <Input type="time" className="h-8 text-xs" value={slipSettings.reportingTime}
                      onChange={(e) => setSlipSettings((s) => ({ ...s, reportingTime: e.target.value }))} />
                  </div>
                </CardContent>
              </Card>

              {/* Signatures */}
              <Card className="md:col-span-2">
                <CardHeader className="pb-2 pt-4 px-4"><CardTitle className="text-sm flex items-center gap-2"><Pencil size={15} />Signatures</CardTitle></CardHeader>
                <CardContent className="px-4 pb-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {/* Principal */}
                    <div className="space-y-3 p-3 rounded-lg border">
                      <div className="flex items-center justify-between">
                        <div className="text-sm font-semibold">Principal Signature</div>
                        <button
                          onClick={() => setSlipSettings((s) => ({ ...s, showPrincipalSig: !s.showPrincipalSig }))}
                          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${slipSettings.showPrincipalSig ? "bg-[#1e3a5f]" : "bg-muted"}`}
                        >
                          <span className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow-lg transform transition-transform ${slipSettings.showPrincipalSig ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                      </div>
                      <div className="space-y-2">
                        <div className="space-y-1">
                          <label className="text-xs font-medium text-muted-foreground">Name</label>
                          <Input className="h-8 text-xs" placeholder="e.g. Mr. Ahmed Khan"
                            value={slipSettings.principalName}
                            onChange={(e) => setSlipSettings((s) => ({ ...s, principalName: e.target.value }))} />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-medium text-muted-foreground">Designation / Title</label>
                          <Input className="h-8 text-xs" placeholder="Principal"
                            value={slipSettings.principalTitle}
                            onChange={(e) => setSlipSettings((s) => ({ ...s, principalTitle: e.target.value }))} />
                        </div>
                      </div>
                    </div>
                    {/* Controller */}
                    <div className="space-y-3 p-3 rounded-lg border">
                      <div className="flex items-center justify-between">
                        <div className="text-sm font-semibold">Controller Signature</div>
                        <button
                          onClick={() => setSlipSettings((s) => ({ ...s, showControllerSig: !s.showControllerSig }))}
                          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${slipSettings.showControllerSig ? "bg-[#1e3a5f]" : "bg-muted"}`}
                        >
                          <span className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow-lg transform transition-transform ${slipSettings.showControllerSig ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                      </div>
                      <div className="space-y-2">
                        <div className="space-y-1">
                          <label className="text-xs font-medium text-muted-foreground">Name</label>
                          <Input className="h-8 text-xs" placeholder="e.g. Ms. Sara Malik"
                            value={slipSettings.controllerName}
                            onChange={(e) => setSlipSettings((s) => ({ ...s, controllerName: e.target.value }))} />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-medium text-muted-foreground">Designation / Title</label>
                          <Input className="h-8 text-xs" placeholder="Controller of Exams"
                            value={slipSettings.controllerTitle}
                            onChange={(e) => setSlipSettings((s) => ({ ...s, controllerTitle: e.target.value }))} />
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Instructions editor */}
              <Card className="md:col-span-2">
                <CardHeader className="pb-2 pt-4 px-4"><CardTitle className="text-sm">Examination Instructions</CardTitle></CardHeader>
                <CardContent className="px-4 pb-4 space-y-2">
                  {slipSettings.instructions.map((ins, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground w-5 shrink-0">{i + 1}.</span>
                      <Input className="h-7 text-xs flex-1" value={ins}
                        onChange={(e) => setSlipSettings((s) => ({ ...s, instructions: s.instructions.map((x, j) => j === i ? e.target.value : x) }))} />
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive shrink-0"
                        onClick={() => setSlipSettings((s) => ({ ...s, instructions: s.instructions.filter((_, j) => j !== i) }))}>
                        <X size={12} />
                      </Button>
                    </div>
                  ))}
                  <Button variant="outline" size="sm" className="h-7 text-xs mt-1"
                    onClick={() => setSlipSettings((s) => ({ ...s, instructions: [...s.instructions, ""] }))}>
                    <Plus size={12} className="mr-1" /> Add Instruction
                  </Button>
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* ── Add / Edit Dialog ────────────────────────────────────────────────── */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Date Sheet Entry" : "Add Date Sheet Entry"}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            {/* Term filter for exam dropdown */}
            <div className="col-span-2 space-y-1">
              <Label>Term</Label>
              <Select value={formTerm} onValueChange={setFormTerm}>
                <SelectTrigger><SelectValue placeholder="All Terms" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_all_">All Terms</SelectItem>
                  {terms.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {/* Exam selector */}
            <div className="col-span-2 space-y-1">
              <Label>Examination <span className="text-muted-foreground text-xs">(from Examination module)</span></Label>
              <Select value={form.examId || "_none_"} onValueChange={handleExamSelect}>
                <SelectTrigger><SelectValue placeholder="Select an exam (optional)" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none_">— Manual entry —</SelectItem>
                  {termFilteredExams.map((e) => <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {/* Exam name */}
            <div className="col-span-2 space-y-1">
              <Label>Exam / Series Name <span className="text-red-500">*</span></Label>
              <Input
                value={form.examName}
                onChange={(e) => setForm((f) => ({ ...f, examName: e.target.value }))}
                placeholder="e.g. Annual Exams 2026"
              />
            </div>
            {/* Class — single select when editing, multi-select when adding */}
            <div className="space-y-1">
              <Label>Class{!editing && "es"}</Label>
              {editing ? (
                <Select value={form.classId || "_none_"} onValueChange={handleClassChange}>
                  <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none_">— Any —</SelectItem>
                    {classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              ) : (
                <div className="border rounded-md bg-background">
                  <button
                    type="button"
                    className="w-full flex items-center justify-between px-3 py-2 text-sm hover:bg-muted/50 rounded-md"
                    onClick={() => setClassPickerOpen((o) => !o)}
                  >
                    {form.classIds.length === 0
                      ? <span className="text-muted-foreground">Select classes…</span>
                      : <span>{form.classIds.length} class{form.classIds.length > 1 ? "es" : ""} selected</span>}
                    <ChevronDown size={14} className={`transition-transform ${classPickerOpen ? "rotate-180" : ""}`} />
                  </button>
                  {classPickerOpen && (
                    <div className="border-t max-h-44 overflow-y-auto p-1.5 space-y-0.5">
                      {classes.length === 0
                        ? <p className="text-xs text-muted-foreground px-2 py-1">No classes found</p>
                        : classes.map((c) => (
                          <label
                            key={c.id}
                            className="flex items-center gap-2 text-sm cursor-pointer hover:bg-muted rounded px-2 py-1"
                          >
                            <Checkbox
                              checked={form.classIds.includes(c.id)}
                              onCheckedChange={(checked) =>
                                setForm((f) => ({
                                  ...f,
                                  classIds: checked
                                    ? [...f.classIds, c.id]
                                    : f.classIds.filter((id) => id !== c.id),
                                  sectionId: "",
                                  sectionName: "",
                                }))
                              }
                            />
                            {c.name}
                          </label>
                        ))}
                    </div>
                  )}
                  {form.classIds.length > 0 && (
                    <div className="border-t px-2 py-1.5 flex flex-wrap gap-1">
                      {form.classIds.map((id) => {
                        const cls = classes.find((c) => c.id === id);
                        return cls ? (
                          <Badge key={id} variant="secondary" className="text-xs gap-1">
                            {cls.name}
                            <button
                              type="button"
                              className="ml-0.5 hover:text-destructive"
                              onClick={() => setForm((f) => ({ ...f, classIds: f.classIds.filter((x) => x !== id) }))}
                            >×</button>
                          </Badge>
                        ) : null;
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
            {/* Section — disabled for multi-class new entries */}
            <div className="space-y-1">
              <Label>Section</Label>
              <Select
                value={form.sectionId || "_none_"}
                onValueChange={handleSectionChange}
                disabled={editing ? !form.classId : form.classIds.length !== 1}
              >
                <SelectTrigger><SelectValue placeholder={!editing && form.classIds.length > 1 ? "N/A for multiple classes" : "Select section"} /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none_">— Any —</SelectItem>
                  {filteredSections.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {/* Subject */}
            <div className="space-y-1">
              <Label>Subject</Label>
              <Select value={form.subjectId || "_none_"} onValueChange={handleSubjectChange}>
                <SelectTrigger><SelectValue placeholder="Select subject" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none_">— Any —</SelectItem>
                  {subjects.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {/* Exam Date */}
            <div className="space-y-1">
              <Label>Exam Date <span className="text-red-500">*</span></Label>
              <Input type="date" value={form.examDate} onChange={(e) => setForm((f) => ({ ...f, examDate: e.target.value }))} />
            </div>
            {/* Start Time */}
            <div className="space-y-1">
              <Label>Start Time</Label>
              <Input type="time" value={form.startTime} onChange={(e) => handleTimeChange("startTime", e.target.value)} />
            </div>
            {/* End Time */}
            <div className="space-y-1">
              <Label>End Time</Label>
              <Input type="time" value={form.endTime} onChange={(e) => handleTimeChange("endTime", e.target.value)} />
            </div>
            {/* Duration */}
            <div className="space-y-1">
              <Label>Duration (minutes)</Label>
              <Input
                type="number" min="0" value={form.duration}
                onChange={(e) => setForm((f) => ({ ...f, duration: e.target.value }))}
                placeholder="Auto from times"
              />
            </div>
            {/* Venue */}
            <div className="space-y-1">
              <Label>Venue</Label>
              <Input value={form.venue} onChange={(e) => setForm((f) => ({ ...f, venue: e.target.value }))} placeholder="e.g. Hall A" />
            </div>
            {/* Status */}
            <div className="space-y-1">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm((f) => ({ ...f, status: v as "draft" | "published" }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="published">Published</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {/* Syllabus */}
            <div className="col-span-2 space-y-1">
              <Label>Syllabus / Topics</Label>
              <Textarea rows={2} value={form.syllabus} onChange={(e) => setForm((f) => ({ ...f, syllabus: e.target.value }))} placeholder="e.g. Ch. 1–5, Algebra, Geometry, Trigonometry..." />
            </div>
            {/* Notes */}
            <div className="col-span-2 space-y-1">
              <Label>Notes</Label>
              <Textarea rows={2} value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Instructions, remarks..." />
            </div>
          </div>

          {/* Conflict preview */}
          {form.classId && form.examDate && form.startTime && form.endTime && (() => {
            const potentialConflicts = entries.filter((e) =>
              e.id !== editing?.id &&
              e.classId === form.classId &&
              e.examDate === form.examDate &&
              e.startTime && e.endTime &&
              timesOverlap(form.startTime, form.endTime, e.startTime, e.endTime)
            );
            if (!potentialConflicts.length) return null;
            return (
              <div className="col-span-2 flex items-start gap-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded p-2">
                <TriangleAlert size={14} className="mt-0.5 shrink-0" />
                <span>
                  <strong>Conflict detected!</strong> This slot overlaps with:{" "}
                  {potentialConflicts.map((c) => `${c.subjectName ?? "—"} (${c.startTime}–${c.endTime})`).join(", ")}
                </span>
              </div>
            );
          })()}

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={create.isPending || update.isPending} className="bg-[#1e3a5f] hover:bg-[#162d4a]">
              {create.isPending || update.isPending ? "Saving..." : editing ? "Update Entry" : "Add Entry"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Delete Confirm ───────────────────────────────────────────────────── */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Entry?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove <strong>{deleteTarget?.examName}</strong>
              {deleteTarget?.subjectName ? ` — ${deleteTarget.subjectName}` : ""} from the date sheet.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!deleteGroupTarget} onOpenChange={(o) => !o && setDeleteGroupTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Datesheet?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove <strong>{deleteGroupTarget?.name}</strong> and all{" "}
              <strong>{deleteGroupTarget?.items.length}</strong> exam papers within it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteGroup} className="bg-destructive text-destructive-foreground">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── Notification Dialog ──────────────────────────────────────────────── */}
      <Dialog open={notifyOpen} onOpenChange={setNotifyOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Bell size={16} /> Send Notification</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Notify parents/students about <strong>{notifyEntry?.examName}</strong>
              {notifyEntry?.subjectName ? ` — ${notifyEntry.subjectName}` : ""}.
            </p>
            <div className="space-y-2">
              {(["sms", "whatsapp", "email"] as const).map((ch) => (
                <label key={ch} className="flex items-center gap-2 cursor-pointer text-sm">
                  <Checkbox
                    checked={notifyChannels[ch]}
                    onCheckedChange={(v) => setNotifyChannels((n) => ({ ...n, [ch]: !!v }))}
                  />
                  <span className="capitalize">{ch === "whatsapp" ? "WhatsApp" : ch === "sms" ? "SMS" : "Email"}</span>
                </label>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNotifyOpen(false)}>Cancel</Button>
            <Button onClick={sendNotification} disabled={!Object.values(notifyChannels).some(Boolean)}>
              <Send size={14} className="mr-1" /> Send
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Comprehensive School Date Sheet ──────────────────────────────────── */}
      {compOpen && (() => {
        const schoolName    = (me as any)?.activeSchoolName    ?? "School";
        const schoolAddress = (me as any)?.activeSchoolAddress ?? "";
        const schoolPhone   = (me as any)?.activeSchoolPhone   ?? "";

        // Live subject name lookup: subjectId → current name (from freshly-fetched subjects)
        const subjectsMap: Record<string, string> = {};
        for (const s of subjects) subjectsMap[s.id] = s.name;
        // Helper: resolve subject label using live lookup first, then stored text
        function resolveSubject(e: DSEntry): string {
          if (e.subjectId && subjectsMap[e.subjectId]) return subjectsMap[e.subjectId];
          return e.subjectName ?? e.examName;
        }

        // Compute unique sorted dates across all entries
        const allDates = [...new Set(entries.map((e) => e.examDate))].sort();
        // Compute ordered class list (by class name)
        const classOrder = [...new Set(entries.map((e) => e.classId).filter(Boolean))]
          .map((cid) => ({ id: cid!, name: entries.find((e) => e.classId === cid)?.className ?? cid! }))
          .sort((a, b) => a.name.localeCompare(b.name));
        // Build lookup: classId → date → entries[]
        const lookup: Record<string, Record<string, DSEntry[]>> = {};
        for (const e of entries) {
          if (!e.classId) continue;
          if (!lookup[e.classId]) lookup[e.classId] = {};
          if (!lookup[e.classId][e.examDate]) lookup[e.classId][e.examDate] = [];
          lookup[e.classId][e.examDate].push(e);
        }
        function fmtColDate(d: string) {
          const dt = new Date(d + "T00:00:00");
          return dt.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }).replace(/ /g, "-");
        }
        function fmtTime(t?: string | null) {
          if (!t) return "";
          const [h, m] = t.split(":").map(Number);
          const ampm = h >= 12 ? "PM" : "AM";
          const h12 = h % 12 || 12;
          return `${String(h12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${ampm}`;
        }

        function handleCompPrint() {
          const cols = allDates.length + 2; // Sr + Class + date cols
          // Dynamic font size: shrink for many columns
          const fontSize = Math.max(6, Math.min(9, Math.floor(90 / cols)));
          const srW = 24;
          const clsW = 110;
          const dateW = Math.max(50, Math.floor((680 - srW - clsW) / Math.max(1, allDates.length)));

          const headerInfo = [schoolAddress, schoolPhone].filter(Boolean).join("  |  ");

          const theadCols = [
            `<th style="width:${srW}px;text-align:center;">Sr.</th>`,
            `<th style="width:${clsW}px;text-align:left;padding-left:6px;">Class Name</th>`,
            ...allDates.map((d) => `<th style="width:${dateW}px;text-align:center;">${fmtColDate(d)}</th>`),
          ].join("");

          const tbodyRows = classOrder.map((cls, idx) => {
            const rowEntries = lookup[cls.id] ?? {};
            const bg = idx % 2 === 0 ? "#ffffff" : "#f5f7fa";
            const dataCells = allDates.map((d) => {
              const cell = rowEntries[d] ?? [];
              const cellHtml = cell.map((e) => {
                const time = (e.startTime && e.endTime)
                  ? `<div style="color:#666;margin-top:1px;">(${fmtTime(e.startTime)} - ${fmtTime(e.endTime)})</div>`
                  : "";
                return `<div style="margin-bottom:2px;"><div style="font-weight:600;">${resolveSubject(e)}</div>${time}</div>`;
              }).join("");
              return `<td style="border:1px solid #c8d0dc;padding:3px 4px;vertical-align:top;">${cellHtml}</td>`;
            }).join("");
            return `<tr style="background:${bg};">
              <td style="border:1px solid #c8d0dc;padding:4px;text-align:center;color:#666;">${idx + 1}</td>
              <td style="border:1px solid #c8d0dc;padding:4px 6px;font-weight:600;color:#1e3a5f;">${cls.name}</td>
              ${dataCells}
            </tr>`;
          }).join("");

          const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"/>
<title>${schoolName} — Comprehensive Date Sheet</title>
<style>
  @page { size: A4 landscape; margin: 10mm 12mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: Arial, sans-serif; font-size: ${fontSize}pt; color: #111; }
  .school-header { text-align: center; border-bottom: 2px solid #1e3a5f; padding-bottom: 6px; margin-bottom: 8px; }
  .school-name { font-size: ${fontSize + 5}pt; font-weight: 700; color: #1e3a5f; letter-spacing: 0.5px; text-transform: uppercase; }
  .school-sub { font-size: ${fontSize + 1}pt; color: #444; margin-top: 2px; }
  .sheet-title { font-size: ${fontSize + 2}pt; font-weight: 600; margin-top: 4px; color: #333; }
  .print-date { font-size: ${fontSize - 1}pt; color: #888; margin-top: 2px; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  thead tr { background: #1e3a5f; color: #fff; }
  thead th { border: 1px solid #0f2740; padding: 5px 4px; font-size: ${fontSize}pt; font-weight: 600; }
  tbody td { font-size: ${fontSize}pt; }
  .footer { margin-top: 8px; font-size: ${fontSize - 1}pt; color: #888; text-align: right; }
</style>
</head><body>
  <div class="school-header">
    <div class="school-name">${schoolName}</div>
    ${headerInfo ? `<div class="school-sub">${headerInfo}</div>` : ""}
    <div class="sheet-title">Comprehensive Examination Date Sheet</div>
    <div class="print-date">Printed on: ${new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" })}</div>
  </div>
  <table>
    <thead><tr>${theadCols}</tr></thead>
    <tbody>${tbodyRows}</tbody>
  </table>
  <div class="footer">${classOrder.length} classes &bull; ${allDates.length} exam dates &bull; ${entries.length} total entries</div>
</body></html>`;

          const win = window.open("", "_blank", "width=900,height=700");
          if (!win) return;
          win.document.write(html);
          win.document.close();
          win.focus();
          setTimeout(() => { win.print(); }, 400);
        }

        return (
          <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 overflow-auto p-4">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-[96vw] max-h-[94vh] flex flex-col">
              {/* Header bar */}
              <div className="flex items-center justify-between bg-[#1e3a5f] text-white px-5 py-3 rounded-t-xl shrink-0">
                <div className="flex items-center gap-2 font-semibold text-base">
                  <TableIcon size={18} />
                  School Comprehensive Date Sheet
                </div>
                <div className="flex items-center gap-2">
                  <button
                    disabled={compReloading || deletedStack.length === 0}
                    title={deletedStack.length === 0 ? "No deleted entries to restore" : `Restore ${deletedStack.length} deleted entr${deletedStack.length === 1 ? "y" : "ies"}`}
                    className="text-white/70 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed text-xs border border-white/30 px-3 py-1 rounded flex items-center gap-1"
                    onClick={handleRestoreDeleted}
                  >
                    <RefreshCw size={13} className={compReloading ? "animate-spin" : ""} /> Reload deleted
                    {deletedStack.length > 0 && (
                      <span className="ml-0.5 bg-white/25 rounded-full px-1.5 text-[10px] font-semibold leading-4">{deletedStack.length}</span>
                    )}
                  </button>
                  <button
                    className="text-white/70 hover:text-white text-xs border border-white/30 px-3 py-1 rounded flex items-center gap-1"
                    onClick={handleCompPrint}
                  >
                    <Printer size={13} /> Print A4
                  </button>
                  <button
                    className="text-white/70 hover:text-white p-1 rounded hover:bg-white/10"
                    onClick={() => setCompOpen(false)}
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              {/* School header in modal */}
              <div className="shrink-0 text-center py-3 px-5 border-b bg-gray-50">
                <div className="text-base font-bold text-[#1e3a5f] uppercase tracking-wide">{schoolName}</div>
                {(schoolAddress || schoolPhone) && (
                  <div className="text-xs text-gray-500 mt-0.5">
                    {[schoolAddress, schoolPhone].filter(Boolean).join("  |  ")}
                  </div>
                )}
                <div className="text-xs font-semibold text-gray-700 mt-1">Comprehensive Examination Date Sheet</div>
              </div>

              {/* Scroll area */}
              <div className="overflow-auto flex-1 p-1">
                {entries.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-20 text-muted-foreground gap-2">
                    <CalendarDays size={40} className="text-gray-300" />
                    <p className="text-sm">No date sheet entries yet.</p>
                  </div>
                ) : (
                  <table className="w-full border-collapse text-xs" style={{ minWidth: `${Math.max(600, (allDates.length + 2) * 120)}px` }}>
                    <thead>
                      <tr>
                        <th className="sticky left-0 z-10 bg-[#1e3a5f] text-white border border-[#0f2740] px-2 py-2 text-center font-semibold whitespace-nowrap w-9">
                          Sr.
                        </th>
                        <th className="sticky left-9 z-10 bg-[#1e3a5f] text-white border border-[#0f2740] px-3 py-2 text-left font-semibold whitespace-nowrap min-w-[130px]">
                          Class Name
                        </th>
                        {allDates.map((d) => (
                          <th key={d} className="bg-[#1e3a5f] text-white border border-[#0f2740] px-2 py-2 text-center font-semibold whitespace-nowrap min-w-[100px]">
                            {fmtColDate(d)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {classOrder.map((cls, idx) => {
                        const rowEntries = lookup[cls.id] ?? {};
                        return (
                          <tr key={cls.id} className={idx % 2 === 0 ? "bg-white" : "bg-slate-50"}>
                            <td className="sticky left-0 z-10 border border-gray-200 px-2 py-2 text-center font-medium text-gray-500 bg-inherit">
                              {idx + 1}
                            </td>
                            <td className="sticky left-9 z-10 border border-gray-200 px-3 py-2 font-semibold text-[#1e3a5f] bg-inherit whitespace-nowrap">
                              {cls.name}
                            </td>
                            {allDates.map((d) => {
                              const cell = rowEntries[d] ?? [];
                              return (
                                <td key={d} className="border border-gray-200 px-2 py-1 align-top">
                                  {cell.map((e) => (
                                    <div key={e.id} className="mb-1 last:mb-0">
                                      <div className="font-semibold text-gray-800 leading-tight">
                                        {resolveSubject(e)}
                                      </div>
                                      {(e.startTime || e.endTime) && (
                                        <div className="text-gray-500 leading-tight text-[10px]">
                                          ({fmtTime(e.startTime)}{e.startTime && e.endTime ? " - " : ""}{fmtTime(e.endTime)})
                                        </div>
                                      )}
                                      {e.venue && (
                                        <div className="text-gray-400 leading-tight text-[10px]">{e.venue}</div>
                                      )}
                                      <div className="flex items-center gap-1 mt-0.5">
                                        {(e.status ?? "draft") === "published"
                                          ? <span className="inline-block w-2 h-2 rounded-full bg-green-500" title="Published" />
                                          : <span className="inline-block w-2 h-2 rounded-full bg-orange-400" title="Draft" />
                                        }
                                        <button
                                          className="text-blue-500 hover:text-blue-700"
                                          title="Edit"
                                          onClick={() => openEdit(e)}
                                        >
                                          <Pencil size={10} />
                                        </button>
                                        <button
                                          className="text-red-400 hover:text-red-600"
                                          title="Delete"
                                          onClick={() => setDeleteTarget(e)}
                                        >
                                          <Trash2 size={10} />
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>

              {/* Footer legend */}
              <div className="shrink-0 flex items-center gap-4 px-5 py-2 border-t text-xs text-muted-foreground bg-gray-50 rounded-b-xl">
                <span className="flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 rounded-full bg-green-500" /> Published</span>
                <span className="flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 rounded-full bg-orange-400" /> Draft</span>
                <span className="ml-auto">{classOrder.length} classes · {allDates.length} exam dates · {entries.length} total entries</span>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ── Auto-Schedule Dialog ─────────────────────────────────────────────── */}
      <Dialog open={autoOpen} onOpenChange={(v) => { setAutoOpen(v); if (!v) setAutoClassPickerOpen(false); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Zap size={16} className="text-yellow-500" /> Auto-Schedule</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <p className="text-muted-foreground">Automatically generate one exam slot per subject per class across working days in the selected range.</p>
            <div className="space-y-1">
              <Label>Classes <span className="text-red-500">*</span></Label>
              <div className="relative">
                <button
                  type="button"
                  className="flex w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm"
                  onClick={() => setAutoClassPickerOpen((o) => !o)}
                >
                  {autoForm.classIds.length === 0
                    ? <span className="text-muted-foreground">Select classes…</span>
                    : <span>{autoForm.classIds.length} class{autoForm.classIds.length > 1 ? "es" : ""} selected</span>}
                  <ChevronDown size={14} className={`transition-transform ${autoClassPickerOpen ? "rotate-180" : ""}`} />
                </button>
                {autoClassPickerOpen && (
                  <div className="absolute z-50 mt-1 w-full rounded-md border bg-popover shadow-lg max-h-48 overflow-y-auto">
                    {classes.map((c) => (
                      <label key={c.id} className="flex items-center gap-2 px-3 py-2 hover:bg-accent cursor-pointer text-sm">
                        <input
                          type="checkbox"
                          className="h-4 w-4 rounded border-gray-300"
                          checked={autoForm.classIds.includes(c.id)}
                          onChange={(e) => setAutoForm((f) => ({
                            ...f,
                            classIds: e.target.checked
                              ? [...f.classIds, c.id]
                              : f.classIds.filter((id) => id !== c.id),
                          }))}
                        />
                        {c.name}
                      </label>
                    ))}
                  </div>
                )}
              </div>
              {autoForm.classIds.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-1">
                  {autoForm.classIds.map((id) => {
                    const cls = classes.find((c) => c.id === id);
                    return (
                      <span key={id} className="inline-flex items-center gap-1 text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">
                        {cls?.name ?? id}
                        <button type="button" onClick={() => setAutoForm((f) => ({ ...f, classIds: f.classIds.filter((x) => x !== id) }))} className="hover:text-destructive">×</button>
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label>From Date <span className="text-red-500">*</span></Label>
                <Input type="date" value={autoForm.dateFrom} onChange={(e) => setAutoForm((f) => ({ ...f, dateFrom: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label>To Date <span className="text-red-500">*</span></Label>
                <Input type="date" value={autoForm.dateTo} onChange={(e) => setAutoForm((f) => ({ ...f, dateTo: e.target.value }))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label>Start Time</Label>
                <Input type="time" value={autoForm.startTime} onChange={(e) => setAutoForm((f) => ({ ...f, startTime: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label>Duration (min)</Label>
                <Input type="number" min="30" value={autoForm.duration} onChange={(e) => setAutoForm((f) => ({ ...f, duration: e.target.value }))} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAutoOpen(false)}>Cancel</Button>
            <Button onClick={handleAutoSchedule} disabled={create.isPending} className="bg-[#1e3a5f] hover:bg-[#162d4a]">
              <Zap size={14} className="mr-1" /> Generate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Create New Datesheet (simple) ───────────────────────────────── */}
      <Dialog open={createDsOpen} onOpenChange={setCreateDsOpen}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarCheck size={18} className="text-green-600" /> Create New Datesheet
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 text-sm">
            {/* Class — multi-select */}
            <div className="space-y-1">
              <Label>
                Class <span className="text-muted-foreground font-normal">(Leave blank for all classes)</span>
              </Label>
              <div className="rounded-md border">
                <button
                  type="button"
                  className="w-full flex items-center justify-between px-3 py-2 text-sm"
                  onClick={() => setDsClassPickerOpen((o) => !o)}
                >
                  {dsForm.classIds.length === 0
                    ? <span className="text-muted-foreground">All classes</span>
                    : <span>{dsForm.classIds.length} class{dsForm.classIds.length > 1 ? "es" : ""} selected</span>}
                  <ChevronDown size={14} className={`transition-transform ${dsClassPickerOpen ? "rotate-180" : ""}`} />
                </button>
                {dsClassPickerOpen && (
                  <div className="border-t max-h-44 overflow-y-auto p-1.5 space-y-0.5">
                    {classes.length === 0
                      ? <p className="text-xs text-muted-foreground px-2 py-1">No classes found</p>
                      : classes.map((c) => (
                        <label
                          key={c.id}
                          className="flex items-center gap-2 text-sm cursor-pointer hover:bg-muted rounded px-2 py-1"
                        >
                          <Checkbox
                            checked={dsForm.classIds.includes(c.id)}
                            onCheckedChange={(checked) =>
                              setDsForm((f) => ({
                                ...f,
                                classIds: checked
                                  ? [...f.classIds, c.id]
                                  : f.classIds.filter((id) => id !== c.id),
                              }))
                            }
                          />
                          {c.name}
                        </label>
                      ))}
                  </div>
                )}
                {dsForm.classIds.length > 0 && (
                  <div className="border-t px-2 py-1.5 flex flex-wrap gap-1">
                    {dsForm.classIds.map((id) => {
                      const cls = classes.find((c) => c.id === id);
                      return cls ? (
                        <Badge key={id} variant="secondary" className="text-xs gap-1">
                          {cls.name}
                          <button
                            type="button"
                            className="ml-0.5 hover:text-destructive"
                            onClick={() => setDsForm((f) => ({ ...f, classIds: f.classIds.filter((x) => x !== id) }))}
                          >×</button>
                        </Badge>
                      ) : null;
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Row: title / start date / start time / end time / interval */}
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
              <div className="space-y-1 md:col-span-1">
                <Label>Datesheet Title <span className="text-red-500">*</span></Label>
                <Input
                  placeholder="e.g. 1st term exam"
                  value={dsForm.title}
                  onChange={(e) => setDsForm((f) => ({ ...f, title: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label>Exam Start Date <span className="text-red-500">*</span></Label>
                <Input type="date" value={dsForm.startDate} onChange={(e) => setDsForm((f) => ({ ...f, startDate: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label>Default Start Time</Label>
                <Input type="time" value={dsForm.startTime} onChange={(e) => setDsForm((f) => ({ ...f, startTime: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label>Default End Time</Label>
                <Input type="time" value={dsForm.endTime} onChange={(e) => setDsForm((f) => ({ ...f, endTime: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label>Interval</Label>
                <Select value={dsForm.interval} onValueChange={(v) => setDsForm((f) => ({ ...f, interval: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">Every day</SelectItem>
                    <SelectItem value="2">Every 2 days</SelectItem>
                    <SelectItem value="3">Every 3 days</SelectItem>
                    <SelectItem value="7">Weekly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Row: saturday off / sunday off / exam center */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="space-y-1">
                <Label>Saturday Off</Label>
                <Select value={dsForm.saturdayOff} onValueChange={(v) => setDsForm((f) => ({ ...f, saturdayOff: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="yes">Yes</SelectItem>
                    <SelectItem value="no">No</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Sunday Off</Label>
                <Select value={dsForm.sundayOff} onValueChange={(v) => setDsForm((f) => ({ ...f, sundayOff: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="yes">Yes</SelectItem>
                    <SelectItem value="no">No</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1 md:col-span-2">
                <Label>Exam Center</Label>
                <Input
                  placeholder="Exam center / venue"
                  value={dsForm.examCenter}
                  onChange={(e) => setDsForm((f) => ({ ...f, examCenter: e.target.value }))}
                />
              </div>
            </div>

            <p className="text-xs text-muted-foreground">
              One paper per subject will be scheduled from the start date, skipping off days, spaced by the chosen interval. All papers are created as drafts.
            </p>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateDsOpen(false)}>Cancel</Button>
            <Button onClick={handleCreateDatesheet} disabled={create.isPending} className="bg-green-600 hover:bg-green-700 text-white">
              <CalendarCheck size={14} className="mr-1" /> {create.isPending ? "Creating…" : "Create Datesheet"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
