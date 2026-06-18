import { useState, useMemo, useRef, useCallback, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useGetStudent, getGetStudentQueryKey, useListStudents, getListStudentsQueryKey, useListFeeInvoices } from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import ReactCrop, { type Crop, type PixelCrop, centerCrop, makeAspectCrop } from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate } from "./student-status";
import { RemarkBadge } from "@/components/remark-badge";
import AccountsTab from "./accounts-tab";
import AttendanceTab from "./attendance-tab";
import FeeHistoryTab from "./fee-history-tab";
import HistoryTab from "./history-tab";
import {
  User,
  CreditCard,
  Receipt,
  ClipboardCheck,
  BarChart2,
  FileText,
  History,
  ArrowLeft,
  MapPin,
  Upload,
} from "lucide-react";

type Tab = "profile" | "accounts" | "fee-history" | "attendance" | "test" | "term" | "history";

const TABS: { key: Tab; label: string; icon: React.ReactNode }[] = [
  { key: "profile",      label: "Profile",         icon: <User size={14} /> },
  { key: "accounts",     label: "Accounts",         icon: <CreditCard size={14} /> },
  { key: "fee-history",  label: "Fee History",      icon: <Receipt size={14} /> },
  { key: "attendance",   label: "Attendance",       icon: <ClipboardCheck size={14} /> },
  { key: "test",         label: "Test Results",     icon: <FileText size={14} /> },
  { key: "term",         label: "Term Results",     icon: <BarChart2 size={14} /> },
  { key: "history",      label: "Profile History",  icon: <History size={14} /> },
];

const TAB_ACCENT: Record<Tab, string> = {
  profile:      "text-blue-600   border-blue-500   bg-blue-50",
  accounts:     "text-violet-600 border-violet-500 bg-violet-50",
  "fee-history":"text-green-600  border-green-500  bg-green-50",
  attendance:   "text-cyan-600   border-cyan-500   bg-cyan-50",
  test:         "text-purple-600 border-purple-500 bg-purple-50",
  term:         "text-teal-600   border-teal-500   bg-teal-50",
  history:      "text-slate-600  border-slate-500  bg-slate-100",
};

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex items-start gap-2 py-1.5 border-b border-slate-50 last:border-0">
      <span className="text-[11px] text-slate-400 font-medium w-28 shrink-0 pt-px uppercase tracking-wide leading-tight">{label}</span>
      <span className="text-[12px] text-slate-700 font-semibold flex-1">{value && value !== "-" ? value : <span className="text-slate-300">—</span>}</span>
    </div>
  );
}

function SectionHeader({ label, icon, color = "teal" }: { label: string; icon: React.ReactNode; color?: string }) {
  const palette: Record<string, string> = {
    teal:   "from-teal-500   to-teal-600",
    blue:   "from-blue-500   to-blue-600",
    violet: "from-violet-500 to-violet-600",
    rose:   "from-rose-500   to-rose-600",
  };
  const grad = palette[color] ?? palette.teal;
  return (
    <div className={`bg-gradient-to-r ${grad} text-white text-[11px] font-bold px-4 py-2.5 flex items-center gap-2 tracking-widest uppercase`}>
      <span className="opacity-80">{icon}</span>
      {label}
    </div>
  );
}

// ── Student Results Tab ───────────────────────────────────────────────────────
type ResultRow = {
  examId: string; examName: string; category: string; date: string | null;
  maxMarks: number; passingMarks: number | null; marks: number | null;
  percentage: number | null; passed: boolean | null; isAbsent: boolean;
  teacherRemarks: string | null; subjectName: string | null;
  termId: string | null; termName: string | null; academicYear: string | null; examType: string | null; status: string;
};

