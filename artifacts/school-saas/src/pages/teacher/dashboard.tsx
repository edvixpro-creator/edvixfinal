import {
  useGetTeacherSummary,
  getGetTeacherSummaryQueryKey,
  useListExams,
  getListExamsQueryKey,
} from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ClipboardCheck, BookOpen, Calendar, CalendarDays, Layers,
  MessageSquare, Megaphone, Users, ChevronRight, ChevronLeft, Award,
  Banknote, WalletCards, UserSearch, FileText,
  BarChart2, FlaskConical, PenLine, MapPin, GraduationCap,
  X, Printer, CalendarClock, Clock,
} from "lucide-react";
import { Link, useLocation } from "wouter";
import { useModuleVisibility } from "@/contexts/module-visibility-context";
import { useState, useEffect, useCallback } from "react";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend,
} from "recharts";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

/* ── Payslip types ─────────────────────────────────────────────────────────── */
type PayslipRecord = {
  id: string; month: string; basicSalary: number; allowances: number;
  deductions: number; grossSalary: number; netSalary: number;
  holdDeduction: number; loanDeduction: number; advanceDeduction: number;
  presentDays: number | null; attendanceDays: number | null;
  status: string; paidAt: string | null; notes: string | null;
};
type PayslipData = {
  school: { name: string; logoUrl: string | null; address: string | null } | null;
  staff: { firstName: string; lastName: string; jobTitle: string | null; department: string | null; employeeId: string | null } | null;
  salaryStructure: {
    basicSalary: number; houseRent: number; medicalAllowance: number;
    conveyanceAllowance: number; specialAllowance: number; otherAllowance: number;
    incomeTax: number; providentFund: number; eobiContribution: number; otherDeduction: number;
  } | null;
  payslips: PayslipRecord[];
};

