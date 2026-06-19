import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { Staff } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Plus, Printer, RefreshCw, ChevronRight, Bot, Trash2, Pencil } from "lucide-react";

const apiFetch = async (path: string, opts?: RequestInit) => {
  const res = await fetch(path, { headers: { "Content-Type": "application/json" }, ...opts });
  if (!res.ok) throw new Error(await res.text());
  if (res.status === 204) return null;
  return res.json();
};

const currentMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
function monthLabel(m: string) {
  const [y, mo] = m.split("-");
  return `${MONTHS[parseInt(mo) - 1]} ${y}`;
}

const STATUS_FLOW: Record<string, string> = { draft: "reviewed", reviewed: "approved", approved: "paid" };
const STATUS_LABELS: Record<string, string> = { draft: "Draft", reviewed: "Reviewed", approved: "Approved", paid: "Paid" };
const STATUS_COLORS: Record<string, string> = { draft: "bg-gray-100 text-gray-700", reviewed: "bg-blue-100 text-blue-700", approved: "bg-amber-100 text-amber-700", paid: "bg-green-100 text-green-700" };

interface Props { staff: Staff[] }

const EMPTY_FORM = { staffId: "", month: currentMonth(), basicSalary: "", allowances: "0", deductions: "0", holdDeduction: "0", loanDeduction: "0", notes: "" };

