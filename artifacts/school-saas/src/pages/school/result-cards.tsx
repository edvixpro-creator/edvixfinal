import { useState, useCallback, useMemo } from "react";
import {
  useListClasses, getListClassesQueryKey,
  useListTerms, getListTermsQueryKey,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  Printer, Trophy, Award, Users, ChevronLeft, ChevronRight,
  Settings2, BarChart3, Eye, RefreshCw, Medal, List, CreditCard,
  TrendingUp, CheckCircle, XCircle, Calendar, MessageSquare,
  PenLine, Palette, School, LayoutTemplate, Download,
} from "lucide-react";

// ── Types ─────────────────────────────────────────────────────────────────────

interface AttendanceStats {
  totalDays: number;
  presentDays: number;
  lateDays: number;
  absentDays: number;
  percentage: number | null;
}

interface SubjectResult {
  subjectName: string;
  obtained: number;
  max: number;
  percentage: number | null;
  grade: string | null;
  status?: string | null;
  isAbsent: boolean;
}

interface StudentResult {
  studentId: string;
  studentName: string;
  rollNo: string | null;
  fatherName?: string | null;
  admissionNo?: string | null;
  photoUrl?: string | null;
  gender?: string | null;
  sectionName?: string | null;
  subjects: SubjectResult[];
  totalObtained: number;
  totalMax: number;
  percentage: number | null;
  grade: string | null;
  result?: string | null;
  rank: number;
  attendance: AttendanceStats;
  teacherRemarks: string | null;
}

interface SchoolHeader {
  name: string | null;
  address: string | null;
  phone: string | null;
  logoUrl: string | null;
}

interface ClassResultData {
  classId: string;
  className: string;
  termId: string | null;
  termName: string | null;
  sessionName?: string | null;
  school?: SchoolHeader | null;
  totalStudents: number;
  totalDays: number;
  students: StudentResult[];
}

// ── Card Settings ─────────────────────────────────────────────────────────────

interface CardSettings {
  // School header
  schoolName: string;
  schoolAddress: string;
  schoolPhone: string;
  cardTitle: string;
  academicYear: string;
  accentColor: string;
  // Sections
  showPhotoBox: boolean;
  showPosition: boolean;
  showPromotionStatus: boolean;
  showAttendance: boolean;
  showTeacherRemarks: boolean;
  showRemarksLines: boolean;
  showSignatureLines: boolean;
  // Remarks config
  remarksLabel: string;
  remarksLineCount: number;
  // Signatures
  sig1Label: string;
  sig2Label: string;
  sig3Label: string;
  // Footer
  footerText: string;
}