function StudentResultsTab({ studentId, category, label }: { studentId: string; category: string; label: string }) {
  const [rows, setRows] = useState<ResultRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterTerm, setFilterTerm] = useState("all");

  useEffect(() => {
    setLoading(true);
    fetch(`/api/exams/student-results?studentId=${studentId}&category=${category}`)
      .then(r => r.json())
      .then(data => { setRows(Array.isArray(data) ? data : []); setLoading(false); })
      .catch(() => setLoading(false));
  }, [studentId, category]);

  const terms = useMemo(() => {
    const seen = new Map<string, string>();
    rows.forEach(r => { if (r.termId && r.termName) seen.set(r.termId, r.termName); });
    return [...seen.entries()];
  }, [rows]);

  const filtered = useMemo(() =>
    filterTerm === "all" ? rows : rows.filter(r => r.termId === filterTerm),
  [rows, filterTerm]);

  // Group by term (or flat list if no terms)
  const grouped = useMemo(() => {
    if (category === "test") return [{ termId: null, termName: null, rows: filtered }];
    const map = new Map<string, { termId: string | null; termName: string | null; academicYear: string | null; rows: ResultRow[] }>();
    filtered.forEach(r => {
      const key = r.termId ?? "__none__";
      if (!map.has(key)) map.set(key, { termId: r.termId, termName: r.termName, academicYear: r.academicYear, rows: [] });
      map.get(key)!.rows.push(r);
    });
    return [...map.values()];
  }, [filtered, category]);

  function pctColor(p: number | null) {
    if (p == null) return "text-gray-400";
    if (p >= 80) return "text-green-600";
    if (p >= 60) return "text-blue-600";
    if (p >= 40) return "text-orange-500";
    return "text-red-500";
  }

  if (loading) return <Skeleton className="h-48 rounded-lg" />;

  return (
    <div className="space-y-4">
      {/* Filters */}
      {category === "term" && terms.length > 1 && (
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-gray-500 font-medium">Filter by Term:</span>
          <button onClick={() => setFilterTerm("all")}
            className={`px-3 py-1 text-xs rounded-full border transition-all ${filterTerm === "all" ? "bg-teal-600 text-white border-teal-600" : "border-gray-300 text-gray-600 hover:bg-gray-50"}`}>
            All Terms
          </button>
          {terms.map(([id, name]) => (
            <button key={id} onClick={() => setFilterTerm(id)}
              className={`px-3 py-1 text-xs rounded-full border transition-all ${filterTerm === id ? "bg-teal-600 text-white border-teal-600" : "border-gray-300 text-gray-600 hover:bg-gray-50"}`}>
              {name}
            </button>
          ))}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="border rounded-lg p-12 text-center text-gray-400">
          <FileText size={32} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm font-medium">No {label} found</p>
          <p className="text-xs mt-1">Results will appear here once marks are entered in the Exams module.</p>
        </div>
      ) : (
        grouped.map((group, gi) => (
          <div key={gi} className="rounded-lg overflow-hidden border border-gray-200">
            {group.termName && (
              <div className="bg-teal-600 text-white px-4 py-2.5 flex items-center justify-between">
                <span className="font-semibold text-sm">{group.termName}</span>
                {group.academicYear && <span className="text-xs text-teal-100">Academic Year: {group.academicYear}</span>}
              </div>
            )}
            {category === "term" && !group.termName && (
              <div className="bg-gray-600 text-white px-4 py-2.5 text-sm font-semibold">Other Results</div>
            )}
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#1e2a4a] text-white">
                  <th className="px-3 py-3 text-left font-semibold">Exam</th>
                  {category === "test" && <th className="px-3 py-3 text-left font-semibold">Subject</th>}
                  <th className="px-3 py-3 text-left font-semibold">Date</th>
                  <th className="px-3 py-3 text-center font-semibold">Max</th>
                  <th className="px-3 py-3 text-center font-semibold">Passing</th>
                  <th className="px-3 py-3 text-center font-semibold">Obtained</th>
                  <th className="px-3 py-3 text-center font-semibold">%</th>
                  <th className="px-3 py-3 text-center font-semibold">Result</th>
                  <th className="px-3 py-3 text-left font-semibold">Remarks</th>
                </tr>
              </thead>
              <tbody>
                {group.rows.map((r, idx) => (
                  <tr key={r.examId} className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                    <td className="px-3 py-2.5 font-medium text-gray-800">
                      {r.examName}
                      {r.examType && <span className="ml-1.5 text-[10px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded">{r.examType}</span>}
                    </td>
                    {category === "test" && (
                      <td className="px-3 py-2.5 text-gray-600">{r.subjectName ?? <span className="text-gray-300">—</span>}</td>
                    )}
                    <td className="px-3 py-2.5 text-gray-500 text-xs">{r.date ?? "—"}</td>
                    <td className="px-3 py-2.5 text-center text-gray-700">{r.maxMarks}</td>
                    <td className="px-3 py-2.5 text-center text-gray-500">{r.passingMarks ?? "—"}</td>
                    <td className="px-3 py-2.5 text-center">
                      {r.isAbsent ? (
                        <span className="text-xs font-semibold text-orange-500 bg-orange-50 px-2 py-0.5 rounded">Absent</span>
                      ) : r.marks != null ? (
                        <span className="font-semibold text-gray-800">{r.marks}</span>
                      ) : (
                        <span className="text-gray-300">—</span>
                      )}
                    </td>
                    <td className={`px-3 py-2.5 text-center font-semibold ${pctColor(r.percentage)}`}>
                      {r.percentage != null ? `${r.percentage}%` : "—"}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      {r.isAbsent ? (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-orange-100 text-orange-600 font-semibold">Absent</span>
                      ) : r.passed === true ? (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-green-100 text-green-700 font-semibold">Pass</span>
                      ) : r.passed === false ? (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-red-100 text-red-600 font-semibold">Fail</span>
                      ) : (
                        <span className="text-gray-300 text-xs">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-gray-500 text-xs max-w-[160px] truncate">{r.teacherRemarks ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
              {/* Summary row for term exams */}
              {category === "term" && (() => {
                const withMarks = group.rows.filter(r => !r.isAbsent && r.marks != null);
                if (!withMarks.length) return null;
                const totalMarks    = withMarks.reduce((s, r) => s + (r.marks ?? 0), 0);
                const totalMax      = withMarks.reduce((s, r) => s + r.maxMarks, 0);
                const overallPct    = totalMax ? Math.round((totalMarks / totalMax) * 100) : null;
                const passed        = withMarks.every(r => r.passed !== false);
                return (
                  <tfoot>
                    <tr className="bg-teal-50 border-t-2 border-teal-200">
                      <td colSpan={5} className="px-3 py-2.5 font-semibold text-teal-700 text-sm">Overall Total</td>
                      <td className="px-3 py-2.5 text-center font-bold text-teal-800">{totalMarks} / {totalMax}</td>
                      <td className={`px-3 py-2.5 text-center font-bold ${pctColor(overallPct)}`}>{overallPct != null ? `${overallPct}%` : "—"}</td>
                      <td className="px-3 py-2.5 text-center">
                        <span className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${passed ? "bg-green-100 text-green-700" : "bg-red-100 text-red-600"}`}>
                          {passed ? "Pass" : "Fail"}
                        </span>
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                );
              })()}
            </table>
          </div>
        ))
      )}
    </div>
  );
}

export default function StudentProfilePage({ studentId }: { studentId: string }) {
  const [tab, setTab] = useState<Tab>("profile");
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();

  const { data: student, isLoading } = useGetStudent(studentId, {
    query: { queryKey: getGetStudentQueryKey(studentId) },
  });

  const { data: allStudents } = useListStudents(
    {},
    { query: { queryKey: getListStudentsQueryKey({}) } },
  );

  const siblings = (allStudents ?? []).filter(
    (s) =>
      s.id !== studentId &&
      s.guardianName &&
      s.guardianName === student?.guardianName,
  );

  const { data: allInvoices = [] } = useListFeeInvoices({});
  const feeBalance = useMemo(() => {
    const invoices = allInvoices.filter((i) => i.studentId === studentId);
    const total    = invoices.reduce((s, i) => s + i.amount, 0);
    const paid     = invoices.reduce((s, i) => s + (i.amountPaid ?? 0), 0);
    const adjusted = invoices.reduce((s, i) => s + (i.concessionAmount ?? 0), 0);
    return Math.max(0, total - paid - adjusted);
  }, [allInvoices, studentId]);

  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [cropSrc, setCropSrc] = useState<string>("");
  const [cropOpen, setCropOpen] = useState(false);
  const [crop, setCrop] = useState<Crop>();
  const [completedCrop, setCompletedCrop] = useState<PixelCrop>();
  const imgRef = useRef<HTMLImageElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCropSrc(reader.result as string);
      setCrop(undefined);
      setCompletedCrop(undefined);
      setCropOpen(true);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const onImageLoad = useCallback((e: React.SyntheticEvent<HTMLImageElement>) => {
    const { width, height } = e.currentTarget;
    const c = centerCrop(makeAspectCrop({ unit: "%", width: 80 }, 1, width, height), width, height);
    setCrop(c);
  }, []);

  const handleCropConfirm = async () => {
    if (!imgRef.current || !completedCrop) return;
    const canvas = document.createElement("canvas");
    const scaleX = imgRef.current.naturalWidth / imgRef.current.width;
    const scaleY = imgRef.current.naturalHeight / imgRef.current.height;
    const size = Math.min(completedCrop.width, completedCrop.height);
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(
      imgRef.current,
      completedCrop.x * scaleX,
      completedCrop.y * scaleY,
      completedCrop.width * scaleX,
      completedCrop.height * scaleY,
      0, 0, size, size,
    );
    const dataUrl = canvas.toDataURL("image/png");
    setAvatarUrl(dataUrl);
    setCropOpen(false);
    await fetch(`/api/students/${studentId}/photo`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ photoUrl: dataUrl }),
    });
    queryClient.invalidateQueries({ queryKey: getGetStudentQueryKey(studentId) });
    queryClient.invalidateQueries({ queryKey: getListStudentsQueryKey({}) });
  };

  if (isLoading) return <Skeleton className="h-[600px] rounded-lg" />;
  if (!student)
    return (
      <div className="text-center py-20 text-muted-foreground">Student not found.</div>
    );

  return (
    <div className="space-y-4">
      {/* ── Modern tab bar ── */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm px-3 py-2 flex items-center gap-1 flex-wrap">
        {TABS.map((t) => {
          const active = tab === t.key;
          const accent = TAB_ACCENT[t.key];
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all duration-150 border ${
                active
                  ? `${accent} border-current shadow-sm`
                  : "text-slate-500 border-transparent hover:bg-slate-100 hover:text-slate-700"
              }`}
            >
              <span className={active ? "" : "opacity-60"}>{t.icon}</span>
              {t.label}
            </button>
          );
        })}

        <button
          onClick={() => navigate("/students/active")}
          className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 border border-slate-200 bg-slate-50 hover:bg-slate-100 transition-all"
        >
          <ArrowLeft size={13} />
          Go Back
        </button>
      </div>

      {tab === "profile" && (
        <div className="flex gap-4">
          {/* Left: main info */}
          <div className="flex-1 space-y-4 min-w-0">
            {/* Three info cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Student Information */}
              <div className="rounded-2xl overflow-hidden shadow-sm border border-slate-100 bg-white">
                <SectionHeader label="Student Information" icon={<User size={12} />} color="teal" />
                <div className="px-4 py-3">
                  <InfoRow label="Fee" value="-" />
                  <InfoRow label="Discount" value="-" />
                  <InfoRow label="Date of Birth" value={formatDate(student.dateOfBirth)} />
                  <InfoRow label="Religion" value="-" />
                  <InfoRow label="Caste" value="-" />
                  <InfoRow label="Gender" value={student.gender} />
                  <InfoRow label="Blood Group" value="-" />
                  <InfoRow label="CNIC" value="-" />
                  <InfoRow label="Medical History" value="-" />
                  <InfoRow label="Other Info" value="-" />
                </div>
              </div>

              {/* Parent Information */}
              <div className="rounded-2xl overflow-hidden shadow-sm border border-slate-100 bg-white">
                <SectionHeader label="Parent Information" icon={<User size={12} />} color="blue" />
                <div className="px-4 py-3">
                  <InfoRow label="Father Name" value={student.guardianName} />
                  <InfoRow label="Father CNIC" value="-" />
                  <InfoRow label="Father Mobile" value={student.guardianPhone} />
                  <InfoRow label="Mother Name" value="-" />
                  <InfoRow label="Mother CNIC" value="-" />
                  <InfoRow label="Mother Mobile" value="-" />
                </div>
              </div>

              {/* Guardian Information */}
              <div className="rounded-2xl overflow-hidden shadow-sm border border-slate-100 bg-white">
                <SectionHeader label="Guardian Information" icon={<User size={12} />} color="violet" />
                <div className="px-4 py-3">
                  <InfoRow label="Guardian Name" value={student.guardianName} />
                  <InfoRow label="Guardian Mobile" value={student.guardianPhone} />
                  <InfoRow label="Relation" value="-" />
                </div>
              </div>
            </div>

            {/* Siblings */}
            <div className="rounded-2xl overflow-hidden shadow-sm border border-slate-100 bg-white">
              <div className="bg-gradient-to-r from-rose-500 to-pink-600 text-white text-[11px] font-bold px-4 py-2.5 flex items-center gap-2 tracking-widest uppercase">
                <User size={12} className="opacity-80" />
                Siblings
                {student.guardianName && (
                  <span className="font-normal opacity-80 ml-1 normal-case tracking-normal text-[11px]">
                    — Family: {student.guardianName}
                  </span>
                )}
              </div>
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/80">
                    <TableHead className="text-[11px] font-bold text-slate-500 uppercase tracking-wide py-2">Sr.</TableHead>
                    <TableHead className="text-[11px] font-bold text-slate-500 uppercase tracking-wide py-2">Name</TableHead>
                    <TableHead className="text-[11px] font-bold text-slate-500 uppercase tracking-wide py-2">Adm. No</TableHead>
                    <TableHead className="text-[11px] font-bold text-slate-500 uppercase tracking-wide py-2">Class</TableHead>
                    <TableHead className="text-[11px] font-bold text-slate-500 uppercase tracking-wide py-2">Admitted</TableHead>
                    <TableHead className="text-[11px] font-bold text-slate-500 uppercase tracking-wide py-2">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {siblings.map((s, i) => (
                    <TableRow key={s.id} className="hover:bg-blue-50/40 transition-colors">
                      <TableCell className="text-xs text-slate-400 font-medium">{i + 1}</TableCell>
                      <TableCell className="text-xs font-semibold text-blue-600">
                        <span className="cursor-pointer hover:underline" onClick={() => navigate(`/students/active/${s.id}`)}>
                          {s.firstName} {s.lastName}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs text-slate-500 font-mono">{s.admissionNo ?? "—"}</TableCell>
                      <TableCell className="text-xs text-slate-600">{s.className ?? "—"}</TableCell>
                      <TableCell className="text-xs text-slate-500">{formatDate(s.enrolledAt)}</TableCell>
                      <TableCell>
                        <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          s.status === "active"
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-100 text-slate-500"
                        }`}>
                          {s.status.toUpperCase()}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                  {siblings.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8">
                        <div className="flex flex-col items-center gap-1.5 text-slate-400">
                          <User size={20} className="opacity-30" />
                          <span className="text-xs">No siblings found</span>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>

          {/* Right sidebar */}
          <div className="w-60 shrink-0 space-y-3">
            {/* Fee balance card */}
            <div className={`rounded-2xl overflow-hidden shadow-sm border ${feeBalance > 0 ? "border-red-100" : "border-emerald-100"}`}>
              <div className={`px-4 py-2.5 flex items-center justify-between ${feeBalance > 0 ? "bg-gradient-to-r from-red-500 to-rose-600" : "bg-gradient-to-r from-emerald-500 to-teal-600"}`}>
                <span className="text-white text-[11px] font-bold uppercase tracking-widest">Fee Balance</span>
                {feeBalance > 0 ? (
                  <span className="inline-flex items-center gap-1.5 bg-white text-red-600 text-[10px] font-black px-2.5 py-1 rounded-full shadow-sm">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-75" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500" />
                    </span>
                    Balance Alert
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 bg-white/20 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                    ✓ Cleared
                  </span>
                )}
              </div>
              <div className={`px-4 py-3 ${feeBalance > 0 ? "bg-red-50" : "bg-emerald-50"}`}>
                <p className={`text-2xl font-black tabular-nums ${feeBalance > 0 ? "text-red-600" : "text-emerald-600"}`}>
                  Rs. {Math.round(feeBalance).toLocaleString("en-PK")}
                </p>
              </div>
            </div>

            {/* Avatar card */}
            <div className="rounded-2xl border border-slate-100 shadow-sm bg-white p-4 flex flex-col items-center gap-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileSelect}
              />
              <div className="relative">
                <div className="w-24 h-24 rounded-xl bg-gradient-to-br from-blue-100 to-indigo-100 flex items-center justify-center border-2 border-slate-200 shadow-sm overflow-hidden">
                  {avatarUrl
                    ? <img src={avatarUrl} alt="avatar" className="w-full h-full object-cover" />
                    : <User size={38} className="text-blue-400" />
                  }
                </div>
                {avatarUrl && (
                  <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-emerald-400 border-2 border-white flex items-center justify-center">
                    <span className="text-white text-[8px] font-bold">✓</span>
                  </div>
                )}
              </div>
              <div className="flex gap-2 w-full">
                <Button
                  variant="outline" size="sm"
                  className="flex-1 text-xs rounded-xl border-slate-200 hover:bg-slate-50"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Browse
                </Button>
                <Button
                  size="sm"
                  className="flex-1 text-xs rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white gap-1"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={11} />
                  Upload
                </Button>
              </div>
            </div>

            {/* Student quick info card */}
            <div className="rounded-2xl border border-slate-100 shadow-sm bg-white overflow-hidden">
              <div className="bg-gradient-to-r from-slate-700 to-slate-800 px-4 py-3 text-center">
                <p className="font-black text-sm text-white tracking-wide flex items-center justify-center gap-1.5">
                  {student.firstName.toUpperCase()} {student.lastName.toUpperCase()}
                  <RemarkBadge studentId={studentId} size={14} />
                </p>
                <p className="text-slate-400 text-[10px] font-mono mt-0.5">{student.admissionNo ?? "—"}</p>
              </div>
              <div className="px-3 py-2 space-y-0">
                {[
                  { icon: <span className="text-[10px]">🎓</span>, label: "Class", val: student.className },
                  { icon: <span className="text-[10px]">📱</span>, label: "Mobile", val: student.guardianPhone },
                  { icon: <span className="text-[10px]">✉️</span>, label: "Email", val: student.email },
                  { icon: <span className="text-[10px]">🏦</span>, label: "Sec. Deposit", val: null },
                  { icon: <span className="text-[10px]">📅</span>, label: "Admitted", val: formatDate(student.enrolledAt) },
                ].map(({ icon, label, val }) => (
                  <div key={label} className="flex items-center gap-2 py-1.5 border-b border-slate-50 last:border-0">
                    <span className="w-5 text-center shrink-0">{icon}</span>
                    <span className="text-[11px] text-slate-400 w-20 shrink-0">{label}</span>
                    <span className="text-[11px] font-semibold text-slate-700 truncate">{val ?? <span className="text-slate-300">—</span>}</span>
                  </div>
                ))}
              </div>
              <div className="px-3 pb-3 pt-1 border-t border-slate-50">
                <div className="flex items-center gap-1.5 mb-1.5">
                  <MapPin size={10} className="text-slate-400" />
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Address</span>
                </div>
                <div className="space-y-1 text-[11px] text-slate-400">
                  <div><span className="text-slate-500 font-semibold">Current: </span><span className="text-slate-300">—</span></div>
                  <div><span className="text-slate-500 font-semibold">Permanent: </span><span className="text-slate-300">—</span></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === "accounts" && <AccountsTab studentId={studentId} />}

      {tab === "fee-history" && (
        <FeeHistoryTab
          studentId={studentId}
          studentName={`${student.firstName} ${student.lastName}`}
          admissionNo={student.admissionNo ?? "—"}
        />
      )}

      {tab === "attendance" && <AttendanceTab studentId={studentId} />}

      {tab === "history" && <HistoryTab studentId={studentId} />}

      {tab === "test" && <StudentResultsTab studentId={studentId} category="test" label="Test Results" />}

      {tab === "term" && <StudentResultsTab studentId={studentId} category="term" label="Term Results" />}

      {/* Image crop modal */}
      <Dialog open={cropOpen} onOpenChange={setCropOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold">Crop Photo</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col items-center gap-3">
            <p className="text-xs text-slate-500">Drag to reposition the crop area. The image will be cropped into a square.</p>
            {cropSrc && (
              <ReactCrop
                crop={crop}
                onChange={(c) => setCrop(c)}
                onComplete={(c) => setCompletedCrop(c)}
                aspect={1}
                className="max-h-80 rounded-xl overflow-hidden"
              >
                <img
                  ref={imgRef}
                  src={cropSrc}
                  alt="Crop preview"
                  onLoad={onImageLoad}
                  className="max-h-80 object-contain"
                />
              </ReactCrop>
            )}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setCropOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              className="rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white"
              onClick={handleCropConfirm}
              disabled={!completedCrop}
            >
              Apply Crop
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
