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
  isAbsent: boolean;
}

interface StudentResult {
  studentId: string;
  studentName: string;
  rollNo: string | null;
  subjects: SubjectResult[];
  totalObtained: number;
  totalMax: number;
  percentage: number | null;
  grade: string | null;
  rank: number;
  attendance: AttendanceStats;
  teacherRemarks: string | null;
}

interface ClassResultData {
  classId: string;
  className: string;
  termId: string | null;
  termName: string | null;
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
  cardTitle: "Result Card",
  academicYear: "",
  accentColor: "#1e40af",
  showPhotoBox: false,
  showPosition: true,
  showPromotionStatus: true,
  showAttendance: true,
  showTeacherRemarks: true,
  showRemarksLines: true,
  remarksLabel: "Class Teacher Remarks",
  remarksLineCount: 2,
  showSignatureLines: true,
  sig1Label: "Class Teacher",
  sig2Label: "Principal",
  sig3Label: "Parent / Guardian",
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

// ── Print HTML ────────────────────────────────────────────────────────────────

function buildPrintHtml(students: StudentResult[], data: ClassResultData, settings: CardSettings) {
  const allSubjects = getAllSubjectNames(students);
  const ac = settings.accentColor;

  const cardHtml = (s: StudentResult) => {
    const subjectRows = allSubjects.map(name => {
      const sub = s.subjects.find(x => x.subjectName === name);
      if (!sub) return `<tr><td>${name}</td><td style="text-align:center">—</td><td style="text-align:center">—</td><td style="text-align:center">—</td><td style="text-align:center">—</td></tr>`;
      return `<tr>
        <td>${name}</td>
        <td style="text-align:center">${sub.max}</td>
        <td style="text-align:center">${sub.isAbsent ? "<em style='color:#ef4444'>Absent</em>" : sub.obtained}</td>
        <td style="text-align:center">${sub.percentage != null ? sub.percentage + "%" : "—"}</td>
        <td style="text-align:center;font-weight:700">${sub.grade ?? "—"}</td>
      </tr>`;
    }).join("");

    const isPassing = (s.percentage ?? 0) >= 40;
    const passColor = isPassing ? "#16a34a" : "#dc2626";
    const attBg = s.attendance.percentage != null && s.attendance.percentage >= 75 ? "#f0fdf4" : "#fef2f2";
    const attColor = s.attendance.percentage != null && s.attendance.percentage >= 75 ? "#16a34a" : "#dc2626";

    const remarksLines = Array.from({ length: settings.remarksLineCount }, () =>
      `<div style="border-bottom:1px solid #ccc;height:18px;margin-bottom:5px"></div>`
    ).join("");

    return `
    <div class="card" style="page-break-after:always">
      <!-- Header -->
      <div style="background:${ac};padding:16px 20px;color:#fff;display:flex;align-items:center;gap:14px">
        ${settings.showPhotoBox ? `<div style="width:56px;height:56px;border:2px solid rgba(255,255,255,0.5);border-radius:4px;background:rgba(255,255,255,0.15);flex-shrink:0"></div>` : ""}
        <div style="flex:1;text-align:center">
          <div style="font-size:18px;font-weight:700;letter-spacing:0.5px">${settings.schoolName || "School Name"}</div>
          ${settings.schoolAddress ? `<div style="font-size:10px;opacity:0.85;margin-top:2px">${settings.schoolAddress}${settings.schoolPhone ? " · " + settings.schoolPhone : ""}</div>` : ""}
          <div style="font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:1.5px;margin-top:4px;opacity:0.95">${settings.cardTitle}</div>
          ${settings.academicYear ? `<div style="font-size:10px;opacity:0.8;margin-top:1px">Academic Year: ${settings.academicYear}</div>` : ""}
        </div>
      </div>

      <!-- Student info -->
      <div style="padding:10px 20px;background:#f8faff;border-bottom:2px solid ${ac}30">
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px">
          <div><div style="font-size:8px;color:#6b7280;text-transform:uppercase;font-weight:600">Student Name</div><div style="font-size:12px;font-weight:700">${s.studentName}</div></div>
          <div><div style="font-size:8px;color:#6b7280;text-transform:uppercase;font-weight:600">Class</div><div style="font-size:12px;font-weight:700">${data.className}</div></div>
          <div><div style="font-size:8px;color:#6b7280;text-transform:uppercase;font-weight:600">Roll No.</div><div style="font-size:12px;font-weight:700">${s.rollNo ?? "—"}</div></div>
          ${data.termName ? `<div><div style="font-size:8px;color:#6b7280;text-transform:uppercase;font-weight:600">Term</div><div style="font-size:12px;font-weight:700">${data.termName}</div></div>` : ""}
        </div>
      </div>

      <!-- Marks table -->
      <table style="width:100%;border-collapse:collapse;font-size:11px">
        <thead><tr style="background:${ac}18">
          <th style="text-align:left;border:1px solid #e5e7eb;padding:7px 10px;font-size:10px;text-transform:uppercase">Subject</th>
          <th style="text-align:center;border:1px solid #e5e7eb;padding:7px 10px;font-size:10px;text-transform:uppercase">Max</th>
          <th style="text-align:center;border:1px solid #e5e7eb;padding:7px 10px;font-size:10px;text-transform:uppercase">Obtained</th>
          <th style="text-align:center;border:1px solid #e5e7eb;padding:7px 10px;font-size:10px;text-transform:uppercase">%</th>
          <th style="text-align:center;border:1px solid #e5e7eb;padding:7px 10px;font-size:10px;text-transform:uppercase">Grade</th>
        </tr></thead>
        <tbody>${subjectRows}</tbody>
        <tfoot><tr style="background:#f0f4f8;font-weight:700">
          <td style="border:1px solid #e5e7eb;padding:7px 10px">TOTAL</td>
          <td style="border:1px solid #e5e7eb;padding:7px 10px;text-align:center">${s.totalMax}</td>
          <td style="border:1px solid #e5e7eb;padding:7px 10px;text-align:center">${s.totalObtained}</td>
          <td style="border:1px solid #e5e7eb;padding:7px 10px;text-align:center">${s.percentage != null ? s.percentage + "%" : "—"}</td>
          <td style="border:1px solid #e5e7eb;padding:7px 10px;text-align:center">${s.grade ?? "—"}</td>
        </tr></tfoot>
      </table>

      <!-- Summary bar -->
      <div style="display:grid;grid-template-columns:repeat(${2 + (settings.showPosition ? 1 : 0) + (settings.showPromotionStatus ? 1 : 0)},1fr);border-top:2px solid ${ac}30">
        <div style="text-align:center;padding:10px 8px;border-right:1px solid #e5e7eb">
          <div style="font-size:8px;color:#6b7280;text-transform:uppercase;font-weight:600">Grade</div>
          <div style="font-size:20px;font-weight:800;color:${ac}">${s.grade ?? "—"}</div>
        </div>
        <div style="text-align:center;padding:10px 8px;border-right:1px solid #e5e7eb">
          <div style="font-size:8px;color:#6b7280;text-transform:uppercase;font-weight:600">Percentage</div>
          <div style="font-size:20px;font-weight:800">${s.percentage != null ? s.percentage + "%" : "—"}</div>
        </div>
        ${settings.showPosition ? `<div style="text-align:center;padding:10px 8px;border-right:1px solid #e5e7eb">
          <div style="font-size:8px;color:#6b7280;text-transform:uppercase;font-weight:600">Class Rank</div>
          <div style="font-size:20px;font-weight:800">${s.rank}<span style="font-size:10px;color:#9ca3af">/${data.totalStudents}</span></div>
        </div>` : ""}
        ${settings.showPromotionStatus ? `<div style="text-align:center;padding:10px 8px">
          <div style="font-size:8px;color:#6b7280;text-transform:uppercase;font-weight:600">Status</div>
          <div style="font-size:14px;font-weight:800;color:${passColor};margin-top:3px">${isPassing ? "✓ PASS" : "✗ FAIL"}</div>
        </div>` : ""}
      </div>

      <!-- Attendance section -->
      ${settings.showAttendance ? `
      <div style="padding:10px 20px;border-top:1px solid #e5e7eb;background:${attBg}">
        <div style="font-size:9px;color:#6b7280;text-transform:uppercase;font-weight:600;margin-bottom:6px">Attendance</div>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;font-size:11px">
          <div style="text-align:center"><div style="font-weight:700;font-size:14px">${s.attendance.totalDays}</div><div style="font-size:9px;color:#6b7280">Total Days</div></div>
          <div style="text-align:center"><div style="font-weight:700;font-size:14px;color:#16a34a">${s.attendance.presentDays}</div><div style="font-size:9px;color:#6b7280">Present</div></div>
          <div style="text-align:center"><div style="font-weight:700;font-size:14px;color:#ef4444">${s.attendance.absentDays}</div><div style="font-size:9px;color:#6b7280">Absent</div></div>
          <div style="text-align:center"><div style="font-weight:700;font-size:14px;color:${attColor}">${s.attendance.percentage != null ? s.attendance.percentage + "%" : "—"}</div><div style="font-size:9px;color:#6b7280">Attendance%</div></div>
        </div>
      </div>` : ""}

      <!-- Teacher Remarks (from DB) -->
      ${settings.showTeacherRemarks && s.teacherRemarks ? `
      <div style="padding:10px 20px;border-top:1px solid #e5e7eb">
        <div style="font-size:9px;color:#6b7280;text-transform:uppercase;font-weight:600;margin-bottom:4px">Teacher Remarks</div>
        <div style="font-size:11px;font-style:italic;color:#374151">${s.teacherRemarks}</div>
      </div>` : ""}

      <!-- Remarks lines (for handwriting) -->
      ${settings.showRemarksLines ? `
      <div style="padding:10px 20px;border-top:1px solid #e5e7eb">
        <div style="font-size:9px;color:#6b7280;text-transform:uppercase;font-weight:600;margin-bottom:6px">${settings.remarksLabel}</div>
        ${remarksLines}
      </div>` : ""}

      <!-- Signature lines -->
      ${settings.showSignatureLines ? `
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:0;padding:12px 20px;border-top:1px solid #e5e7eb">
        ${[settings.sig1Label, settings.sig2Label, settings.sig3Label].map(lbl => `
        <div style="text-align:center;padding:0 10px">
          <div style="border-bottom:1px solid #374151;height:32px;margin-bottom:4px"></div>
          <div style="font-size:9px;color:#6b7280;text-transform:uppercase;font-weight:600">${lbl}</div>
        </div>`).join("")}
      </div>` : ""}

      <!-- Footer -->
      ${settings.footerText ? `
      <div style="padding:6px 20px;background:${ac};text-align:center">
        <div style="font-size:9px;color:rgba(255,255,255,0.8)">${settings.footerText}</div>
      </div>` : ""}
    </div>`;
  };

  return `<!DOCTYPE html><html><head>
  <title>${settings.cardTitle} — ${data.className}</title>
  <style>
    @page{size:A4;margin:6mm}
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:'Segoe UI',Arial,sans-serif;font-size:12px;color:#1a1a1a;background:#f3f4f6}
    .card{width:198mm;min-height:285mm;margin:8mm auto;background:#fff;border:1px solid #e0e0e0;border-radius:6px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,.08)}
    @media print{
      body{background:#fff}
      .card{width:100%;min-height:calc(297mm - 12mm);margin:0;border:none;border-radius:0;box-shadow:none;overflow:hidden;page-break-after:always}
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
                <TabsTrigger value="remarks" className="text-xs gap-1 rounded-t rounded-b-none data-[state=active]:bg-white data-[state=active]:shadow-sm"><PenLine className="h-3 w-3" />Remarks</TabsTrigger>
                <TabsTrigger value="style" className="text-xs gap-1 rounded-t rounded-b-none data-[state=active]:bg-white data-[state=active]:shadow-sm"><Palette className="h-3 w-3" />Style</TabsTrigger>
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
                  ["showPhotoBox",       "Photo Box (placeholder)"],
                  ["showPosition",       "Class Position / Rank"],
                  ["showPromotionStatus","Pass / Fail Status"],
                  ["showAttendance",     "Attendance Summary"],
                  ["showTeacherRemarks", "Teacher Remarks (from DB)"],
                  ["showRemarksLines",   "Remarks Lines (for handwriting)"],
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

              {/* Remarks config tab */}
              <TabsContent value="remarks" className="px-4 pt-4 space-y-3 mt-0">
                <p className="text-[11px] text-muted-foreground">Configure the remarks/comments section on the card.</p>
                <div className="space-y-1">
                  <Label className="text-xs font-medium">Remarks Section Label</Label>
                  <Input value={draft.remarksLabel} onChange={e => set({ remarksLabel: e.target.value })} className="h-8 text-sm" placeholder="Class Teacher Remarks" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-medium">Number of Remark Lines</Label>
                  <Select value={String(draft.remarksLineCount)} onValueChange={v => set({ remarksLineCount: Number(v) })}>
                    <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {[1, 2, 3, 4].map(n => <SelectItem key={n} value={String(n)}>{n} {n === 1 ? "line" : "lines"}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <p className="text-[10px] text-muted-foreground">Blank lines printed for handwritten remarks.</p>
                </div>

                <Separator />
                <p className="text-[11px] text-muted-foreground font-medium">
                  Teacher remarks pulled from Marks Entry (teacherRemarks field per exam) appear automatically when <strong>Teacher Remarks</strong> section is enabled.
                </p>
              </TabsContent>

              {/* Style tab */}
              <TabsContent value="style" className="px-4 pt-4 space-y-3 mt-0">
                <div className="space-y-1">
                  <Label className="text-xs font-medium">Header / Accent Color</Label>
                  <div className="flex items-center gap-3">
                    <input type="color" value={draft.accentColor}
                      onChange={e => set({ accentColor: e.target.value })}
                      className="h-9 w-14 rounded border cursor-pointer p-0.5" />
                    <Input value={draft.accentColor}
                      onChange={e => set({ accentColor: e.target.value })}
                      className="h-8 text-sm font-mono w-28" placeholder="#1e40af" />
                  </div>
                </div>
                <div className="mt-2 grid grid-cols-5 gap-2">
                  {["#1e40af","#0f766e","#7c3aed","#be123c","#b45309","#374151","#0369a1","#166534"].map(c => (
                    <button key={c} onClick={() => set({ accentColor: c })}
                      className="h-7 rounded border-2 transition-all"
                      style={{ background: c, borderColor: draft.accentColor === c ? "#000" : "transparent" }} />
                  ))}
                </div>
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
  const ac = settings.accentColor;
  const isPassing = (s.percentage ?? 0) >= 40;
  const attOk = (s.attendance.percentage ?? 0) >= 75;

  return (
    <div className="max-w-2xl mx-auto rounded-lg overflow-hidden shadow-md bg-white border text-gray-900">
      {/* Header */}
      <div className="px-6 py-4 text-white flex items-center gap-4" style={{ background: ac }}>
        {settings.showPhotoBox && (
          <div className="w-14 h-14 rounded border-2 border-white/40 bg-white/15 flex-shrink-0 flex items-center justify-center">
            <Users className="h-6 w-6 text-white/60" />
          </div>
        )}
        <div className="flex-1 text-center">
          <p className="text-lg font-bold tracking-wide">{settings.schoolName || "School Name"}</p>
          {(settings.schoolAddress || settings.schoolPhone) && (
            <p className="text-xs opacity-80 mt-0.5">
              {settings.schoolAddress}{settings.schoolPhone ? ` · ${settings.schoolPhone}` : ""}
            </p>
          )}
          <p className="text-xs font-semibold uppercase tracking-widest mt-1 opacity-90">{settings.cardTitle}</p>
          {settings.academicYear && <p className="text-xs opacity-75 mt-0.5">Academic Year: {settings.academicYear}</p>}
        </div>
      </div>

      {/* Student info */}
      <div className="px-6 py-3 border-b grid grid-cols-4 gap-3" style={{ background: ac + "0d" }}>
        {[
          ["Student Name", s.studentName],
          ["Class", data.className],
          ["Roll No.", s.rollNo ?? "—"],
          ["Term", data.termName ?? "—"],
        ].map(([label, val]) => (
          <div key={label}>
            <p className="text-[10px] uppercase tracking-wide text-gray-500 font-semibold">{label}</p>
            <p className="font-semibold text-sm">{val}</p>
          </div>
        ))}
      </div>

      {/* Marks table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr style={{ background: ac + "18" }}>
              <th className="text-left px-4 py-2 text-xs font-semibold uppercase border-b">Subject</th>
              <th className="text-center px-3 py-2 text-xs font-semibold uppercase border-b">Max</th>
              <th className="text-center px-3 py-2 text-xs font-semibold uppercase border-b">Obtained</th>
              <th className="text-center px-3 py-2 text-xs font-semibold uppercase border-b">%</th>
              <th className="text-center px-3 py-2 text-xs font-semibold uppercase border-b">Grade</th>
            </tr>
          </thead>
          <tbody>
            {subjectNames.map((n, i) => {
              const sub = s.subjects.find(x => x.subjectName === n);
              return (
                <tr key={n} className={i % 2 === 0 ? "bg-white" : "bg-gray-50/60"}>
                  <td className="px-4 py-2 border-b border-gray-100 font-medium">{n}</td>
                  <td className="px-3 py-2 border-b border-gray-100 text-center text-gray-500">{sub?.max ?? "—"}</td>
                  <td className="px-3 py-2 border-b border-gray-100 text-center font-semibold">
                    {sub ? (sub.isAbsent ? <span className="text-red-500 text-xs">Absent</span> : sub.obtained) : "—"}
                  </td>
                  <td className="px-3 py-2 border-b border-gray-100 text-center text-gray-500">
                    {sub?.percentage != null ? `${sub.percentage}%` : "—"}
                  </td>
                  <td className="px-3 py-2 border-b border-gray-100 text-center">
                    <span className={gradeColor(sub?.grade ?? null)}>{sub?.grade ?? "—"}</span>
                  </td>
                </tr>
              );
            })}
            <tr className="font-bold" style={{ background: ac + "10" }}>
              <td className="px-4 py-2 text-xs uppercase tracking-wide">Total</td>
              <td className="px-3 py-2 text-center">{s.totalMax}</td>
              <td className="px-3 py-2 text-center">{s.totalObtained}</td>
              <td className="px-3 py-2 text-center">{s.percentage != null ? `${s.percentage}%` : "—"}</td>
              <td className="px-3 py-2 text-center"><Badge variant={gradeBadgeVariant(s.grade)}>{s.grade ?? "—"}</Badge></td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Summary bar */}
      <div className="grid divide-x border-t" style={{ gridTemplateColumns: `repeat(${2 + (settings.showPosition ? 1 : 0) + (settings.showPromotionStatus ? 1 : 0)}, 1fr)` }}>
        <div className="px-4 py-3 text-center">
          <p className="text-[10px] uppercase tracking-wide text-gray-500 font-semibold">Grade</p>
          <p className="text-2xl font-bold mt-0.5" style={{ color: ac }}>{s.grade ?? "—"}</p>
        </div>
        <div className="px-4 py-3 text-center">
          <p className="text-[10px] uppercase tracking-wide text-gray-500 font-semibold">Percentage</p>
          <p className="text-2xl font-bold mt-0.5">{s.percentage != null ? `${s.percentage}%` : "—"}</p>
        </div>
        {settings.showPosition && (
          <div className="px-4 py-3 text-center">
            <p className="text-[10px] uppercase tracking-wide text-gray-500 font-semibold">Class Rank</p>
            <p className="text-2xl font-bold mt-0.5">{s.rank}<span className="text-xs text-gray-400 font-normal ml-0.5">/{data.totalStudents}</span></p>
          </div>
        )}
        {settings.showPromotionStatus && (
          <div className="px-4 py-3 text-center">
            <p className="text-[10px] uppercase tracking-wide text-gray-500 font-semibold">Status</p>
            <p className={`text-sm font-bold mt-1.5 flex items-center justify-center gap-1 ${isPassing ? "text-emerald-600" : "text-red-600"}`}>
              {isPassing ? <><CheckCircle className="h-4 w-4" />PASS</> : <><XCircle className="h-4 w-4" />FAIL</>}
            </p>
          </div>
        )}
      </div>

      {/* Attendance */}
      {settings.showAttendance && (
        <div className={`px-6 py-3 border-t ${attOk ? "bg-emerald-50/60" : "bg-red-50/40"}`}>
          <div className="flex items-center gap-2 mb-2">
            <Calendar className="h-3.5 w-3.5 text-gray-500" />
            <p className="text-[10px] uppercase tracking-wide text-gray-500 font-semibold">Attendance</p>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {[
              ["Total Days", s.attendance.totalDays, "text-gray-700"],
              ["Present", s.attendance.presentDays, "text-emerald-600"],
              ["Absent", s.attendance.absentDays, "text-red-500"],
              ["Attendance %", s.attendance.percentage != null ? `${s.attendance.percentage}%` : "—", attOk ? "text-emerald-600" : "text-red-500"],
            ].map(([label, val, cls]) => (
              <div key={String(label)} className="text-center">
                <p className={`text-base font-bold ${cls}`}>{val}</p>
                <p className="text-[10px] text-gray-500">{label}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Teacher remarks from DB */}
      {settings.showTeacherRemarks && s.teacherRemarks && (
        <div className="px-6 py-3 border-t bg-amber-50/40">
          <div className="flex items-center gap-2 mb-1">
            <MessageSquare className="h-3.5 w-3.5 text-amber-600" />
            <p className="text-[10px] uppercase tracking-wide text-gray-500 font-semibold">Teacher Remarks</p>
          </div>
          <p className="text-sm italic text-gray-700">{s.teacherRemarks}</p>
        </div>
      )}

      {/* Remarks lines */}
      {settings.showRemarksLines && (
        <div className="px-6 py-3 border-t">
          <div className="flex items-center gap-2 mb-2">
            <PenLine className="h-3.5 w-3.5 text-gray-400" />
            <p className="text-[10px] uppercase tracking-wide text-gray-500 font-semibold">{settings.remarksLabel}</p>
          </div>
          {Array.from({ length: settings.remarksLineCount }).map((_, i) => (
            <div key={i} className="border-b border-dashed border-gray-300 h-6 mb-1.5" />
          ))}
        </div>
      )}

      {/* Signatures */}
      {settings.showSignatureLines && (
        <div className="px-6 pt-3 pb-5 border-t grid grid-cols-3 gap-4">
          {[settings.sig1Label, settings.sig2Label, settings.sig3Label].map(label => (
            <div key={label} className="text-center">
              <div className="border-b border-gray-400 h-8 mb-1" />
              <p className="text-[10px] text-gray-500 uppercase tracking-wide font-semibold">{label}</p>
            </div>
          ))}
        </div>
      )}

      {/* Footer */}
      {settings.footerText && (
        <div className="px-6 py-2 text-center" style={{ background: ac }}>
          <p className="text-xs text-white/80">{settings.footerText}</p>
        </div>
      )}
    </div>
  );
}