/* ── Payslip Modal ─────────────────────────────────────────────────────────── */
function fmt(n: number) { return n.toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

function PayslipModal({ onClose }: { onClose: () => void }) {
  const [data, setData] = useState<PayslipData | null>(null);
  const [selected, setSelected] = useState<PayslipRecord | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/teacher/payslips").then(async r => {
      if (!r.ok) { setLoading(false); return; }
      const d: PayslipData = await r.json();
      setData(d);
      if (d.payslips?.length > 0) setSelected(d.payslips[0]);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  function handlePrint() {
    if (!selected || !data) return;
    const si = data.school;
    const st = data.staff;
    const ss = data.salaryStructure;
    const logoHtml = si?.logoUrl
      ? `<img src="${si.logoUrl}" style="height:64px;width:64px;object-fit:contain;border-radius:8px;" />`
      : `<div style="height:64px;width:64px;background:#1e3a5f;border-radius:8px;display:flex;align-items:center;justify-content:center;color:#fff;font-size:24px;font-weight:700;">${(si?.name ?? "S").charAt(0)}</div>`;
    const earnRows: [string, number][] = [
      ["Basic Salary", selected.basicSalary],
      ...(ss?.houseRent ? [["House Rent", ss.houseRent] as [string, number]] : []),
      ...(ss?.medicalAllowance ? [["Medical Allowance", ss.medicalAllowance] as [string, number]] : []),
      ...(ss?.conveyanceAllowance ? [["Conveyance Allowance", ss.conveyanceAllowance] as [string, number]] : []),
      ...(ss?.specialAllowance ? [["Special Allowance", ss.specialAllowance] as [string, number]] : []),
      ...(ss?.otherAllowance ? [["Other Allowance", ss.otherAllowance] as [string, number]] : []),
    ];
    const dedRows: [string, number][] = [
      ...(ss?.incomeTax ? [["Income Tax", ss.incomeTax] as [string, number]] : []),
      ...(ss?.providentFund ? [["Provident Fund", ss.providentFund] as [string, number]] : []),
      ...(ss?.eobiContribution ? [["EOBI Contribution", ss.eobiContribution] as [string, number]] : []),
      ...(ss?.otherDeduction ? [["Other Deduction", ss.otherDeduction] as [string, number]] : []),
      ...(selected.loanDeduction ? [["Loan Installment", selected.loanDeduction] as [string, number]] : []),
      ...(selected.advanceDeduction ? [["Salary Advance", selected.advanceDeduction] as [string, number]] : []),
      ...(selected.holdDeduction ? [["Security Hold", selected.holdDeduction] as [string, number]] : []),
    ];
    const totalDed = dedRows.reduce((s, [, v]) => s + v, 0);
    const fmtN = (n: number) => n.toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const earnHtml = [
      ...earnRows.map(([lbl, val]) => `<tr><td style="padding:4px 8px 4px 0;color:#555">${lbl}</td><td style="padding:4px 0;text-align:right;color:#333">${fmtN(val)}</td></tr>`),
      `<tr style="font-weight:700;border-top:1px solid #e5e7eb;"><td style="padding:5px 8px 4px 0">Gross Salary</td><td style="padding:5px 0;text-align:right;color:#16a34a">${fmtN(selected.grossSalary)}</td></tr>`,
    ].join("");
    const dedHtml = dedRows.length > 0
      ? [
          ...dedRows.map(([lbl, val]) => `<tr><td style="padding:4px 8px 4px 0;color:#555">${lbl}</td><td style="padding:4px 0;text-align:right;color:#dc2626">${fmtN(val)}</td></tr>`),
          `<tr style="font-weight:700;border-top:1px solid #e5e7eb;"><td style="padding:5px 8px 4px 0">Total Deductions</td><td style="padding:5px 0;text-align:right;color:#dc2626">${fmtN(totalDed)}</td></tr>`,
        ].join("")
      : `<tr><td colspan="2" style="padding:8px 0;color:#aaa;font-size:11px;text-align:center">No deductions</td></tr>`;
    const paidStr = selected.paidAt
      ? new Date(selected.paidAt).toLocaleDateString("en-PK", { day: "numeric", month: "long", year: "numeric" })
      : null;
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Pay Slip — ${selected.month}</title>
<style>
  * { margin:0;padding:0;box-sizing:border-box; }
  body { font-family: Arial, sans-serif; font-size: 13px; color: #111; background:#fff; }
  @page { size: A4; margin: 18mm 15mm; }
  @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
  .wrap { max-width: 680px; margin: 0 auto; }
  .header { background: #1e3a5f; color: #fff; padding: 18px 24px; display: flex; align-items: center; gap: 18px; border-radius: 8px 8px 0 0; }
  .school-name { font-size: 20px; font-weight: 700; }
  .school-meta { font-size: 11px; opacity: 0.85; margin-top: 3px; }
  .title-bar { background: #f0f4fa; border: 1px solid #dde3ef; border-top: none; padding: 10px 24px; display: flex; justify-content: space-between; align-items: center; }
  .title-bar h2 { font-size: 16px; font-weight: 700; letter-spacing: 1px; color: #1e3a5f; }
  .section { padding: 14px 24px; border: 1px solid #dde3ef; border-top: none; }
  .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 24px; font-size: 12px; }
  .info-grid .lbl { color: #777; }
  .info-grid .val { font-weight: 600; }
  .cols { display: grid; grid-template-columns: 1fr 1fr; gap: 0 32px; }
  .col-head { font-size: 10px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; padding-bottom: 6px; margin-bottom: 4px; border-bottom: 2px solid currentColor; }
  .col-head.earn { color: #16a34a; }
  .col-head.ded { color: #dc2626; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  .net-bar { background: #1e3a5f; color: #fff; padding: 12px 24px; display: flex; justify-content: space-between; align-items: center; border-radius: 0 0 8px 8px; }
  .net-bar .label { font-size: 13px; font-weight: 700; }
  .net-bar .amount { font-size: 18px; font-weight: 700; }
  .sig { display: flex; justify-content: space-between; font-size: 11px; color: #555; padding-top: 32px; }
  .sig-line { border-top: 1px solid #999; width: 160px; padding-top: 4px; text-align: center; }
  .footer-note { font-size: 10px; color: #aaa; text-align: center; margin-top: 14px; }
</style>
</head><body>
<div class="wrap">
  <div class="header">
    ${logoHtml}
    <div>
      <div class="school-name">${si?.name ?? "School"}</div>
      ${si?.address ? `<div class="school-meta">${si.address}</div>` : ""}
    </div>
  </div>
  <div class="title-bar">
    <h2>PAY SLIP</h2>
    <span style="font-size:12px;color:#555">${selected.month}</span>
  </div>
  <div class="section">
    <div class="info-grid">
      <div><span class="lbl">Employee: </span><span class="val">${st ? st.firstName + " " + st.lastName : "—"}</span></div>
      ${st?.jobTitle ? `<div><span class="lbl">Designation: </span><span class="val">${st.jobTitle}</span></div>` : ""}
      ${st?.department ? `<div><span class="lbl">Department: </span><span class="val">${st.department}</span></div>` : ""}
      ${st?.employeeId ? `<div><span class="lbl">Employee ID: </span><span class="val">${st.employeeId}</span></div>` : ""}
      ${selected.presentDays != null ? `<div><span class="lbl">Days Present: </span><span class="val">${selected.presentDays} / ${selected.attendanceDays ?? "—"}</span></div>` : ""}
      <div><span class="lbl">Status: </span><span class="val" style="text-transform:capitalize">${selected.status}</span></div>
      ${paidStr ? `<div><span class="lbl">Paid On: </span><span class="val">${paidStr}</span></div>` : ""}
    </div>
  </div>
  <div class="section cols">
    <div>
      <div class="col-head earn">Earnings</div>
      <table><tbody>${earnHtml}</tbody></table>
    </div>
    <div>
      <div class="col-head ded">Deductions</div>
      <table><tbody>${dedHtml}</tbody></table>
    </div>
  </div>
  <div class="net-bar">
    <span class="label">NET SALARY</span>
    <span class="amount">${fmtN(selected.netSalary)}</span>
  </div>
  <div class="sig">
    <div class="sig-line">Employee Signature</div>
    <div class="sig-line">Accounts Officer</div>
    <div class="sig-line">Principal / Director</div>
  </div>
  <div class="footer-note">Generated: ${new Date().toLocaleDateString()} &nbsp;|&nbsp; This is a computer-generated document.</div>
</div>
<script>window.onload = () => { window.print(); }<\/script>
</body></html>`;
    const w = window.open("", "_blank", "width=800,height=900");
    if (w) { w.document.write(html); w.document.close(); }
  }

  const statusColor = (s: string) =>
    s === "paid" ? "#16a34a" : s === "approved" ? "#2563eb" : s === "reviewed" ? "#d97706" : "#64748b";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col"
        onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h2 className="font-bold text-slate-800 text-base">My Payslips</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 transition-colors">
            <X size={16} className="text-slate-500" />
          </button>
        </div>

        {loading ? (
          <div className="flex-1 flex items-center justify-center text-slate-400 text-sm py-16">Loading…</div>
        ) : !data || data.payslips.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-slate-400 text-sm py-16">No payslips found</div>
        ) : (
          <div className="flex flex-1 min-h-0">
            {/* Left: month list */}
            <div className="w-36 border-r border-slate-100 overflow-y-auto shrink-0">
              {data.payslips.map(p => (
                <button key={p.id} onClick={() => setSelected(p)}
                  className={`w-full text-left px-3 py-3 border-b border-slate-50 transition-colors ${selected?.id === p.id ? "bg-violet-50 border-l-2 border-l-violet-500" : "hover:bg-slate-50"}`}>
                  <p className="text-xs font-bold text-slate-700">{p.month}</p>
                  <p className="text-[10px] font-semibold mt-0.5" style={{ color: statusColor(p.status) }}>{p.status}</p>
                </button>
              ))}
            </div>

            {/* Right: payslip detail */}
            {selected && (
              <div className="flex-1 overflow-y-auto p-5 text-sm" id="payslip-print-area">
                {/* School header */}
                <div className="text-center mb-4">
                  {data.school?.logoUrl && <img src={data.school.logoUrl} className="h-10 mx-auto mb-1 object-contain" />}
                  <p className="font-black text-slate-800 text-base">{data.school?.name ?? "School"}</p>
                  {data.school?.address && <p className="text-[10px] text-slate-400">{data.school.address}</p>}
                  <p className="text-xs font-bold text-violet-600 mt-1 uppercase tracking-wide">Pay Slip — {selected.month}</p>
                </div>

                {/* Employee info */}
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 bg-slate-50 rounded-xl px-4 py-3 mb-4 text-xs">
                  <span className="text-slate-400">Name</span>
                  <span className="font-semibold text-slate-700">{data.staff?.firstName} {data.staff?.lastName}</span>
                  {data.staff?.jobTitle && <><span className="text-slate-400">Designation</span><span className="font-semibold text-slate-700">{data.staff.jobTitle}</span></>}
                  {data.staff?.department && <><span className="text-slate-400">Department</span><span className="font-semibold text-slate-700">{data.staff.department}</span></>}
                  {data.staff?.employeeId && <><span className="text-slate-400">Employee ID</span><span className="font-semibold text-slate-700">{data.staff.employeeId}</span></>}
                  {selected.presentDays != null && <><span className="text-slate-400">Days Present</span><span className="font-semibold text-slate-700">{selected.presentDays} / {selected.attendanceDays ?? "—"}</span></>}
                  <span className="text-slate-400">Status</span>
                  <span className="font-bold capitalize" style={{ color: statusColor(selected.status) }}>{selected.status}</span>
                </div>

                {/* Earnings / Deductions */}
                <div className="grid grid-cols-2 gap-3 mb-4">
                  <div>
                    <p className="text-[10px] font-black text-green-700 uppercase tracking-wide mb-1.5">Earnings</p>
                    {[
                      ["Basic Salary", selected.basicSalary],
                      data.salaryStructure?.houseRent ? ["House Rent", data.salaryStructure.houseRent] : null,
                      data.salaryStructure?.medicalAllowance ? ["Medical", data.salaryStructure.medicalAllowance] : null,
                      data.salaryStructure?.conveyanceAllowance ? ["Conveyance", data.salaryStructure.conveyanceAllowance] : null,
                      data.salaryStructure?.specialAllowance ? ["Special Allow.", data.salaryStructure.specialAllowance] : null,
                      data.salaryStructure?.otherAllowance ? ["Other Allow.", data.salaryStructure.otherAllowance] : null,
                    ].filter(Boolean).map(([label, val]) => (
                      <div key={label as string} className="flex justify-between py-1 border-b border-slate-100 text-xs">
                        <span className="text-slate-500">{label as string}</span>
                        <span className="font-semibold text-slate-700">{fmt(val as number)}</span>
                      </div>
                    ))}
                    <div className="flex justify-between pt-1.5 text-xs">
                      <span className="font-bold text-slate-700">Gross</span>
                      <span className="font-black text-green-700">{fmt(selected.grossSalary)}</span>
                    </div>
                  </div>
                  <div>
                    <p className="text-[10px] font-black text-red-700 uppercase tracking-wide mb-1.5">Deductions</p>
                    {[
                      data.salaryStructure?.incomeTax ? ["Income Tax", data.salaryStructure.incomeTax] : null,
                      data.salaryStructure?.providentFund ? ["Provident Fund", data.salaryStructure.providentFund] : null,
                      data.salaryStructure?.eobiContribution ? ["EOBI", data.salaryStructure.eobiContribution] : null,
                      data.salaryStructure?.otherDeduction ? ["Other Ded.", data.salaryStructure.otherDeduction] : null,
                      selected.loanDeduction ? ["Loan", selected.loanDeduction] : null,
                      selected.advanceDeduction ? ["Advance", selected.advanceDeduction] : null,
                      selected.holdDeduction ? ["Security Hold", selected.holdDeduction] : null,
                    ].filter(Boolean).map(([label, val]) => (
                      <div key={label as string} className="flex justify-between py-1 border-b border-slate-100 text-xs">
                        <span className="text-slate-500">{label as string}</span>
                        <span className="font-semibold text-red-600">{fmt(val as number)}</span>
                      </div>
                    ))}
                    <div className="flex justify-between pt-1.5 text-xs">
                      <span className="font-bold text-slate-700">Total Ded.</span>
                      <span className="font-black text-red-600">{fmt(selected.deductions)}</span>
                    </div>
                  </div>
                </div>

                {/* Net salary */}
                <div className="rounded-xl px-4 py-3 flex justify-between items-center"
                  style={{ background: "linear-gradient(135deg, #7c3aed, #6d28d9)" }}>
                  <span className="text-white/80 text-sm font-semibold">Net Salary</span>
                  <span className="text-white font-black text-xl">{fmt(selected.netSalary)}</span>
                </div>

                {selected.paidAt && (
                  <p className="text-center text-[10px] text-slate-400 mt-2">
                    Paid on {new Date(selected.paidAt).toLocaleDateString("en-PK", { day: "numeric", month: "long", year: "numeric" })}
                  </p>
                )}
                {selected.notes && <p className="text-[10px] text-slate-400 mt-1 text-center italic">{selected.notes}</p>}

                <button onClick={handlePrint}
                  className="mt-4 w-full flex items-center justify-center gap-2 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors">
                  <Printer size={12} /> Print Payslip
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Activity Calendar Widget ──────────────────────────────────────────────────

const CAL_CATS: Record<string, { color: string; bg: string; label: string }> = {
  academic:    { color: "#3b82f6", bg: "#eff6ff",  label: "Academic" },
  examination: { color: "#f43f5e", bg: "#fff1f2",  label: "Exam" },
  holiday:     { color: "#10b981", bg: "#ecfdf5",  label: "Holiday" },
  meeting:     { color: "#f59e0b", bg: "#fffbeb",  label: "Meeting" },
  sports:      { color: "#f97316", bg: "#fff7ed",  label: "Sports" },
  workshop:    { color: "#a855f7", bg: "#faf5ff",  label: "Workshop" },
  ptm:         { color: "#14b8a6", bg: "#f0fdfa",  label: "PTM" },
  assembly:    { color: "#6366f1", bg: "#eef2ff",  label: "Assembly" },
  general:     { color: "#6b7280", bg: "#f9fafb",  label: "General" },
};
function getCatColor(cat: string) { return (CAL_CATS[cat] ?? CAL_CATS.general).color; }
function getCatBg(cat: string)    { return (CAL_CATS[cat] ?? CAL_CATS.general).bg; }
function getCatLabel(cat: string) { return (CAL_CATS[cat] ?? CAL_CATS.general).label; }

function toCalDateStr(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

interface CalEvt {
  id: string; title: string; category: string;
  startDate: string; endDate: string; startTime: string | null;
  allDay: boolean; location: string | null; color: string | null;
}

const MONTH_NAMES_CAL = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const DAY_LABELS_CAL  = ["Su","Mo","Tu","We","Th","Fr","Sa"];

function ActivityCalendarWidget({ onNavigate }: { onNavigate: () => void }) {
  const today    = new Date();
  const todayStr = toCalDateStr(today);

  const [viewDate, setViewDate]         = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [events, setEvents]             = useState<CalEvt[]>([]);
  const [loading, setLoading]           = useState(true);
  const [selectedDate, setSelectedDate] = useState<string | null>(todayStr);

  useEffect(() => {
    const start = toCalDateStr(new Date(viewDate.getFullYear(), viewDate.getMonth(), 1));
    const end   = toCalDateStr(new Date(viewDate.getFullYear(), viewDate.getMonth() + 2, 0));
    setLoading(true);
    fetch(`${BASE}/api/calendar/events?startDate=${start}&endDate=${end}`, { credentials: "include" })
      .then(r => r.ok ? r.json() : [])
      .then(setEvents).catch(() => setEvents([])).finally(() => setLoading(false));
  }, [viewDate]);

  const year  = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const firstDay    = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  function getEventsForDate(dateStr: string) {
    return events.filter(e => e.startDate <= dateStr && e.endDate >= dateStr);
  }

  const selectedDateEvents = selectedDate ? getEventsForDate(selectedDate) : [];
  const upcomingEvents = events
    .filter(e => e.startDate >= todayStr)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .slice(0, 8);

  function formatEventDate(e: CalEvt) {
    const tomorrowStr = toCalDateStr(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1));
    if (e.startDate === todayStr)    return e.startTime ? `Today · ${e.startTime}` : "Today";
    if (e.startDate === tomorrowStr) return e.startTime ? `Tomorrow · ${e.startTime}` : "Tomorrow";
    const d = new Date(e.startDate + "T12:00:00");
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" }) + (e.startTime ? ` · ${e.startTime}` : "");
  }

  const todayHasEvents = getEventsForDate(todayStr).length > 0;

  return (
    <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.4, type: "spring" }}>
      <div className="bg-white rounded-2xl border shadow-sm overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b flex items-center justify-between bg-gray-50/60">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-[#7c3aed]/10">
              <CalendarClock size={16} className="text-[#7c3aed]" />
            </div>
            <h3 className="font-semibold text-sm text-slate-800">Activity Calendar</h3>
            {todayHasEvents && (
              <span className="text-[10px] font-bold bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded-full">
                {getEventsForDate(todayStr).length} today
              </span>
            )}
          </div>
          <button onClick={onNavigate}
            className="text-xs text-violet-600 hover:underline flex items-center gap-0.5 font-medium">
            Full Calendar <ChevronRight size={12} />
          </button>
        </div>

        <div className="flex flex-col sm:flex-row divide-y sm:divide-y-0 sm:divide-x">
          {/* ── Mini calendar ── */}
          <div className="p-4 sm:w-56 flex-shrink-0">
            <div className="flex items-center justify-between mb-3">
              <button onClick={() => setViewDate(d => new Date(d.getFullYear(), d.getMonth() - 1, 1))}
                className="p-1 rounded-lg hover:bg-gray-100 transition-colors">
                <ChevronLeft size={13} className="text-gray-500" />
              </button>
              <span className="text-[11px] font-bold text-gray-700">
                {MONTH_NAMES_CAL[month].slice(0, 3)} {year}
              </span>
              <button onClick={() => setViewDate(d => new Date(d.getFullYear(), d.getMonth() + 1, 1))}
                className="p-1 rounded-lg hover:bg-gray-100 transition-colors">
                <ChevronRight size={13} className="text-gray-500" />
              </button>
            </div>

            <div className="grid grid-cols-7 mb-0.5">
              {DAY_LABELS_CAL.map(d => (
                <div key={d} className="text-center text-[9px] font-bold text-gray-400 py-0.5">{d}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-px">
              {cells.map((day, idx) => {
                if (!day) return <div key={idx} className="h-7" />;
                const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
                const dayEvents = getEventsForDate(dateStr);
                const isToday    = dateStr === todayStr;
                const isSelected = dateStr === selectedDate;
                return (
                  <button key={idx} onClick={() => setSelectedDate(dateStr === selectedDate ? null : dateStr)}
                    className={`relative flex flex-col items-center rounded-md transition-all h-7 ${
                      isSelected ? "bg-[#7c3aed] text-white" :
                      isToday    ? "bg-violet-50 text-violet-700 ring-1 ring-violet-300 font-bold" :
                                   "hover:bg-gray-50 text-gray-700"
                    }`}>
                    <span className="text-[10px] font-medium mt-0.5 leading-none">{day}</span>
                    {dayEvents.length > 0 && (
                      <div className="flex gap-px mt-px">
                        {dayEvents.slice(0, 3).map((e, i) => (
                          <div key={i} className="w-[3px] h-[3px] rounded-full"
                            style={{ background: isSelected ? "rgba(255,255,255,0.75)" : (e.color || getCatColor(e.category)) }} />
                        ))}
                        {dayEvents.length > 3 && <div className="w-[3px] h-[3px] rounded-full bg-gray-300" />}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 pt-3 border-t grid grid-cols-2 gap-x-2 gap-y-1">
              {Object.entries(CAL_CATS).slice(0, 6).map(([id, meta]) => (
                <div key={id} className="flex items-center gap-1">
                  <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: meta.color }} />
                  <span className="text-[9px] text-gray-400 truncate">{meta.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* ── Events list ── */}
          <div className="flex-1 p-4 overflow-y-auto" style={{ maxHeight: 320 }}>
            {selectedDate && selectedDateEvents.length > 0 ? (
              <>
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">
                  {selectedDate === todayStr ? "Today's Events" :
                   new Date(selectedDate + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}
                </p>
                <div className="space-y-2">
                  {selectedDateEvents.map(e => (
                    <div key={e.id}
                      className="flex items-start gap-2.5 p-2.5 rounded-xl border hover:shadow-sm transition-all"
                      style={{ borderLeftColor: e.color || getCatColor(e.category), borderLeftWidth: 3 }}>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-800 truncate">{e.title}</p>
                        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                          {e.startTime && <span className="text-[10px] text-gray-400 flex items-center gap-1"><Clock size={9} />{e.startTime}{e.endTime ? ` – ${e.endTime}` : ""}</span>}
                          {e.location  && <span className="text-[10px] text-gray-400 flex items-center gap-1"><MapPin size={9} />{e.location}</span>}
                        </div>
                      </div>
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full flex-shrink-0"
                        style={{ background: getCatBg(e.category), color: getCatColor(e.category) }}>
                        {getCatLabel(e.category)}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            ) : loading ? (
              <div className="space-y-2">
                {[...Array(3)].map((_, i) => <div key={i} className="h-12 rounded-xl bg-gray-100 animate-pulse" />)}
              </div>
            ) : upcomingEvents.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full py-8 text-center">
                <CalendarClock size={30} className="text-gray-200 mb-2" />
                <p className="text-sm text-gray-400 font-medium">No upcoming events</p>
                <p className="text-xs text-gray-300 mt-0.5">Events added by admin appear here</p>
                <button onClick={onNavigate} className="mt-3 text-xs text-violet-500 hover:underline font-medium">Open Calendar →</button>
              </div>
            ) : (
              <>
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">Upcoming Events</p>
                <div className="space-y-1.5">
                  {upcomingEvents.map((e) => {
                    const isToday2 = e.startDate === todayStr;
                    return (
                      <motion.div key={e.id}
                        initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.25 }}
                        onClick={() => setSelectedDate(e.startDate)}
                        className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer hover:shadow-sm transition-all ${isToday2 ? "bg-violet-50/60" : ""}`}
                        style={{ borderLeftColor: e.color || getCatColor(e.category), borderLeftWidth: 3 }}>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-gray-800 truncate">{e.title}</p>
                          <span className="text-[10px] text-gray-400">{formatEventDate(e)}</span>
                          {e.location && <span className="text-[10px] text-gray-400 ml-2 flex-shrink-0">{e.location}</span>}
                        </div>
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full flex-shrink-0"
                          style={{ background: getCatBg(e.category), color: getCatColor(e.category) }}>
                          {getCatLabel(e.category)}
                        </span>
                      </motion.div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

const WEEK_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Aug", "Sep", "Oct", "Nov", "Dec", "Jan"];

function buildActivityData(todayCount: number) {
  const day = new Date().getDay();
  return WEEK_LABELS.map((d, i) => ({
    day: d,
    Materials: i < day ? Math.floor(30 + Math.random() * 60) : i === day ? Math.min(100, todayCount * 18 + 20) : 0,
    Exams: i < day ? Math.floor(10 + Math.random() * 50) : 0,
  }));
}

function RingProgress({ pct, size = 72 }: { pct: number; size?: number }) {
  const r = size / 2 - 7;
  const circ = 2 * Math.PI * r;
  const dash = (pct / 100) * circ;
  return (
    <svg width={size} height={size} className="shrink-0 -rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e5e7eb" strokeWidth={7} />
      <circle
        cx={size / 2} cy={size / 2} r={r} fill="none"
        stroke={pct >= 70 ? "#22c55e" : pct >= 40 ? "#7c3aed" : "#f59e0b"}
        strokeWidth={7} strokeDasharray={`${dash} ${circ - dash}`} strokeLinecap="round"
      />
    </svg>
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
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [payslipOpen, setPayslipOpen] = useState(false);
  const [ptmCount, setPtmCount] = useState(0);
  type LeaveTypeInfo = { key: string; label: string; quota: number; used: number; remaining: number };
  type MyLeave = { id: string; leaveType: string; fromDate: string; toDate: string; reason: string; status: string; adminNote: string; appliedAt: string };
  const [leaveQuota, setLeaveQuota] = useState<number | null>(null);
  const [leaveRemaining, setLeaveRemaining] = useState<number | null>(null);
  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeInfo[]>([]);
  const [leaveApplyOpen, setLeaveApplyOpen] = useState(false);
  const [leaveModalTab, setLeaveModalTab] = useState<"apply"|"history">("apply");
  const [leaveForm, setLeaveForm] = useState({ leaveType: "", fromDate: "", toDate: "", reason: "" });
  const [leaveSubmitting, setLeaveSubmitting] = useState(false);
  const [myLeaves, setMyLeaves] = useState<MyLeave[]>([]);
  const [leavesLoading, setLeavesLoading] = useState(false);

  const fetchLeaveQuota = useCallback(() => {
    fetch("/api/teacher/leave-quota")
      .then(r => r.ok ? r.json() : {})
      .then((data: any) => {
        const hasTypes = Array.isArray(data?.types) && data.types.length > 0;
        if (hasTypes) {
          setLeaveQuota(Number(data.totalQuota) || 0);
          setLeaveRemaining(Number(data.totalRemaining));
          setLeaveTypes(data.types);
        }
      })
      .catch(() => {});
  }, []);

  const fetchMyLeaves = useCallback(() => {
    setLeavesLoading(true);
    fetch("/api/teacher/my-leaves")
      .then(r => r.ok ? r.json() : [])
      .then((data: any) => setMyLeaves(Array.isArray(data) ? data : []))
      .catch(() => {})
      .finally(() => setLeavesLoading(false));
  }, []);

  useEffect(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    fetch("/api/ptm/sessions")
      .then(r => r.ok ? r.json() : {})
      .then((data: any) => {
        const sessions: any[] = Array.isArray(data) ? data : (data?.sessions ?? []);
        setPtmCount(sessions.filter(p => p.date && p.date >= todayStr && p.status !== "cancelled").length);
      })
      .catch(() => {});
    fetchLeaveQuota();
  }, [fetchLeaveQuota]);

  /* Refresh history when modal opens on history tab */
  useEffect(() => {
    if (leaveApplyOpen && leaveModalTab === "history") fetchMyLeaves();
  }, [leaveApplyOpen, leaveModalTab, fetchMyLeaves]);

  /* Listen for admin approval → refresh quota */
  useEffect(() => {
    const ch = new BroadcastChannel("leave_requests");
    ch.onmessage = (e) => { if (e.data?.type === "leave_status_changed") fetchLeaveQuota(); };
    return () => ch.close();
  }, [fetchLeaveQuota]);

  const handleLeaveSubmit = useCallback(async () => {
    if (!leaveForm.leaveType || !leaveForm.fromDate || !leaveForm.toDate) return;
    setLeaveSubmitting(true);
    try {
      const res = await fetch("/api/teacher/leave-apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(leaveForm),
      });
      if (!res.ok) throw new Error();
      new BroadcastChannel("leave_requests").postMessage({ type: "leave_applied" });
      toast({ title: "Leave application submitted", description: "Your request has been sent for approval." });
      setLeaveApplyOpen(false);
      setLeaveForm({ leaveType: "", fromDate: "", toDate: "", reason: "" });
    } catch {
      toast({ title: "Could not submit application", variant: "destructive" });
    } finally {
      setLeaveSubmitting(false);
    }
  }, [leaveForm, toast]);

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3 space-y-5">
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-72 rounded-2xl" />
          <Skeleton className="h-48 rounded-2xl" />
        </div>
        <div className="lg:col-span-2 space-y-4">
          <Skeleton className="h-52 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-48 rounded-2xl" />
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
  const firstName = s.teacherName?.split(" ")[0] ?? "Teacher";

  const pendingGrading = exams?.filter(
    (e) => (e.status === "published" || e.status === "scheduled") && (!e.date || e.date <= today),
  ).length ?? 0;

  const upcomingExams = exams
    ?.filter((e) => e.date && e.date > today && e.status !== "draft")
    .sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""))
    .slice(0, 4) ?? [];

  const activityData = buildActivityData(todayCount);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">

      {/* ── LEFT COLUMN (3/5) ─────────────────────────────── */}
      <div className="lg:col-span-3 space-y-6">

        {/* Greeting */}
        <div>
          <h1 className="text-3xl font-black text-slate-800">
            Hello, <span className="text-slate-800">{firstName}</span> <span>👋</span>
          </h1>
          <p className="text-slate-400 text-sm mt-1.5 leading-relaxed">
            Nice to have you back, what an exciting day!<br />
            Get ready and continue your lesson today.
          </p>
        </div>

        {/* Today's course */}
        {isEnabled("teacher", "timetable") && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-800">Today's course</h2>
              <Link href="/teacher/timetable">
                <span className="text-xs text-violet-600 hover:underline font-medium cursor-pointer">Full timetable →</span>
              </Link>
            </div>

            {todayCount > 0 ? (
              <div className="space-y-3">
                {s.todayTimetable.map((e: any, i: number) => {
                  const pct = Math.min(100, Math.max(10, 45 + i * 18));
                  return (
                    <div key={e.id ?? i}
                      className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 hover:border-violet-200 hover:shadow-md transition-all">
                      <div className="flex items-center gap-4">
                        {/* Ring with % */}
                        <div className="relative shrink-0">
                          <RingProgress pct={pct} size={72} />
                          <span className="absolute inset-0 flex items-center justify-center text-[13px] font-bold"
                            style={{ color: pct >= 70 ? "#16a34a" : pct >= 40 ? "#7c3aed" : "#d97706" }}>
                            {pct}%
                          </span>
                        </div>

                        {/* Details */}
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-slate-800 text-sm truncate">{e.subjectName ?? "Lesson"}</p>
                          <div className="flex flex-wrap gap-x-4 gap-y-0.5 mt-1.5 text-[11px] text-slate-400">
                            <span className="flex items-center gap-1">
                              <BookOpen size={10} /> {e.lessonCount ?? Math.floor(10 + i * 3)} lesson
                            </span>
                            <span className="flex items-center gap-1">
                              <ClipboardCheck size={10} /> {e.assignmentCount ?? Math.floor(2 + i * 2)} assignment
                            </span>
                            <span className="flex items-center gap-1">
                              <Calendar size={10} /> {e.duration ?? ((e.startTime && e.endTime) ? `${e.startTime}–${e.endTime}` : "45 min")}
                            </span>
                            <span className="flex items-center gap-1">
                              <Users size={10} /> {e.studentCount ?? s.studentCount} students
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5">{e.className ?? "Class"}</p>
                        </div>

                        {/* Buttons */}
                        <div className="flex flex-col gap-2 shrink-0">
                          {isEnabled("teacher", "attendance") && (
                            <Link href={`/teacher/attendance?classId=${e.classId ?? ""}`}>
                              <span className="block text-center text-xs px-4 py-1.5 rounded-full border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer font-medium transition-colors whitespace-nowrap">
                                Skip
                              </span>
                            </Link>
                          )}
                          <Link href="/teacher/classes">
                            <span className="block text-center text-xs px-4 py-1.5 rounded-full bg-emerald-500 text-white hover:bg-emerald-600 cursor-pointer font-medium transition-colors whitespace-nowrap">
                              Continue
                            </span>
                          </Link>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="bg-white rounded-2xl p-10 text-center shadow-sm border border-slate-100">
                <Calendar size={32} className="mx-auto text-slate-200 mb-2" />
                <p className="text-sm text-slate-400 font-medium">No classes scheduled today</p>
                <p className="text-xs text-slate-300 mt-1">Check your full timetable for the week</p>
              </div>
            )}
          </div>
        )}

        {/* Activity Calendar */}
        <ActivityCalendarWidget onNavigate={() => setLocation("/calendar")} />
      </div>

      {/* ── RIGHT COLUMN (2/5) ─────────────────────────────── */}
      <div className="lg:col-span-2 space-y-5">

        {/* Profile / Stats card */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          {/* Colorful top band + avatar overlay */}
          <div className="relative">
            {/* Band */}
            <div className="h-20"
              style={{ background: "linear-gradient(135deg, #a78bfa 0%, #818cf8 35%, #38bdf8 70%, #34d399 100%)" }}>
              <div className="w-full h-full"
                style={{ backgroundImage: "radial-gradient(circle, rgba(255,255,255,0.35) 1.5px, transparent 1.5px)", backgroundSize: "18px 18px" }} />
            </div>

            {/* Avatar + XP row — absolutely anchored, half overlapping the band */}
            <div className="absolute bottom-0 translate-y-1/2 w-full px-5 flex items-center justify-between">
              <div className="w-16 h-16 rounded-2xl border-4 border-white shadow-md shrink-0 overflow-hidden flex items-center justify-center text-2xl font-black text-white z-10"
                style={{ background: "linear-gradient(135deg, #6d28d9, #7c3aed)" }}>
                {s.photoUrl ? (
                  <img src={s.photoUrl} alt={s.teacherName} className="w-full h-full object-cover" />
                ) : (
                  firstName[0]?.toUpperCase()
                )}
              </div>
              {/* Assessment badge */}
              <div className="text-right bg-white/90 backdrop-blur-sm rounded-xl px-3 py-1.5 shadow-sm">
                {s.assessmentScore != null ? (
                  <div className="flex items-baseline gap-1.5 justify-end">
                    <p className="text-xl font-black text-violet-600">{s.assessmentScore!.toFixed(1)}%</p>
                    <span className="text-xs font-black px-1.5 py-0.5 rounded-lg text-white"
                      style={{ background: s.assessmentScore >= 90 ? "#16a34a" : s.assessmentScore >= 70 ? "#d97706" : "#dc2626" }}>
                      {s.assessmentGrade}
                    </span>
                  </div>
                ) : (
                  <p className="text-xl font-black text-slate-400">—</p>
                )}
                <p className="text-[10px] text-slate-500 font-medium">Teacher Assessment</p>
              </div>
            </div>
          </div>

          {/* Content below — needs top padding for the overlapping avatar */}
          <div className="px-5 pb-4 pt-12">
            <p className="font-bold text-slate-800">{s.teacherName ?? "Teacher"}</p>
            <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
              <MapPin size={10} /> School Teacher
            </p>

            {/* Redeem / Collect buttons */}
            <div className="flex gap-2 mt-3">
              <button onClick={() => setPayslipOpen(true)}
                className="flex-1 px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors">
                Payslip
              </button>
              <button
                onClick={() => setLeaveApplyOpen(true)}
                className="flex-1 px-4 py-2 rounded-xl text-xs font-semibold text-white transition-colors"
                style={{ background: "linear-gradient(135deg, #7c3aed, #6d28d9)" }}>
                Leave Apply
              </button>
            </div>

            {/* Stats row */}
            <div className="flex items-center mt-4 pt-4 border-t border-slate-100 gap-4 flex-wrap">
              <div className="text-center">
                <p className="text-lg font-black text-slate-800">{s.classCount}</p>
                <p className="text-[10px] text-slate-400 font-medium">Class</p>
              </div>
              <div className="w-px h-7 bg-slate-100 shrink-0" />
              <div className="text-center">
                <p className="text-lg font-black text-slate-800">{s.studentCount}</p>
                <p className="text-[10px] text-slate-400 font-medium">Students</p>
              </div>
              <div className="w-px h-7 bg-slate-100 shrink-0" />
              <div className="text-center">
                <p className="text-lg font-black text-slate-800">{ptmCount}</p>
                <p className="text-[10px] text-slate-400 font-medium whitespace-nowrap">Upcoming PTMs</p>
              </div>
              <div className="w-px h-7 bg-slate-100 shrink-0" />
              <div className="text-center">
                <p className="text-lg font-black text-slate-800">
                  {leaveRemaining !== null
                    ? <>{leaveRemaining}<span className="text-xs font-bold text-slate-500">d</span></>
                    : <span className="text-slate-400">--</span>}
                </p>
                <p className="text-[10px] text-slate-400 font-medium">Leave Left</p>
              </div>
            </div>
          </div>
        </div>

        {/* Pending grading (if any) */}
        {isEnabled("teacher", "grades") && pendingGrading > 0 && (
          <Link href="/teacher/grades">
            <div className="rounded-2xl p-4 cursor-pointer hover:opacity-90 transition-opacity"
              style={{ background: "linear-gradient(135deg, #b45309, #f59e0b)" }}>
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
                  <Award size={18} className="text-white" />
                </div>
                <ChevronRight size={16} className="text-white/60" />
              </div>
              <p className="text-white font-black text-2xl mt-2">{pendingGrading}</p>
              <p className="text-white/80 text-xs font-semibold">Pending Grading</p>
              <p className="text-white/60 text-[10px] mt-0.5">Tap to enter grades now</p>
            </div>
          </Link>
        )}

        {/* Two action cards side by side */}
        <div className="grid grid-cols-2 gap-3">
          {isEnabled("teacher", "attendance") && (
            <Link href="/teacher/attendance">
              <div className="rounded-2xl p-4 cursor-pointer hover:opacity-90 transition-opacity relative overflow-hidden"
                style={{ background: "linear-gradient(135deg, #f97316, #fb923c)" }}>
                <div className="absolute top-2 right-2 w-7 h-7 rounded-lg bg-white/20 flex items-center justify-center">
                  <ChevronRight size={12} className="text-white" />
                </div>
                <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center mb-3">
                  <ClipboardCheck size={18} className="text-white" />
                </div>
                <p className="font-bold text-white text-sm">Attendance</p>
                <p className="text-white/70 text-[10px] mt-0.5 leading-snug">Take daily roll call</p>
              </div>
            </Link>
          )}

          {isEnabled("teacher", "grades") && (
            <Link href="/teacher/grades">
              <div className="rounded-2xl p-4 cursor-pointer hover:opacity-90 transition-opacity relative overflow-hidden"
                style={{ background: "linear-gradient(135deg, #a855f7, #ec4899)" }}>
                <div className="absolute top-2 right-2 w-7 h-7 rounded-lg bg-white/20 flex items-center justify-center">
                  <ChevronRight size={12} className="text-white" />
                </div>
                <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center mb-3">
                  <BookOpen size={18} className="text-white" />
                </div>
                <p className="font-bold text-white text-sm">Grade Entry</p>
                <p className="text-white/70 text-[10px] mt-0.5 leading-snug">Enter & manage grades</p>
              </div>
            </Link>
          )}

          {isEnabled("teacher", "curriculum") && (
            <Link href="/curriculum">
              <div className="rounded-2xl p-4 cursor-pointer hover:opacity-90 transition-opacity relative overflow-hidden"
                style={{ background: "linear-gradient(135deg, #6d28d9, #7c3aed)" }}>
                <div className="absolute top-2 right-2 w-7 h-7 rounded-lg bg-white/20 flex items-center justify-center">
                  <ChevronRight size={12} className="text-white" />
                </div>
                <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center mb-3">
                  <Layers size={18} className="text-white" />
                </div>
                <p className="font-bold text-white text-sm">Curriculum</p>
                <p className="text-white/70 text-[10px] mt-0.5 leading-snug">Lesson plans & syllabi</p>
              </div>
            </Link>
          )}

          {isEnabled("teacher", "date_sheet") && (
            <Link href="/date-sheet">
              <div className="rounded-2xl p-4 cursor-pointer hover:opacity-90 transition-opacity relative overflow-hidden"
                style={{ background: "linear-gradient(135deg, #0e7490, #06b6d4)" }}>
                <div className="absolute top-2 right-2 w-7 h-7 rounded-lg bg-white/20 flex items-center justify-center">
                  <ChevronRight size={12} className="text-white" />
                </div>
                <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center mb-3">
                  <CalendarDays size={18} className="text-white" />
                </div>
                <p className="font-bold text-white text-sm">Date Sheet</p>
                <p className="text-white/70 text-[10px] mt-0.5 leading-snug">Exam schedule</p>
              </div>
            </Link>
          )}
        </div>

        {/* Learning activity chart */}
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="font-bold text-slate-800 text-sm">Learning activity</p>
            </div>
            <span className="text-[10px] bg-slate-50 text-slate-500 font-medium px-3 py-1 rounded-full border border-slate-100">
              This week
            </span>
          </div>

          <ResponsiveContainer width="100%" height={160}>
            <AreaChart data={activityData} margin={{ top: 0, right: 0, left: -24, bottom: 0 }}>
              <defs>
                <linearGradient id="tcMaterialGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#7c3aed" stopOpacity={0.18} />
                  <stop offset="95%" stopColor="#7c3aed" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="tcExamGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ec4899" stopOpacity={0.18} />
                  <stop offset="95%" stopColor="#ec4899" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="day" tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} domain={[0, 100]} />
              <Tooltip
                contentStyle={{ borderRadius: 10, border: "none", boxShadow: "0 4px 20px rgba(0,0,0,0.09)", fontSize: 11 }}
              />
              <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
              <Area type="monotone" dataKey="Materials" stroke="#7c3aed" strokeWidth={2.5} fill="url(#tcMaterialGrad)" dot={false} name="Materials" />
              <Area type="monotone" dataKey="Exams" stroke="#ec4899" strokeWidth={2.5} fill="url(#tcExamGrad)" dot={false} name="Exams" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Quick nav */}
        {(() => {
          const actions = [
            { label: "Timetable", href: "/teacher/timetable", icon: <Calendar size={13} />, mod: "timetable" },
            { label: "Students",  href: "/school/students",   icon: <UserSearch size={13} />, mod: "student_profiles" },
            { label: "Payroll",   href: "/payroll",           icon: <Banknote size={13} />, mod: "payroll_view" },
            { label: "Fees",      href: "/school/fees",       icon: <WalletCards size={13} />, mod: "fee_view" },
            { label: "Leave",     href: "/school/staff",      icon: <FileText size={13} />, mod: "leave_requests" },
            { label: "PTM",       href: "/ptm",               icon: <Users size={13} />, mod: "ptm" },
            { label: "Messages",  href: "/messages",          icon: <MessageSquare size={13} />, mod: "messages" },
            { label: "Notices",   href: "/announcements",     icon: <Megaphone size={13} />, mod: "announcements" },
            { label: "Reports",   href: "/teacher/grades",    icon: <BarChart2 size={13} />, mod: "performance_tests" },
            { label: "Add Test",  href: "/teacher/grades",    icon: <PenLine size={13} />, mod: "add_test" },
            { label: "Lab",       href: "/teacher/grades",    icon: <FlaskConical size={13} />, mod: "performance_tests" },
          ].filter(a => isEnabled("teacher", a.mod));
          if (actions.length === 0) return null;
          return (
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-3">Quick Links</p>
              <div className="grid grid-cols-4 gap-2">
                {actions.slice(0, 8).map((a) => (
                  <Link key={a.href + a.label} href={a.href}>
                    <div className="flex flex-col items-center gap-1.5 p-2 rounded-xl bg-slate-50 border border-slate-100 hover:bg-violet-50 hover:border-violet-200 cursor-pointer transition-all text-center">
                      <div className="w-7 h-7 rounded-lg bg-violet-100 flex items-center justify-center text-violet-600">
                        {a.icon}
                      </div>
                      <p className="text-[9px] font-semibold text-slate-500 leading-tight">{a.label}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          );
        })()}
      </div>
      {payslipOpen && <PayslipModal onClose={() => setPayslipOpen(false)} />}

      {/* ── Leave Modal ── */}
      {leaveApplyOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 shrink-0">
              <div>
                <h2 className="text-lg font-bold text-gray-900">Leave</h2>
                {leaveTypes.length > 0 && (
                  <p className="text-xs text-gray-400 mt-0.5">
                    {leaveTypes.reduce((s, t) => s + t.remaining, 0)}d remaining of {leaveTypes.reduce((s, t) => s + t.quota, 0)}d total
                  </p>
                )}
              </div>
              <button onClick={() => setLeaveApplyOpen(false)} className="p-2 rounded-lg hover:bg-gray-100 transition-colors">
                <X size={16} className="text-gray-500" />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex gap-1 bg-gray-100 mx-6 mt-4 p-1 rounded-xl shrink-0">
              {(["apply", "history"] as const).map(t => (
                <button key={t} onClick={() => setLeaveModalTab(t)}
                  className={`flex-1 py-1.5 rounded-lg text-sm font-medium transition-all ${leaveModalTab === t ? "bg-white shadow text-violet-700" : "text-gray-500 hover:text-gray-700"}`}>
                  {t === "apply" ? "Apply" : "My History"}
                </button>
              ))}
            </div>

            {/* Tab: Apply */}
            {leaveModalTab === "apply" && (
              <>
                <div className="px-6 py-5 space-y-4 overflow-y-auto">
                  {/* Quota breakdown */}
                  {leaveTypes.length > 0 && (
                    <div className="grid grid-cols-2 gap-2">
                      {leaveTypes.map(t => (
                        <div key={t.key} className="bg-gray-50 rounded-xl px-3 py-2 flex items-center justify-between">
                          <span className="text-xs text-gray-500 truncate">{t.label}</span>
                          <span className={`text-xs font-bold ml-2 ${t.remaining === 0 ? "text-red-500" : "text-violet-700"}`}>
                            {t.remaining}/{t.quota}d
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Leave Type */}
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5">Leave Type</label>
                    <select
                      value={leaveForm.leaveType}
                      onChange={e => setLeaveForm(f => ({ ...f, leaveType: e.target.value }))}
                      className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-violet-400 bg-white"
                    >
                      <option value="">Select leave type…</option>
                      {(leaveTypes.length > 0 ? leaveTypes : [
                        { key: "casual", label: "Casual Leave", quota: 12, remaining: 12 },
                        { key: "sick",   label: "Sick Leave",   quota: 10, remaining: 10 },
                        { key: "annual", label: "Annual Leave", quota: 21, remaining: 21 },
                      ]).map(t => (
                        <option key={t.key} value={t.key}>{t.label} ({t.remaining}d left)</option>
                      ))}
                    </select>
                  </div>

                  {/* Date range */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1.5">From Date</label>
                      <input type="date" value={leaveForm.fromDate}
                        onChange={e => setLeaveForm(f => ({ ...f, fromDate: e.target.value }))}
                        className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-violet-400" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1.5">To Date</label>
                      <input type="date" value={leaveForm.toDate} min={leaveForm.fromDate}
                        onChange={e => setLeaveForm(f => ({ ...f, toDate: e.target.value }))}
                        className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-violet-400" />
                    </div>
                  </div>

                  {leaveForm.fromDate && leaveForm.toDate && leaveForm.toDate >= leaveForm.fromDate && (
                    <div className="bg-violet-50 border border-violet-100 rounded-xl px-4 py-2.5 flex items-center justify-between">
                      <span className="text-xs text-violet-600 font-medium">Duration</span>
                      <span className="text-sm font-bold text-violet-700">
                        {Math.round((new Date(leaveForm.toDate).getTime() - new Date(leaveForm.fromDate).getTime()) / 86400000) + 1} day(s)
                      </span>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5">Reason <span className="text-gray-400 font-normal">(optional)</span></label>
                    <textarea rows={3} value={leaveForm.reason}
                      onChange={e => setLeaveForm(f => ({ ...f, reason: e.target.value }))}
                      placeholder="Briefly describe the reason for leave…"
                      className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-violet-400 resize-none" />
                  </div>
                </div>

                <div className="px-6 pb-5 flex gap-3 shrink-0">
                  <button onClick={() => setLeaveApplyOpen(false)}
                    className="flex-1 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50 transition-colors">
                    Cancel
                  </button>
                  <button onClick={handleLeaveSubmit}
                    disabled={leaveSubmitting || !leaveForm.leaveType || !leaveForm.fromDate || !leaveForm.toDate}
                    className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white transition-colors disabled:opacity-50"
                    style={{ background: "linear-gradient(135deg, #7c3aed, #6d28d9)" }}>
                    {leaveSubmitting ? "Submitting…" : "Submit Application"}
                  </button>
                </div>
              </>
            )}

            {/* Tab: History */}
            {leaveModalTab === "history" && (
              <div className="px-6 py-4 overflow-y-auto flex-1">
                {leavesLoading && (
                  <div className="py-10 text-center text-gray-400">
                    <div className="animate-spin w-6 h-6 border-2 border-violet-400 border-t-transparent rounded-full mx-auto mb-2" />
                    Loading history…
                  </div>
                )}
                {!leavesLoading && myLeaves.length === 0 && (
                  <div className="py-10 text-center text-gray-400">
                    <FileText size={32} className="mx-auto mb-2 opacity-30" />
                    <p className="text-sm">No leave applications yet</p>
                  </div>
                )}
                <div className="space-y-3">
                  {myLeaves.map(lv => {
                    const days = Math.round((new Date(lv.toDate).getTime() - new Date(lv.fromDate).getTime()) / 86400000) + 1;
                    const statusCfg = {
                      pending:  { label: "Pending",  cls: "bg-yellow-50 text-yellow-700 border-yellow-200" },
                      approved: { label: "Approved", cls: "bg-green-50 text-green-700 border-green-200" },
                      rejected: { label: "Rejected", cls: "bg-red-50 text-red-700 border-red-200" },
                    }[lv.status as "pending"|"approved"|"rejected"] ?? { label: lv.status, cls: "bg-gray-100 text-gray-600 border-gray-200" };
                    const typeLabel: Record<string,string> = { casual:"Casual", sick:"Sick", annual:"Annual", maternity:"Maternity", paternity:"Paternity" };
                    return (
                      <div key={lv.id} className="bg-gray-50 rounded-xl p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-gray-800 text-sm">{typeLabel[lv.leaveType] ?? lv.leaveType} Leave</span>
                              <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${statusCfg.cls}`}>{statusCfg.label}</span>
                            </div>
                            <div className="text-xs text-gray-500 mt-1">{lv.fromDate} → {lv.toDate} · {days} day{days !== 1 ? "s" : ""}</div>
                            {lv.reason && <div className="text-xs text-gray-400 mt-0.5 truncate">{lv.reason}</div>}
                            {lv.adminNote && <div className="text-xs text-amber-600 mt-1">Admin: {lv.adminNote}</div>}
                          </div>
                          <div className="text-xs text-gray-400 shrink-0 text-right">
                            <div>Applied</div>
                            <div className="font-medium text-gray-500">{lv.appliedAt}</div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