export default function PayrollProcessing({ staff }: Props) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [filterMonth, setFilterMonth] = useState(currentMonth());
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [printRecord, setPrintRecord] = useState<any>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiStaff, setAiStaff] = useState("");
  const [presentDays, setPresentDays] = useState("26");
  const [totalDays, setTotalDays] = useState("26");

  const { data: records = [], isLoading } = useQuery({ queryKey: ["payroll-records"], queryFn: () => apiFetch("/api/payroll") });
  const { data: structures = [] } = useQuery({ queryKey: ["salary-structures"], queryFn: () => apiFetch("/api/salary-structures") });
  const { data: loans = [] } = useQuery({ queryKey: ["loans-all"], queryFn: () => apiFetch("/api/loans") });

  const [schoolInfo, setSchoolInfo] = useState<{ name: string; phone: string | null; address: string | null; email: string | null; logoUrl: string | null }>({ name: "", phone: null, address: null, email: null, logoUrl: null });
  useEffect(() => {
    fetch("/api/me").then(r => r.json()).then((me: any) => {
      setSchoolInfo(s => ({ ...s, name: me.activeSchoolName ?? "", phone: me.activeSchoolPhone ?? null, logoUrl: me.activeSchoolLogoUrl ?? null }));
    }).catch(() => {});
    fetch("/api/campus-settings").then(r => r.json()).then((d: any) => {
      setSchoolInfo(s => ({ ...s, address: d.address ?? null, email: d.email ?? null, phone: s.phone ?? d.phone ?? null }));
    }).catch(() => {});
  }, []);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["payroll-records"] });

  const advanceStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => apiFetch(`/api/payroll/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),
    onSuccess: () => { invalidate(); toast({ title: "Status updated" }); },
  });

  const bulkGenerate = useMutation({
    mutationFn: (month: string) => apiFetch("/api/payroll/bulk-generate", { method: "POST", body: JSON.stringify({ month }) }),
    onSuccess: (data) => { invalidate(); toast({ title: `Generated ${data?.created ?? 0} records (${data?.skipped ?? 0} skipped)` }); },
  });

  const createRecord = useMutation({
    mutationFn: (data: any) => apiFetch("/api/payroll", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => { invalidate(); setOpen(false); toast({ title: "Payroll record created" }); },
  });

  const updateRecord = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => apiFetch(`/api/payroll/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    onSuccess: () => { invalidate(); setOpen(false); toast({ title: "Record updated" }); },
  });

  const deleteRecord = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/payroll/${id}`, { method: "DELETE" }),
    onSuccess: () => { invalidate(); setDeleteTarget(null); toast({ title: "Deleted" }); },
  });

  const filtered = useMemo(() => filterMonth ? records.filter((r: any) => r.month === filterMonth) : records, [records, filterMonth]);
  const totalNet = filtered.reduce((s: number, r: any) => s + (r.netSalary ?? 0), 0);
  const byStatus = { draft: 0, reviewed: 0, approved: 0, paid: 0 } as Record<string, number>;
  for (const r of filtered as any[]) byStatus[r.status] = (byStatus[r.status] ?? 0) + 1;

  function openEdit(r: any) {
    setEditing(r);
    setForm({ staffId: r.staffId, month: r.month, basicSalary: String(r.basicSalary), allowances: String(r.allowances), deductions: String(r.deductions), holdDeduction: String(r.holdDeduction ?? 0), loanDeduction: String(r.loanDeduction ?? 0), notes: r.notes ?? "" });
    setOpen(true);
  }

  async function handleSave() {
    const basic = Number(form.basicSalary) || 0;
    const allow = Number(form.allowances) || 0;
    const ded = Number(form.deductions) || 0;
    const hold = Number(form.holdDeduction) || 0;
    const loan = Number(form.loanDeduction) || 0;
    const gross = basic + allow;
    const net = gross - ded - hold - loan;
    const payload = { staffId: form.staffId, month: form.month, basicSalary: basic, allowances: allow, deductions: ded, holdDeduction: hold, loanDeduction: loan, grossSalary: gross, netSalary: net, notes: form.notes || null };
    try {
      if (editing) await updateRecord.mutateAsync({ id: editing.id, data: payload });
      else await createRecord.mutateAsync(payload);
    } catch { toast({ title: "Failed to save", variant: "destructive" }); }
  }

  function openAI(r: any) {
    setAiStaff(r.staffId);
    setAiOpen(true);
  }

  function handlePrintSlip(rec: any, earnRows: [string, number, boolean][], dedRows: [string, number, string][], totalDed: number) {
    const si = schoolInfo;
    const logoHtml = si.logoUrl
      ? `<img src="${si.logoUrl}" style="height:64px;width:64px;object-fit:contain;border-radius:8px;" />`
      : `<div style="height:64px;width:64px;background:#1e3a5f;border-radius:8px;display:flex;align-items:center;justify-content:center;color:#fff;font-size:24px;font-weight:700;">${(si.name || "S").charAt(0)}</div>`;
    const netSal = rec.netSalary ?? 0;
    const earnHtml = earnRows.map(([lbl, val, bold]) =>
      `<tr style="${bold ? "font-weight:700;border-top:1px solid #e5e7eb;" : ""}">
        <td style="padding:4px 8px 4px 0;color:${bold ? "#111" : "#555"}">${lbl}</td>
        <td style="padding:4px 0;text-align:right;color:${bold ? "#111" : "#333"}">PKR ${Number(val).toLocaleString()}</td>
      </tr>`).join("");
    const dedHtml = dedRows.map(([lbl, val]) =>
      `<tr>
        <td style="padding:4px 8px 4px 0;color:#555">${lbl}</td>
        <td style="padding:4px 0;text-align:right;color:#dc2626">PKR ${Number(val).toLocaleString()}</td>
      </tr>`).join("") +
      `<tr style="font-weight:700;border-top:1px solid #e5e7eb;">
        <td style="padding:4px 8px 4px 0">Total Deductions</td>
        <td style="padding:4px 0;text-align:right;color:#dc2626">PKR ${totalDed.toLocaleString()}</td>
      </tr>`;
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Salary Slip</title>
<style>
  * { margin:0;padding:0;box-sizing:border-box; }
  body { font-family: Arial, sans-serif; font-size: 13px; color: #111; background:#fff; }
  @page { size: A4; margin: 18mm 15mm; }
  @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
  .wrap { max-width: 680px; margin: 0 auto; }
  .header { background: #1e3a5f; color: #fff; padding: 18px 24px; display: flex; align-items: center; gap: 18px; border-radius: 8px 8px 0 0; }
  .school-name { font-size: 20px; font-weight: 700; letter-spacing: 0.3px; }
  .school-meta { font-size: 11px; opacity: 0.85; margin-top: 3px; }
  .title-bar { background: #f0f4fa; border: 1px solid #dde3ef; border-top: none; padding: 10px 24px; display: flex; justify-content: space-between; align-items: center; }
  .title-bar h2 { font-size: 16px; font-weight: 700; letter-spacing: 1px; color: #1e3a5f; }
  .title-bar .month { font-size: 12px; color: #555; }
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
  .net-bar .label { font-size: 13px; font-weight: 700; letter-spacing: 0.5px; }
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
      <div class="school-name">${si.name || "School"}</div>
      <div class="school-meta">
        ${si.address ? si.address + " &nbsp;|&nbsp; " : ""}${si.phone ? "Phone: " + si.phone : ""}${si.email ? " &nbsp;|&nbsp; " + si.email : ""}
      </div>
    </div>
  </div>
  <div class="title-bar">
    <h2>SALARY SLIP</h2>
    <span class="month">${monthLabel(rec.month)}</span>
  </div>
  <div class="section">
    <div class="info-grid">
      <div><span class="lbl">Employee: </span><span class="val">${rec.staffName ?? "—"}</span></div>
      <div><span class="lbl">Month: </span><span class="val">${monthLabel(rec.month)}</span></div>
      <div><span class="lbl">Present Days: </span><span class="val">${rec.presentDays ?? "—"} / ${rec.attendanceDays ?? "—"}</span></div>
      <div><span class="lbl">Status: </span><span class="val" style="text-transform:capitalize">${rec.status}</span></div>
      ${rec.paidAt ? `<div><span class="lbl">Paid On: </span><span class="val">${new Date(rec.paidAt).toLocaleDateString()}</span></div>` : ""}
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
    <span class="amount">PKR ${netSal.toLocaleString()}</span>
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

  const aiStaffRecord = staff.find((s) => s.id === aiStaff) as any;
  const aiStructure = structures.find((s: any) => s.staffId === aiStaff) as any;
  const aiLoan = loans.find((l: any) => l.staffId === aiStaff && l.status === "active") as any;
  const aiBasic = aiStructure?.basicSalary ?? (aiStaffRecord?.salary ? parseFloat(aiStaffRecord.salary) : 0);
  const aiAllowances = aiStructure ? aiStructure.houseRent + aiStructure.medicalAllowance + aiStructure.conveyanceAllowance + aiStructure.specialAllowance + aiStructure.otherAllowance : 0;
  const aiDeductions = aiStructure ? aiStructure.incomeTax + aiStructure.providentFund + aiStructure.eobiContribution + aiStructure.otherDeduction : 0;
  const aiAttRatio = totalDays > "0" ? Number(presentDays) / Number(totalDays) : 1;
  const aiCalculatedBasic = Math.round(aiBasic * aiAttRatio);
  const aiNet = aiCalculatedBasic + aiAllowances - aiDeductions - (aiLoan?.monthlyInstallment ?? 0);

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <Label className="text-sm shrink-0">Month:</Label>
          <Input type="month" value={filterMonth} onChange={(e) => setFilterMonth(e.target.value)} className="w-44" />
        </div>
        <div className="flex-1" />
        <Button variant="outline" size="sm" onClick={() => { setAiStaff(""); setAiOpen(true); }} className="gap-1.5">
          <Bot size={14} /> AI Assistant
        </Button>
        <Button variant="outline" size="sm" onClick={() => bulkGenerate.mutateAsync(filterMonth || currentMonth())} disabled={bulkGenerate.isPending} className="gap-1.5">
          <RefreshCw size={14} className={bulkGenerate.isPending ? "animate-spin" : ""} /> Bulk Generate
        </Button>
        <Button size="sm" onClick={() => { setEditing(null); setForm({ ...EMPTY_FORM, month: filterMonth || currentMonth() }); setOpen(true); }} className="gap-1.5">
          <Plus size={14} /> Add Record
        </Button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: "Total", value: filtered.length, color: "" },
          { label: "Draft", value: byStatus.draft ?? 0, color: "text-gray-600" },
          { label: "Reviewed", value: byStatus.reviewed ?? 0, color: "text-blue-600" },
          { label: "Approved", value: byStatus.approved ?? 0, color: "text-amber-600" },
          { label: "Paid", value: byStatus.paid ?? 0, color: "text-green-600" },
        ].map((s) => (
          <Card key={s.label}>
            <CardContent className="p-3 text-center">
              <p className="text-xs text-muted-foreground">{s.label}</p>
              <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="text-right text-sm text-muted-foreground">
        Total Net Payroll: <span className="font-bold text-foreground text-base">PKR {totalNet.toLocaleString()}</span>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-2"><Skeleton className="h-8 w-full" /><Skeleton className="h-8 w-full" /></div>
          ) : filtered.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground">
              <p className="mb-3">No payroll records for this month.</p>
              <Button size="sm" onClick={() => bulkGenerate.mutateAsync(filterMonth || currentMonth())} disabled={bulkGenerate.isPending}>
                <RefreshCw size={14} className="mr-1" /> Generate from Salary Structures
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="bg-[#1e3a5f] text-white text-xs">Employee</TableHead>
                    <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Basic</TableHead>
                    <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Allowances</TableHead>
                    <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Gross</TableHead>
                    <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Deductions</TableHead>
                    <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Hold</TableHead>
                    <TableHead className="bg-[#1e3a5f] text-white text-xs text-right">Loan</TableHead>
                    <TableHead className="bg-[#1e3a5f] text-white text-xs text-right font-bold">Net</TableHead>
                    <TableHead className="bg-[#1e3a5f] text-white text-xs">Status</TableHead>
                    <TableHead className="bg-[#1e3a5f] text-white text-xs w-32">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(filtered as any[]).map((r) => {
                    const nextStatus = STATUS_FLOW[r.status];
                    return (
                      <TableRow key={r.id} className="hover:bg-muted/30">
                        <TableCell className="font-medium text-sm py-2">{r.staffName ?? r.staffId.slice(0, 8)}</TableCell>
                        <TableCell className="text-right text-sm py-2">{(r.basicSalary ?? 0).toLocaleString()}</TableCell>
                        <TableCell className="text-right text-sm text-green-600 py-2">+{(r.allowances ?? 0).toLocaleString()}</TableCell>
                        <TableCell className="text-right text-sm py-2">{((r.grossSalary ?? r.basicSalary + r.allowances)).toLocaleString()}</TableCell>
                        <TableCell className="text-right text-sm text-red-500 py-2">-{(r.deductions ?? 0).toLocaleString()}</TableCell>
                        <TableCell className="text-right text-sm text-orange-500 py-2">-{(r.holdDeduction ?? 0).toLocaleString()}</TableCell>
                        <TableCell className="text-right text-sm text-purple-600 py-2">-{(r.loanDeduction ?? 0).toLocaleString()}</TableCell>
                        <TableCell className="text-right text-sm font-bold py-2">PKR {(r.netSalary ?? 0).toLocaleString()}</TableCell>
                        <TableCell className="py-2">
                          <Badge className={`text-xs ${STATUS_COLORS[r.status] ?? ""}`} variant="outline">{STATUS_LABELS[r.status] ?? r.status}</Badge>
                        </TableCell>
                        <TableCell className="py-2">
                          <div className="flex gap-0.5 flex-wrap">
                            {nextStatus && (
                              <Button variant="ghost" size="icon" className="h-7 w-7 text-blue-600" title={`Mark ${nextStatus}`} onClick={() => advanceStatus.mutate({ id: r.id, status: nextStatus })} disabled={advanceStatus.isPending}>
                                <ChevronRight size={14} />
                              </Button>
                            )}
                            <Button variant="ghost" size="icon" className="h-7 w-7" title="Print Slip" onClick={() => setPrintRecord(r)}><Printer size={13} /></Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-blue-500" title="AI" onClick={() => openAI(r)}><Bot size={13} /></Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(r)}><Pencil size={13} /></Button>
                            {r.status === "draft" && <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeleteTarget(r)}><Trash2 size={13} /></Button>}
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

      {/* Create/Edit Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editing ? "Edit Payroll Record" : "Add Payroll Record"}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Staff Member</Label>
              <Select value={form.staffId || "_none_"} onValueChange={(v) => setForm((f) => ({ ...f, staffId: v === "_none_" ? "" : v }))}>
                <SelectTrigger><SelectValue placeholder="Select staff" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none_">Select...</SelectItem>
                  {staff.map((s) => <SelectItem key={s.id} value={s.id}>{s.firstName} {s.lastName}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Month</Label>
              <Input type="month" value={form.month} onChange={(e) => setForm((f) => ({ ...f, month: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[["basicSalary","Basic Salary"],["allowances","Allowances"],["deductions","Deductions"],["holdDeduction","Hold Deduction"],["loanDeduction","Loan Deduction"]].map(([key, label]) => (
                <div key={key} className="space-y-1">
                  <Label className="text-xs">{label}</Label>
                  <Input type="number" min="0" value={(form as any)[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))} />
                </div>
              ))}
              <div className="space-y-1">
                <Label className="text-xs">Net Salary</Label>
                <div className="h-9 flex items-center px-3 bg-muted rounded text-sm font-bold text-green-600">
                  PKR {Math.max(0, (Number(form.basicSalary)||0)+(Number(form.allowances)||0)-(Number(form.deductions)||0)-(Number(form.holdDeduction)||0)-(Number(form.loanDeduction)||0)).toLocaleString()}
                </div>
              </div>
            </div>
            <div className="space-y-1">
              <Label>Notes</Label>
              <Textarea rows={2} value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Optional..." />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={createRecord.isPending || updateRecord.isPending}>
              {createRecord.isPending || updateRecord.isPending ? "Saving..." : editing ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* AI Assistant Dialog */}
      <Dialog open={aiOpen} onOpenChange={setAiOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Bot size={16} className="text-blue-600" /> AI Payroll Assistant</DialogTitle></DialogHeader>
          <div className="space-y-3 text-sm">
            <div className="space-y-1">
              <Label>Select Employee</Label>
              <Select value={aiStaff || "_none_"} onValueChange={(v) => setAiStaff(v === "_none_" ? "" : v)}>
                <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none_">Select...</SelectItem>
                  {staff.map((s) => <SelectItem key={s.id} value={s.id}>{s.firstName} {s.lastName}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {aiStaff && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Present Days</Label>
                    <Input type="number" value={presentDays} onChange={(e) => setPresentDays(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Total Working Days</Label>
                    <Input type="number" value={totalDays} onChange={(e) => setTotalDays(e.target.value)} />
                  </div>
                </div>
                <div className="bg-blue-50 rounded-lg p-3 space-y-1.5 text-xs">
                  <p className="font-semibold text-blue-800 mb-1">Calculated Salary</p>
                  <div className="flex justify-between"><span className="text-muted-foreground">Basic (prorated)</span><span className="font-medium">PKR {aiCalculatedBasic.toLocaleString()}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Allowances</span><span className="font-medium text-green-600">+PKR {aiAllowances.toLocaleString()}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Deductions</span><span className="font-medium text-red-500">-PKR {aiDeductions.toLocaleString()}</span></div>
                  {aiLoan && <div className="flex justify-between"><span className="text-muted-foreground">Loan Installment</span><span className="font-medium text-purple-600">-PKR {aiLoan.monthlyInstallment.toLocaleString()}</span></div>}
                  <div className="border-t pt-1 flex justify-between font-bold text-sm"><span>Net Salary</span><span className="text-green-700">PKR {aiNet.toLocaleString()}</span></div>
                </div>
                <p className="text-xs text-muted-foreground">Attendance ratio: {presentDays}/{totalDays} = {((aiAttRatio)*100).toFixed(1)}%</p>
              </>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAiOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Print Salary Slip */}
      {printRecord && (() => {
        const slipStructure = structures.find((s: any) => s.staffId === printRecord.staffId) as any;
        const slipLoan = loans.find((l: any) => l.staffId === printRecord.staffId && l.status === "active") as any;
        const earnRows: [string, number, boolean][] = [
          ["Basic Salary", Number(printRecord.basicSalary ?? 0), false],
          ...(slipStructure ? [
            ["House Rent Allowance", Number(slipStructure.houseRent ?? 0), false] as [string, number, boolean],
            ["Medical Allowance", Number(slipStructure.medicalAllowance ?? 0), false] as [string, number, boolean],
            ["Conveyance Allowance", Number(slipStructure.conveyanceAllowance ?? 0), false] as [string, number, boolean],
            ["Special Allowance", Number(slipStructure.specialAllowance ?? 0), false] as [string, number, boolean],
            ...(slipStructure.otherAllowance > 0 ? [["Other Allowance", Number(slipStructure.otherAllowance), false] as [string, number, boolean]] : []),
          ] : [["Allowances", Number(printRecord.allowances ?? 0), false] as [string, number, boolean]]),
          ["Gross Salary", Number(printRecord.grossSalary ?? (Number(printRecord.basicSalary) + Number(printRecord.allowances))), true],
        ];
        const dedRows: [string, number, string][] = [
          ...(slipStructure ? [
            ...(slipStructure.incomeTax > 0 ? [["Income Tax", slipStructure.incomeTax, "text-red-600"] as [string, number, string]] : []),
            ...(slipStructure.providentFund > 0 ? [["Provident Fund", slipStructure.providentFund, "text-red-600"] as [string, number, string]] : []),
            ...(slipStructure.eobiContribution > 0 ? [["EOBI Contribution", slipStructure.eobiContribution, "text-red-600"] as [string, number, string]] : []),
            ...(slipStructure.otherDeduction > 0 ? [["Other Deduction", slipStructure.otherDeduction, "text-red-600"] as [string, number, string]] : []),
          ] : [["Deductions", printRecord.deductions ?? 0, "text-red-600"] as [string, number, string]]),
          ...(printRecord.holdDeduction > 0 ? [["Security Hold", printRecord.holdDeduction, "text-orange-600"] as [string, number, string]] : []),
          ...(printRecord.loanDeduction > 0 ? [[slipLoan?.loanType === "advance" ? "Salary Advance" : "Loan Installment", printRecord.loanDeduction, "text-purple-600"] as [string, number, string]] : []),
        ];
        const totalDed = dedRows.reduce((s, [, v]) => s + v, 0);
        return (
          <Dialog open={!!printRecord} onOpenChange={() => setPrintRecord(null)}>
            <DialogContent className="max-w-lg">
              <DialogHeader><DialogTitle>Salary Slip</DialogTitle></DialogHeader>
              <div id="salary-slip" className="border rounded-lg p-5 space-y-4 text-sm">
                <div className="text-center border-b pb-3">
                  <h2 className="text-lg font-bold tracking-wide">SALARY SLIP</h2>
                  <p className="text-muted-foreground text-xs">{monthLabel(printRecord.month)}</p>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs border-b pb-3">
                  <div><span className="text-muted-foreground">Employee: </span><span className="font-medium">{printRecord.staffName}</span></div>
                  <div><span className="text-muted-foreground">Month: </span><span className="font-medium">{monthLabel(printRecord.month)}</span></div>
                  <div><span className="text-muted-foreground">Present Days: </span><span className="font-medium">{printRecord.presentDays ?? "—"} / {printRecord.attendanceDays ?? "—"}</span></div>
                  <div><span className="text-muted-foreground">Status: </span><span className="font-medium capitalize">{printRecord.status}</span></div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  {/* Earnings */}
                  <div>
                    <p className="text-xs font-semibold text-green-700 mb-1.5 uppercase tracking-wide">Earnings</p>
                    <table className="w-full text-xs">
                      <tbody>
                        {earnRows.map(([label, val, bold]) => (
                          <tr key={label} className={bold ? "border-t mt-1" : ""}>
                            <td className={`py-1 pr-2 ${bold ? "font-semibold" : "text-muted-foreground"}`}>{label}</td>
                            <td className={`py-1 text-right ${bold ? "font-semibold" : ""}`}>{Number(val).toLocaleString()}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {/* Deductions */}
                  <div>
                    <p className="text-xs font-semibold text-red-700 mb-1.5 uppercase tracking-wide">Deductions</p>
                    <table className="w-full text-xs">
                      <tbody>
                        {dedRows.map(([label, val, color]) => (
                          <tr key={label}>
                            <td className="py-1 pr-2 text-muted-foreground">{label}</td>
                            <td className={`py-1 text-right ${color}`}>{Number(val).toLocaleString()}</td>
                          </tr>
                        ))}
                        <tr className="border-t">
                          <td className="py-1 font-semibold">Total Deductions</td>
                          <td className="py-1 text-right font-semibold text-red-600">{totalDed.toLocaleString()}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
                <div className="border-t pt-3 flex justify-between items-center bg-green-50 -mx-5 px-5 -mb-4 pb-4 rounded-b-lg">
                  <span className="font-bold text-green-800">NET SALARY</span>
                  <span className="font-bold text-green-800 text-base">PKR {(printRecord.netSalary ?? 0).toLocaleString()}</span>
                </div>
              </div>
              <div className="flex justify-between text-xs text-muted-foreground px-1">
                <span>Generated: {new Date().toLocaleDateString()}</span>
                {printRecord.paidAt && <span>Paid: {new Date(printRecord.paidAt).toLocaleDateString()}</span>}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setPrintRecord(null)}>Close</Button>
                <Button onClick={() => handlePrintSlip(printRecord, earnRows, dedRows, totalDed)} className="gap-1.5"><Printer size={14} /> Print Letterhead</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        );
      })()}

      {/* Delete */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Payroll Record?</AlertDialogTitle>
            <AlertDialogDescription>This will permanently remove the payroll entry.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteRecord.mutate(deleteTarget?.id)} className="bg-destructive text-destructive-foreground">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