const DEFAULT_SETTINGS: CardSettings = {
  schoolName: "",
  schoolAddress: "",
  schoolPhone: "",
  cardTitle: "Result Intimation Card",
  academicYear: "",
  accentColor: "#111827",
  showPhotoBox: true,
  showPosition: true,
  showPromotionStatus: true,
  showAttendance: true,
  showTeacherRemarks: true,
  showRemarksLines: true,
  remarksLabel: "Class Teacher Remarks",
  remarksLineCount: 2,
  showSignatureLines: true,
  sig1Label: "Teacher's Signature",
  sig2Label: "Examination Controller Signature",
  sig3Label: "Principal's Signature",
  footerText: "",
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function gradeColor(grade: string | null) {
  if (!grade) return "text-muted-foreground";
  if (grade.startsWith("A")) return "text-emerald-600 font-bold";
  if (grade.startsWith("B")) return "text-blue-600 font-semibold";
  if (grade.startsWith("C")) return "text-amber-600 font-semibold";
  if (grade.startsWith("D")) return "text-orange-500 font-semibold";
  return "text-red-600 font-semibold";
}

function gradeBadgeVariant(grade: string | null): "default" | "secondary" | "destructive" | "outline" {
  if (!grade) return "outline";
  if (grade.startsWith("A")) return "default";
  if (grade.startsWith("B") || grade.startsWith("C")) return "secondary";
  return "destructive";
}

function getAllSubjectNames(students: StudentResult[]): string[] {
  const s = new Set<string>();
  for (const st of students) for (const sub of st.subjects) s.add(sub.subjectName);
  return Array.from(s).sort();
}

// Convert a number (incl. one decimal e.g. 291.5) to uppercase words for "marks in words"
function numberToWords(num: number): string {
  if (num == null || isNaN(num)) return "";
  const ones = ["ZERO","ONE","TWO","THREE","FOUR","FIVE","SIX","SEVEN","EIGHT","NINE","TEN",
    "ELEVEN","TWELVE","THIRTEEN","FOURTEEN","FIFTEEN","SIXTEEN","SEVENTEEN","EIGHTEEN","NINETEEN"];
  const tens = ["","","TWENTY","THIRTY","FORTY","FIFTY","SIXTY","SEVENTY","EIGHTY","NINETY"];

  function below1000(n: number): string {
    let str = "";
    if (n >= 100) { str += ones[Math.floor(n / 100)] + " HUNDRED"; n %= 100; if (n) str += " "; }
    if (n >= 20) { str += tens[Math.floor(n / 10)]; n %= 10; if (n) str += "-" + ones[n]; }
    else if (n > 0) { str += ones[n]; }
    return str;
  }

  function intToWords(n: number): string {
    if (n === 0) return "ZERO";
    let str = "";
    const crore = Math.floor(n / 10000000); n %= 10000000;
    const lakh = Math.floor(n / 100000); n %= 100000;
    const thousand = Math.floor(n / 1000); n %= 1000;
    if (crore) str += below1000(crore) + " CRORE ";
    if (lakh) str += below1000(lakh) + " LAKH ";
    if (thousand) str += below1000(thousand) + " THOUSAND ";
    if (n) str += below1000(n);
    return str.trim();
  }

  const whole = Math.floor(num);
  const decimal = Math.round((num - whole) * 10);
  let words = intToWords(whole);
  if (decimal > 0) words += " POINT " + ones[decimal];
  return words;
}

function formatDate(d: Date): string {
  const day = String(d.getDate()).padStart(2, "0");
  const month = d.toLocaleString("en-US", { month: "short" });
  return `${day}-${month}-${d.getFullYear()}`;
}

// ── Print HTML ────────────────────────────────────────────────────────────────

function buildPrintHtml(students: StudentResult[], data: ClassResultData, settings: CardSettings) {
  const allSubjects = getAllSubjectNames(students);

  const schoolName = settings.schoolName || data.school?.name || "School Name";
  const schoolAddress = settings.schoolAddress || data.school?.address || "";
  const schoolPhone = settings.schoolPhone || data.school?.phone || "";
  const logoUrl = data.school?.logoUrl || "";
  const sessionName = data.sessionName || settings.academicYear || "";
  const termLine = [data.termName, sessionName].filter(Boolean).join(" ");
  const resultDate = formatDate(new Date());

  const cardHtml = (s: StudentResult) => {
    const subjectRows = allSubjects.map((name, idx) => {
      const sub = s.subjects.find(x => x.subjectName === name);
      if (!sub) {
        return `<tr>
          <td class="c">${idx + 1}</td><td>${name}</td>
          <td class="c">—</td><td class="c">—</td><td class="c">—</td><td class="c">—</td><td class="c">—</td>
        </tr>`;
      }
      const status = sub.isAbsent ? "ABSENT" : (sub.status ?? ((sub.percentage ?? 0) >= 40 ? "PASS" : "FAIL"));
      return `<tr>
        <td class="c">${idx + 1}</td>
        <td>${name}</td>
        <td class="c">${sub.max}</td>
        <td class="c">${sub.isAbsent ? "—" : sub.obtained}</td>
        <td class="c">${sub.percentage != null ? sub.percentage + "%" : "—"}</td>
        <td class="c">${status}</td>
        <td class="c b">${sub.grade ?? "—"}</td>
      </tr>`;
    }).join("");

    const result = s.result ?? ((s.percentage ?? 0) >= 40 ? "PASS" : "FAIL");
    const marksWords = numberToWords(s.totalObtained);
    const att = s.attendance;
    const classSec = `${data.className}${s.sectionName ? ": " + s.sectionName : ""}`;

    const infoRow = (l1: string, v1: string, l2: string, v2: string) => `
      <tr>
        <td class="lbl">${l1}</td><td class="val">${v1 || "&nbsp;"}</td>
        <td class="lbl">${l2}</td><td class="val">${v2 || "&nbsp;"}</td>
      </tr>`;

    const photoCell = settings.showPhotoBox
      ? `<div class="photo">${s.photoUrl ? `<img src="${s.photoUrl}" alt="photo"/>` : ""}</div>`
      : "";

    return `
    <div class="card">
      <!-- Header -->
      <div class="hdr">
        ${logoUrl ? `<img class="logo" src="${logoUrl}" alt="logo"/>` : ""}
        <div class="hdr-text">
          <div class="sname">${schoolName}</div>
          ${schoolAddress ? `<div class="saddr">${schoolAddress}</div>` : ""}
          ${schoolPhone ? `<div class="saddr">Ph: ${schoolPhone}</div>` : ""}
        </div>
      </div>

      <div class="title">${settings.cardTitle.toUpperCase()}</div>
      ${termLine ? `<div class="subtitle">${termLine}</div>` : ""}

      <!-- Student info box -->
      <div class="info-box">
        <table class="info-tbl">
          <tr>
            <td class="lbl">Student's Name</td><td class="val" colspan="3">${s.studentName}</td>
          </tr>
          <tr>
            <td class="lbl">Father's Name</td><td class="val" colspan="3">${s.fatherName ?? "&nbsp;"}</td>
          </tr>
          ${infoRow("Class/Sec", classSec, "Roll No.", s.rollNo ?? "")}
          ${infoRow("Session", sessionName, "Group", s.gender ?? "")}
          ${infoRow("Adm/GR No.", s.admissionNo ?? "", "Comp No.", s.admissionNo ?? "")}
        </table>
        ${photoCell}
      </div>

      <!-- Marks table -->
      <table class="marks">
        <thead><tr>
          <th class="c" style="width:6%">Sr.</th>
          <th style="width:34%">Subject</th>
          <th class="c" style="width:11%">Total</th>
          <th class="c" style="width:13%">Obtained</th>
          <th class="c" style="width:14%">Percentage</th>
          <th class="c" style="width:12%">Status</th>
          <th class="c" style="width:10%">Grade</th>
        </tr></thead>
        <tbody>${subjectRows}</tbody>
        <tr class="total">
          <td class="c"></td>
          <td class="b">Total</td>
          <td class="c b">${s.totalMax}</td>
          <td class="c b">${s.totalObtained}</td>
          <td class="c b">${s.percentage != null ? s.percentage + "%" : "—"}</td>
          <td class="c b">${result}</td>
          <td class="c b">${s.grade ?? "—"}</td>
        </tr>
      </table>

      <!-- Marks in words -->
      <div class="words">
        <span class="words-lbl">(Marks in words)</span>
        <span class="words-val">The candidate is <b>${result}</b> and obtained marks (${marksWords})</span>
      </div>

      <!-- Grade / Remarks / Result Date + Teacher remarks -->
      <table class="remarks-box">
        <tr>
          <td class="grade-cell"><b>Grade :</b>${s.grade ?? "—"}</td>
          <td class="rem-cell">
            <b>Remarks :</b>${s.teacherRemarks ?? "Keep up the good work and aim for even greater success."}
          </td>
          <td class="date-cell"><b>Result Date :</b>${resultDate}</td>
        </tr>
        ${settings.showTeacherRemarks ? `<tr>
          <td class="lbl" style="white-space:nowrap"><b>Teacher's Remarks:</b></td>
          <td colspan="2" class="tr-text">${s.teacherRemarks ?? "&nbsp;"}</td>
        </tr>` : ""}
      </table>

      <!-- Attendance summary -->
      ${settings.showAttendance ? `
      <table class="att">
        <tr><td colspan="5" class="att-title">Attendance Summary (${resultDate} - ${resultDate})</td></tr>
        <tr>
          <td><b>Present:</b> ${att.presentDays}</td>
          <td><b>Absent:</b> ${att.absentDays}</td>
          <td><b>Leaves:</b> </td>
          <td><b>Short Leave:</b> </td>
          <td><b>Late:</b> ${att.lateDays}</td>
        </tr>
      </table>` : ""}

      <!-- Signatures -->
      ${settings.showSignatureLines ? `
      <div class="sigs">
        ${[settings.sig1Label, settings.sig2Label, settings.sig3Label].map(lbl => `
        <div class="sig">
          <div class="sig-line"></div>
          <div class="sig-lbl">${lbl}</div>
        </div>`).join("")}
      </div>` : ""}

      ${settings.footerText ? `<div class="footer">${settings.footerText}</div>` : ""}
    </div>`;
  };

  return `<!DOCTYPE html><html><head>
  <title>${settings.cardTitle} — ${data.className}</title>
  <style>
    @page{size:A4;margin:10mm}
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:'Times New Roman',Georgia,serif;font-size:12px;color:#000;background:#e5e7eb}
    .card{width:190mm;min-height:277mm;margin:8mm auto;background:#fff;padding:8mm 10mm;border:1px solid #ccc}
    .hdr{display:flex;align-items:center;justify-content:center;gap:14px;position:relative;min-height:60px}
    .logo{position:absolute;left:0;top:0;width:64px;height:64px;object-fit:contain}
    .hdr-text{text-align:center}
    .sname{font-size:22px;font-weight:700}
    .saddr{font-size:12px;margin-top:2px}
    .title{text-align:center;font-size:15px;font-weight:700;letter-spacing:1px;margin-top:22px}
    .subtitle{text-align:center;font-size:12px;margin-top:2px}
    .info-box{position:relative;border:1px solid #000;border-radius:10px;margin-top:14px;padding:10px 14px;min-height:120px}
    .info-tbl{width:78%;border-collapse:collapse}
    .info-tbl td{padding:5px 4px;font-size:12px;vertical-align:bottom}
    .info-tbl .lbl{width:110px;color:#000}
    .info-tbl .val{font-weight:700;border-bottom:1px solid #000;min-width:120px}
    .photo{position:absolute;right:18px;top:50%;transform:translateY(-50%);width:90px;height:104px;border:1px solid #999;border-radius:6px;overflow:hidden;background:#f3f4f6;display:flex;align-items:center;justify-content:center}
    .photo img{width:100%;height:100%;object-fit:cover}
    .marks{width:100%;border-collapse:collapse;margin-top:16px;font-size:12px}
    .marks th,.marks td{border:1px solid #000;padding:6px 8px;text-align:left}
    .marks th{background:#fff;font-weight:700}
    .marks .c{text-align:center}
    .marks .b{font-weight:700}
    .marks .total td{background:#bdbdbd;font-weight:700}
    .words{margin-top:12px;font-size:12px}
    .words-lbl{text-decoration:underline}
    .words-val{margin-left:10px;font-weight:700}
    .remarks-box{width:100%;border-collapse:collapse;margin-top:14px;font-size:11px}
    .remarks-box td{border:1px solid #000;padding:6px 8px;vertical-align:top}
    .grade-cell{width:18%;white-space:nowrap}
    .rem-cell{width:55%}
    .date-cell{width:27%;white-space:nowrap}
    .tr-text{font-size:11px}
    .att{width:100%;border-collapse:collapse;margin-top:0;font-size:11px}
    .att td{border:1px solid #000;padding:6px 8px}
    .att-title{text-align:center;font-weight:700}
    .sigs{display:flex;justify-content:space-between;margin-top:70px;gap:30px}
    .sig{flex:1;text-align:center}
    .sig-line{border-top:1px solid #000;margin:0 10px}
    .sig-lbl{font-size:11px;margin-top:4px}
    .footer{text-align:center;font-size:10px;color:#555;margin-top:18px}
    @media print{
      body{background:#fff}
      .card{width:100%;min-height:auto;margin:0;border:none;padding:0;page-break-after:always}
      .card:last-child{page-break-after:auto}
    }
  </style>
  </head><body>${students.map(cardHtml).join("")}</body></html>`;
}

// ── Card Designer Dialog ───────────────────────────────────────────────────────

function CardDesignerDialog({
  open,
  onClose,
  settings,
  onSave,
  sampleStudent,
  data,
  subjectNames,
}: {
  open: boolean;
  onClose: () => void;
  settings: CardSettings;
  onSave: (s: CardSettings) => void;
  sampleStudent: StudentResult | null;
  data: ClassResultData | null;
  subjectNames: string[];
}) {
  const [draft, setDraft] = useState<CardSettings>(settings);
  const set = (patch: Partial<CardSettings>) => setDraft(d => ({ ...d, ...patch }));

  // Reset draft when dialog opens
  const handleOpenChange = (o: boolean) => {
    if (o) setDraft(settings);
    else onClose();
  };

  const handleSave = () => { onSave(draft); onClose(); };

  const previewData = data ?? {
    classId: "", className: "Grade 5A", termId: null, termName: "Mid-Term",
    totalStudents: 30, totalDays: 120, students: [],
  };
  const previewStudent: StudentResult = sampleStudent ?? {
    studentId: "", studentName: "Sample Student", rollNo: "001",
    subjects: [
      { subjectName: "Mathematics", obtained: 87, max: 100, percentage: 87, grade: "A", isAbsent: false },
      { subjectName: "English", obtained: 74, max: 100, percentage: 74, grade: "B+", isAbsent: false },
      { subjectName: "Science", obtained: 91, max: 100, percentage: 91, grade: "A+", isAbsent: false },
    ],
    totalObtained: 252, totalMax: 300, percentage: 84, grade: "A",
    rank: 3,
    attendance: { totalDays: 120, presentDays: 112, lateDays: 4, absentDays: 8, percentage: 93.3 },
    teacherRemarks: "Excellent student. Shows great enthusiasm in class.",
  };

  const previewSubjects = sampleStudent
    ? subjectNames
    : ["Mathematics", "English", "Science"];

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-6xl max-h-[92vh] p-0 overflow-hidden">
        <DialogHeader className="px-6 pt-5 pb-3 border-b">
          <DialogTitle className="flex items-center gap-2 text-base">
            <LayoutTemplate className="h-4 w-4 text-blue-600" />
            Manage Result Card Template
          </DialogTitle>
        </DialogHeader>

        <div className="flex overflow-hidden" style={{ height: "calc(92vh - 120px)" }}>
          {/* ── Left: settings ── */}
          <div className="w-80 border-r overflow-y-auto flex-shrink-0">
            <Tabs defaultValue="school" className="h-full">
              <TabsList className="w-full rounded-none border-b px-3 pt-2 pb-0 h-auto gap-1 justify-start bg-transparent">
                <TabsTrigger value="school" className="text-xs gap-1 rounded-t rounded-b-none data-[state=active]:bg-white data-[state=active]:shadow-sm"><School className="h-3 w-3" />School</TabsTrigger>
                <TabsTrigger value="sections" className="text-xs gap-1 rounded-t rounded-b-none data-[state=active]:bg-white data-[state=active]:shadow-sm"><LayoutTemplate className="h-3 w-3" />Sections</TabsTrigger>
              </TabsList>

              {/* School Info tab */}
              <TabsContent value="school" className="px-4 pt-4 space-y-3 mt-0">
                <div className="space-y-1">
                  <Label className="text-xs font-medium">School Name</Label>
                  <Input value={draft.schoolName} onChange={e => set({ schoolName: e.target.value })} className="h-8 text-sm" placeholder="e.g. Bright Future Academy" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-medium">School Address</Label>
                  <Input value={draft.schoolAddress} onChange={e => set({ schoolAddress: e.target.value })} className="h-8 text-sm" placeholder="Street, City" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-medium">Phone / Email</Label>
                  <Input value={draft.schoolPhone} onChange={e => set({ schoolPhone: e.target.value })} className="h-8 text-sm" placeholder="+92-xxx-xxxxxxx" />
                </div>
                <Separator />
                <div className="space-y-1">
                  <Label className="text-xs font-medium">Card Title</Label>
                  <Input value={draft.cardTitle} onChange={e => set({ cardTitle: e.target.value })} className="h-8 text-sm" placeholder="Result Card" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-medium">Academic Year</Label>
                  <Input value={draft.academicYear} onChange={e => set({ academicYear: e.target.value })} className="h-8 text-sm" placeholder="e.g. 2025–2026" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-medium">Footer Text</Label>
                  <Input value={draft.footerText} onChange={e => set({ footerText: e.target.value })} className="h-8 text-sm" placeholder="e.g. May God bless you with success" />
                </div>
              </TabsContent>

              {/* Sections tab */}
              <TabsContent value="sections" className="px-4 pt-4 space-y-3 mt-0">
                <p className="text-[11px] text-muted-foreground">Toggle which sections appear on the result card.</p>
                {([
                  ["showPhotoBox",       "Student Photo"],
                  ["showAttendance",     "Attendance Summary"],
                  ["showTeacherRemarks", "Teacher's Remarks (from DB)"],
                  ["showSignatureLines", "Signature Lines"],
                ] as [keyof CardSettings, string][]).map(([key, label]) => (
                  <div key={key} className="flex items-center justify-between">
                    <Label htmlFor={key} className="text-xs cursor-pointer">{label}</Label>
                    <Switch id={key} checked={draft[key] as boolean}
                      onCheckedChange={v => set({ [key]: v })} />
                  </div>
                ))}

                {draft.showSignatureLines && (
                  <>
                    <Separator />
                    <p className="text-[11px] text-muted-foreground font-medium">Signature Labels</p>
                    {(["sig1Label", "sig2Label", "sig3Label"] as (keyof CardSettings)[]).map((k, i) => (
                      <div key={k} className="space-y-1">
                        <Label className="text-xs">Signature {i + 1}</Label>
                        <Input value={draft[k] as string} onChange={e => set({ [k]: e.target.value })} className="h-8 text-sm" />
                      </div>
                    ))}
                  </>
                )}
              </TabsContent>

            </Tabs>
          </div>

          {/* ── Right: live preview ── */}
          <div className="flex-1 bg-slate-100 overflow-auto p-6">
            <p className="text-xs text-muted-foreground text-center mb-3 font-medium uppercase tracking-wide">Live Preview</p>
            <div className="origin-top-left" style={{ transform: "scale(0.6)", width: "166.67%", transformOrigin: "top center" }}>
              <ResultCardView
                student={previewStudent}
                data={previewData}
                subjectNames={previewSubjects}
                settings={draft}
              />
            </div>
          </div>
        </div>

        <DialogFooter className="px-6 py-3 border-t bg-white">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave}>
            <CheckCircle className="h-4 w-4 mr-1" />Apply Settings
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Main Component ─────────────────────────────────────────────────────────────

export default function ResultCardManagementTab() {
  const { toast } = useToast();

  const { data: classes } = useListClasses({ query: { queryKey: getListClassesQueryKey() } });
  const { data: terms }   = useListTerms({ query: { queryKey: getListTermsQueryKey() } });

  const [classId, setClassId]             = useState("");
  const [termId, setTermId]               = useState("all");
  const [data, setData]                   = useState<ClassResultData | null>(null);
  const [loading, setLoading]             = useState(false);
  const [view, setView]                   = useState<"ranking" | "card">("ranking");
  const [selectedIdx, setSelectedIdx]     = useState(0);
  const [designerOpen, setDesignerOpen]   = useState(false);
  const [settings, setSettings]           = useState<CardSettings>(DEFAULT_SETTINGS);

  const subjectNames = useMemo(() => (data ? getAllSubjectNames(data.students) : []), [data]);

  const loadResults = useCallback(async () => {
    if (!classId) { toast({ title: "Select a class first", variant: "destructive" }); return; }
    setLoading(true);
    try {
      const params = new URLSearchParams({ classId });
      if (termId && termId !== "all") params.set("termId", termId);
      const res = await fetch(`/api/exams/class-result-cards?${params}`);
      if (!res.ok) throw new Error(await res.text());
      setData(await res.json());
      setSelectedIdx(0);
    } catch (e) {
      toast({ title: "Failed to load results", description: String(e), variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [classId, termId, toast]);

  const printCard = (student: StudentResult) => {
    if (!data) return;
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(buildPrintHtml([student], data, settings));
    w.document.close(); w.print();
  };

  const printAll = () => {
    if (!data?.students.length) return;
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(buildPrintHtml(data.students, data, settings));
    w.document.close(); w.print();
  };

  const selectedStudent = data?.students[selectedIdx] ?? null;
  const passCount = data ? data.students.filter(s => (s.percentage ?? 0) >= 40).length : 0;
  const topScore  = data ? Math.max(...data.students.map(s => s.percentage ?? 0), 0) : 0;
  const avgScore  = data?.students.length
    ? Math.round(data.students.reduce((a, s) => a + (s.percentage ?? 0), 0) / data.students.length * 10) / 10
    : 0;

  return (
    <div className="space-y-4">
      {/* Designer dialog */}
      <CardDesignerDialog
        open={designerOpen}
        onClose={() => setDesignerOpen(false)}
        settings={settings}
        onSave={setSettings}
        sampleStudent={data?.students[0] ?? null}
        data={data}
        subjectNames={subjectNames}
      />

      {/* ── Filter + action bar ── */}
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-40">
          <Label className="text-xs mb-1 block text-muted-foreground">Class</Label>
          <Select value={classId} onValueChange={v => { setClassId(v); setData(null); }}>
            <SelectTrigger><SelectValue placeholder="Select class..." /></SelectTrigger>
            <SelectContent>{classes?.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="flex-1 min-w-40">
          <Label className="text-xs mb-1 block text-muted-foreground">Term</Label>
          <Select value={termId} onValueChange={v => { setTermId(v); setData(null); }}>
            <SelectTrigger><SelectValue placeholder="All terms" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Terms</SelectItem>
              {terms?.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <Button onClick={loadResults} disabled={loading || !classId}>
          {loading ? <RefreshCw className="h-4 w-4 mr-1 animate-spin" /> : <BarChart3 className="h-4 w-4 mr-1" />}
          Load Results
        </Button>
        <Button variant="outline" onClick={() => setDesignerOpen(true)}>
          <LayoutTemplate className="h-4 w-4 mr-1" />Manage Result Card
        </Button>
        {data && (
          <Button variant="outline" onClick={printAll}>
            <Printer className="h-4 w-4 mr-1" />Print All ({data.totalStudents})
          </Button>
        )}
      </div>

      {loading && <Skeleton className="h-64 rounded-md" />}

      {!loading && !data && (
        <div className="text-center py-20 text-muted-foreground border rounded-md border-dashed">
          <Award className="h-10 w-10 mx-auto mb-3 opacity-30" />
          <p className="font-medium">Select a class and load results</p>
          <p className="text-sm mt-1">Use <strong>Manage Result Card</strong> to design your card template</p>
        </div>
      )}

      {!loading && data && (
        <div className="space-y-4">
          {/* Stats */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { icon: <Users className="h-4 w-4 text-blue-500" />, label: "Students", value: String(data.totalStudents), sub: null, cls: "" },
              { icon: <CheckCircle className="h-4 w-4 text-emerald-500" />, label: "Pass", value: String(passCount), sub: `${data.totalStudents > 0 ? Math.round(passCount / data.totalStudents * 100) : 0}% pass rate`, cls: "text-emerald-600" },
              { icon: <Trophy className="h-4 w-4 text-amber-500" />, label: "Top Score", value: `${topScore}%`, sub: null, cls: "text-amber-600" },
              { icon: <TrendingUp className="h-4 w-4 text-violet-500" />, label: "Class Avg", value: `${avgScore}%`, sub: null, cls: "text-violet-600" },
            ].map(({ icon, label, value, sub, cls }) => (
              <Card key={label}>
                <CardContent className="pt-4 pb-3">
                  <div className="flex items-center gap-2">{icon}<span className="text-xs text-muted-foreground">{label}</span></div>
                  <p className={`text-2xl font-bold mt-1 ${cls}`}>{value}</p>
                  {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
                </CardContent>
              </Card>
            ))}
          </div>

          {/* View tabs */}
          <Tabs value={view} onValueChange={v => setView(v as "ranking" | "card")}>
            <TabsList>
              <TabsTrigger value="ranking" className="gap-1 text-xs"><List className="h-3.5 w-3.5" />Class Ranking</TabsTrigger>
              <TabsTrigger value="card" className="gap-1 text-xs"><CreditCard className="h-3.5 w-3.5" />Card Preview</TabsTrigger>
            </TabsList>

            <Separator className="my-3" />

            {/* ── Ranking ── */}
            <TabsContent value="ranking" className="mt-0">
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40">
                      <TableHead className="w-12 text-center">#</TableHead>
                      <TableHead>Student</TableHead>
                      <TableHead className="text-center w-14">Roll</TableHead>
                      {subjectNames.map(n => <TableHead key={n} className="text-center min-w-16 text-xs">{n}</TableHead>)}
                      <TableHead className="text-center">Total</TableHead>
                      <TableHead className="text-center">%</TableHead>
                      <TableHead className="text-center">Grade</TableHead>
                      <TableHead className="text-center w-16">Att.</TableHead>
                      <TableHead className="text-center w-20">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.students.map((s, idx) => {
                      const isPassing = (s.percentage ?? 0) >= 40;
                      const attOk = ((s.attendance?.percentage) ?? 0) >= 75;
                      return (
                        <TableRow key={s.studentId} className={idx % 2 === 0 ? "" : "bg-muted/20"}>
                          <TableCell className="text-center font-bold">
                            {s.rank === 1 ? <Trophy className="h-4 w-4 text-amber-500 mx-auto" /> :
                             s.rank === 2 ? <Medal className="h-4 w-4 text-slate-400 mx-auto" /> :
                             s.rank === 3 ? <Medal className="h-4 w-4 text-amber-700 mx-auto" /> :
                             <span className="text-muted-foreground text-xs">{s.rank}</span>}
                          </TableCell>
                          <TableCell>
                            <p className="font-medium text-sm">{s.studentName}</p>
                            {s.teacherRemarks && (
                              <p className="text-xs text-muted-foreground italic truncate max-w-40">{s.teacherRemarks}</p>
                            )}
                          </TableCell>
                          <TableCell className="text-center text-xs text-muted-foreground">{s.rollNo ?? "—"}</TableCell>
                          {subjectNames.map(n => {
                            const sub = s.subjects.find(x => x.subjectName === n);
                            return (
                              <TableCell key={n} className="text-center text-xs">
                                {sub ? (sub.isAbsent ? <span className="text-red-400">Ab</span> :
                                  <div><div className="font-semibold">{sub.obtained}</div><div className="text-muted-foreground">/{sub.max}</div></div>
                                ) : "—"}
                              </TableCell>
                            );
                          })}
                          <TableCell className="text-center font-semibold text-sm">{s.totalObtained}/{s.totalMax}</TableCell>
                          <TableCell className="text-center">
                            <span className={isPassing ? "text-emerald-600 font-semibold" : "text-red-600 font-semibold"}>
                              {s.percentage != null ? `${s.percentage}%` : "—"}
                            </span>
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge variant={gradeBadgeVariant(s.grade)}>{s.grade ?? "—"}</Badge>
                          </TableCell>
                          <TableCell className="text-center text-xs">
                            {s.attendance.totalDays > 0 ? (
                              <span className={attOk ? "text-emerald-600 font-medium" : "text-red-500 font-medium"}>
                                {s.attendance.percentage}%
                              </span>
                            ) : <span className="text-muted-foreground">—</span>}
                          </TableCell>
                          <TableCell className="text-center">
                            <div className="flex items-center gap-1 justify-center">
                              <Button variant="ghost" size="icon" className="h-7 w-7"
                                onClick={() => { setSelectedIdx(idx); setView("card"); }} title="Preview">
                                <Eye className="h-3.5 w-3.5" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-7 w-7"
                                onClick={() => printCard(s)} title="Print">
                                <Printer className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>

            {/* ── Card preview ── */}
            <TabsContent value="card" className="mt-0">
              {selectedStudent && (
                <div className="space-y-4">
                  <div className="flex items-center gap-3 flex-wrap">
                    <Button variant="outline" size="sm" disabled={selectedIdx === 0}
                      onClick={() => setSelectedIdx(i => i - 1)}>
                      <ChevronLeft className="h-4 w-4 mr-1" />Prev
                    </Button>
                    <Select value={String(selectedIdx)} onValueChange={v => setSelectedIdx(Number(v))}>
                      <SelectTrigger className="w-52"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {data.students.map((s, i) => (
                          <SelectItem key={s.studentId} value={String(i)}>#{s.rank} — {s.studentName}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button variant="outline" size="sm" disabled={selectedIdx === data.students.length - 1}
                      onClick={() => setSelectedIdx(i => i + 1)}>
                      Next<ChevronRight className="h-4 w-4 ml-1" />
                    </Button>
                    <div className="ml-auto flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => setDesignerOpen(true)}>
                        <Settings2 className="h-4 w-4 mr-1" />Design Card
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => printCard(selectedStudent)}>
                        <Printer className="h-4 w-4 mr-1" />Print This
                      </Button>
                      <Button variant="outline" size="sm" onClick={printAll}>
                        <Download className="h-4 w-4 mr-1" />Print All
                      </Button>
                    </div>
                  </div>
                  <ResultCardView student={selectedStudent} data={data} subjectNames={subjectNames} settings={settings} />
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      )}
    </div>
  );
}

// ── Result Card View (screen) ──────────────────────────────────────────────────

function ResultCardView({
  student: s, data, subjectNames, settings,
}: {
  student: StudentResult;
  data: ClassResultData;
  subjectNames: string[];
  settings: CardSettings;
}) {
  const result = s.result ?? ((s.percentage ?? 0) >= 40 ? "PASS" : "FAIL");
  const schoolName = settings.schoolName || data.school?.name || "School Name";
  const schoolAddress = settings.schoolAddress || data.school?.address || "";
  const schoolPhone = settings.schoolPhone || data.school?.phone || "";
  const logoUrl = data.school?.logoUrl || "";
  const sessionName = data.sessionName || settings.academicYear || "";
  const termLine = [data.termName, sessionName].filter(Boolean).join(" ");
  const resultDate = formatDate(new Date());
  const classSec = `${data.className}${s.sectionName ? ": " + s.sectionName : ""}`;
  const marksWords = numberToWords(s.totalObtained);

  const InfoRow = ({ l1, v1, l2, v2 }: { l1: string; v1: string; l2: string; v2: string }) => (
    <tr>
      <td className="py-1.5 pr-2 align-bottom text-gray-800 w-[110px]">{l1}</td>
      <td className="py-1.5 pr-6 align-bottom font-bold border-b border-black min-w-[110px]">{v1 || "\u00A0"}</td>
      <td className="py-1.5 pr-2 align-bottom text-gray-800 w-[90px]">{l2}</td>
      <td className="py-1.5 align-bottom font-bold border-b border-black min-w-[90px]">{v2 || "\u00A0"}</td>
    </tr>
  );

  return (
    <div className="mx-auto bg-white text-black border border-gray-300 shadow-md p-8" style={{ maxWidth: "210mm", fontFamily: "'Times New Roman', Georgia, serif" }}>
      {/* Header */}
      <div className="relative flex items-center justify-center min-h-[64px]">
        {logoUrl && <img src={logoUrl} alt="logo" className="absolute left-0 top-0 w-16 h-16 object-contain" />}
        <div className="text-center">
          <p className="text-2xl font-bold">{schoolName}</p>
          {schoolAddress && <p className="text-sm mt-0.5">{schoolAddress}</p>}
          {schoolPhone && <p className="text-sm">Ph: {schoolPhone}</p>}
        </div>
      </div>

      {/* Title */}
      <div className="text-center mt-6">
        <p className="text-base font-bold tracking-wide">{settings.cardTitle.toUpperCase()}</p>
        {termLine && <p className="text-sm mt-0.5">{termLine}</p>}
      </div>

      {/* Student info box */}
      <div className="relative border border-black rounded-xl mt-4 px-4 py-3 min-h-[130px]">
        <table className="w-[78%] border-collapse text-sm">
          <tbody>
            <tr>
              <td className="py-1.5 pr-2 align-bottom text-gray-800 w-[110px]">Student's Name</td>
              <td className="py-1.5 align-bottom font-bold border-b border-black" colSpan={3}>{s.studentName}</td>
            </tr>
            <tr>
              <td className="py-1.5 pr-2 align-bottom text-gray-800">Father's Name</td>
              <td className="py-1.5 align-bottom font-bold border-b border-black" colSpan={3}>{s.fatherName || "\u00A0"}</td>
            </tr>
            <InfoRow l1="Class/Sec" v1={classSec} l2="Roll No." v2={s.rollNo ?? ""} />
            <InfoRow l1="Session" v1={sessionName} l2="Group" v2={s.gender ?? ""} />
            <InfoRow l1="Adm/GR No." v1={s.admissionNo ?? ""} l2="Comp No." v2={s.admissionNo ?? ""} />
          </tbody>
        </table>
        {settings.showPhotoBox && (
          <div className="absolute right-5 top-1/2 -translate-y-1/2 w-[90px] h-[104px] border border-gray-400 rounded-md overflow-hidden bg-gray-100 flex items-center justify-center">
            {s.photoUrl ? <img src={s.photoUrl} alt="student" className="w-full h-full object-cover" /> : <Users className="h-8 w-8 text-gray-300" />}
          </div>
        )}
      </div>

      {/* Marks table */}
      <table className="w-full border-collapse mt-4 text-sm">
        <thead>
          <tr>
            <th className="border border-black px-2 py-1.5 text-center font-bold w-[6%]">Sr.</th>
            <th className="border border-black px-2 py-1.5 text-left font-bold w-[34%]">Subject</th>
            <th className="border border-black px-2 py-1.5 text-center font-bold w-[11%]">Total</th>
            <th className="border border-black px-2 py-1.5 text-center font-bold w-[13%]">Obtained</th>
            <th className="border border-black px-2 py-1.5 text-center font-bold w-[14%]">Percentage</th>
            <th className="border border-black px-2 py-1.5 text-center font-bold w-[12%]">Status</th>
            <th className="border border-black px-2 py-1.5 text-center font-bold w-[10%]">Grade</th>
          </tr>
        </thead>
        <tbody>
          {subjectNames.map((n, i) => {
            const sub = s.subjects.find(x => x.subjectName === n);
            const status = sub ? (sub.isAbsent ? "ABSENT" : (sub.status ?? ((sub.percentage ?? 0) >= 40 ? "PASS" : "FAIL"))) : "—";
            return (
              <tr key={n}>
                <td className="border border-black px-2 py-1.5 text-center">{i + 1}</td>
                <td className="border border-black px-2 py-1.5">{n}</td>
                <td className="border border-black px-2 py-1.5 text-center">{sub?.max ?? "—"}</td>
                <td className="border border-black px-2 py-1.5 text-center">{sub ? (sub.isAbsent ? "—" : sub.obtained) : "—"}</td>
                <td className="border border-black px-2 py-1.5 text-center">{sub?.percentage != null ? `${sub.percentage}%` : "—"}</td>
                <td className="border border-black px-2 py-1.5 text-center">{status}</td>
                <td className="border border-black px-2 py-1.5 text-center font-bold">{sub?.grade ?? "—"}</td>
              </tr>
            );
          })}
          <tr style={{ background: "#bdbdbd" }} className="font-bold">
            <td className="border border-black px-2 py-1.5 text-center"></td>
            <td className="border border-black px-2 py-1.5">Total</td>
            <td className="border border-black px-2 py-1.5 text-center">{s.totalMax}</td>
            <td className="border border-black px-2 py-1.5 text-center">{s.totalObtained}</td>
            <td className="border border-black px-2 py-1.5 text-center">{s.percentage != null ? `${s.percentage}%` : "—"}</td>
            <td className="border border-black px-2 py-1.5 text-center">{result}</td>
            <td className="border border-black px-2 py-1.5 text-center">{s.grade ?? "—"}</td>
          </tr>
        </tbody>
      </table>

      {/* Marks in words */}
      <div className="mt-3 text-sm">
        <span className="underline">(Marks in words)</span>
        <span className="ml-2 font-bold">The candidate is {result} and obtained marks ({marksWords})</span>
      </div>

      {/* Grade / Remarks / Result Date + Teacher remarks */}
      <table className="w-full border-collapse mt-3 text-xs">
        <tbody>
          <tr>
            <td className="border border-black px-2 py-1.5 align-top whitespace-nowrap w-[18%]"><b>Grade :</b>{s.grade ?? "—"}</td>
            <td className="border border-black px-2 py-1.5 align-top w-[55%]"><b>Remarks :</b>{s.teacherRemarks ?? "Keep up the good work and aim for even greater success."}</td>
            <td className="border border-black px-2 py-1.5 align-top whitespace-nowrap w-[27%]"><b>Result Date :</b>{resultDate}</td>
          </tr>
          {settings.showTeacherRemarks && (
            <tr>
              <td className="border border-black px-2 py-1.5 align-top whitespace-nowrap"><b>Teacher's Remarks:</b></td>
              <td className="border border-black px-2 py-1.5 align-top" colSpan={2}>{s.teacherRemarks || "\u00A0"}</td>
            </tr>
          )}
        </tbody>
      </table>

      {/* Attendance summary */}
      {settings.showAttendance && (
        <table className="w-full border-collapse text-xs">
          <tbody>
            <tr><td className="border border-black px-2 py-1.5 text-center font-bold" colSpan={5}>Attendance Summary ({resultDate} - {resultDate})</td></tr>
            <tr>
              <td className="border border-black px-2 py-1.5"><b>Present:</b> {s.attendance.presentDays}</td>
              <td className="border border-black px-2 py-1.5"><b>Absent:</b> {s.attendance.absentDays}</td>
              <td className="border border-black px-2 py-1.5"><b>Leaves:</b> </td>
              <td className="border border-black px-2 py-1.5"><b>Short Leave:</b> </td>
              <td className="border border-black px-2 py-1.5"><b>Late:</b> {s.attendance.lateDays}</td>
            </tr>
          </tbody>
        </table>
      )}

      {/* Signatures */}
      {settings.showSignatureLines && (
        <div className="flex justify-between gap-8 mt-20">
          {[settings.sig1Label, settings.sig2Label, settings.sig3Label].map(label => (
            <div key={label} className="flex-1 text-center">
              <div className="border-t border-black mx-3" />
              <p className="text-xs mt-1">{label}</p>
            </div>
          ))}
        </div>
      )}

      {settings.footerText && (
        <div className="text-center text-[10px] text-gray-500 mt-4">{settings.footerText}</div>
      )}
    </div>
  );
}
