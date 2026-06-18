import { useState, useMemo, useEffect } from "react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetStudent,
  useListFeeInvoices,
  useListFeeHeads,
  useListFeeStructures,
  useListClasses,
  useListSchools,
  useRecordFeePayment,
  getListFeeInvoicesQueryKey,
} from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle,
} from "@/components/ui/sheet";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft, Receipt, Search, Printer, Download,
  FileText, User, Phone, Calendar,
  BookOpen, AlertCircle, Plus, Tag,
  FileCheck2, History, Banknote, CreditCard, Building2, Smartphone, CheckCircle2,
  Zap, Loader2, Users, TrendingUp, Pencil, Trash2, Columns, ChevronDown, RotateCcw,
} from "lucide-react";
import { StudentAvatar } from "./student-avatar";


/* ─── helpers ─────────────────────────────────────────────────── */

function fmt(n: number) {
  return Math.round(n).toLocaleString("en-PK");
}

function fmtDate(s?: string | null) {
  if (!s) return "—";
  const d = new Date(s);
  if (isNaN(d.getTime())) return s;
  return d.toLocaleDateString("en-PK", { day: "2-digit", month: "short", year: "numeric" });
}

function fmtMonth(s?: string | null) {
  if (!s) return "—";
  const d = new Date(s + "-01");
  if (isNaN(d.getTime())) return s;
  return d.toLocaleString("en", { month: "short", year: "numeric" });
}

const STATUS: Record<string, { label: string; cls: string }> = {
  paid:    { label: "Paid",    cls: "bg-green-600 text-white" },
  partial: { label: "Partial", cls: "bg-blue-600 text-white" },
  unpaid:  { label: "Unpaid",  cls: "bg-orange-500 text-white" },
  overdue: { label: "Overdue", cls: "bg-red-600 text-white" },
};

const PAYMENT_METHOD_ICON: Record<string, React.ReactNode> = {
  cash:        <Banknote size={13} className="text-green-600" />,
  bank:        <Building2 size={13} className="text-blue-600" />,
  jazzcash:    <Smartphone size={13} className="text-orange-500" />,
  easypaisa:   <Smartphone size={13} className="text-green-500" />,
  credit_card: <CreditCard size={13} className="text-purple-600" />,
  cheque:      <FileText size={13} className="text-gray-600" />,
  online:      <CreditCard size={13} className="text-blue-500" />,
};

const PAYMENT_METHODS = [
  { value: "cash",         label: "Cash",               icon: "💵" },
  { value: "bank",         label: "Bank Transfer",      icon: "🏦" },
  { value: "jazzcash",     label: "JazzCash",           icon: "📱" },
  { value: "easypaisa",    label: "Easypaisa",          icon: "📲" },
  { value: "credit_card",  label: "Credit/Debit Card",  icon: "💳" },
  { value: "cheque",       label: "Cheque",             icon: "📝" },
  { value: "online",       label: "Online Gateway",     icon: "🌐" },
];

const THIS_YEAR = new Date().getFullYear();
const GEN_MONTH_OPTIONS = [THIS_YEAR - 1, THIS_YEAR, THIS_YEAR + 1].flatMap((y) =>
  Array.from({ length: 12 }, (_, i) => ({
    value: `${y}-${String(i + 1).padStart(2, "0")}`,
    label: `${new Date(y, i, 1).toLocaleString("default", { month: "long" })} ${y}`,
  }))
);
const GEN_QUARTERS = [
  { value: "Q1", label: "Q1 – Jan, Feb, Mar" },
  { value: "Q2", label: "Q2 – Apr, May, Jun" },
  { value: "Q3", label: "Q3 – Jul, Aug, Sep" },
  { value: "Q4", label: "Q4 – Oct, Nov, Dec" },
];

/* ─── component ───────────────────────────────────────────────── */

export default function StudentFeeLedger({ studentId }: { studentId: string }) {
  const [, navigate] = useLocation();
  const [search, setSearch] = useState("");
  const [colsOpen, setColsOpen] = useState(false);
  const [visibleCols, setVisibleCols] = useState<Set<string>>(() => new Set([
    "sr","date","description","category","month","amount","discount","net","fine","paid","balance","status","actions",
  ]));
  const toggleCol = (key: string) => setVisibleCols(prev => {
    const next = new Set(prev); next.has(key) ? next.delete(key) : next.add(key); return next;
  });
  const col = (key: string) => visibleCols.has(key);
  const { toast } = useToast();
  const qc = useQueryClient();

  /* permanent discount dialog state */
  const [discountOpen, setDiscountOpen] = useState(false);
  const [dFeeHeadId, setDFeeHeadId] = useState("__all__");
  const [dType, setDType] = useState<"fixed" | "percent">("fixed");
  const [dAmount, setDAmount] = useState("");
  const [dReason, setDReason] = useState("");
  const [dSaving, setDSaving] = useState(false);
  const [editDiscountId, setEditDiscountId] = useState<string | null>(null);
  const [permDiscounts, setPermDiscounts] = useState<any[]>([]);

  /* record payment sheet state */
  const [payInvoice, setPayInvoice] = useState<any | null>(null);
  const [payAmt, setPayAmt] = useState("");
  const [payMethod, setPayMethod] = useState("cash");
  const [payRef, setPayRef] = useState("");
  const [paying, setPaying] = useState(false);
  const recordPayment = useRecordFeePayment();

  /* edit invoice dialog state */
  const [editInvoice, setEditInvoice] = useState<any | null>(null);
  const [editAmount, setEditAmount] = useState("");
  const [editFine, setEditFine] = useState("");
  const [editDueDate, setEditDueDate] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editSaving, setEditSaving] = useState(false);

  /* delete invoice state */
  const [deleteInvId, setDeleteInvId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  /* Generate (Fee Generation) dialog */
  const [challanOpen, setChallanOpen] = useState(false);
  const [genPeriodType, setGenPeriodType] = useState<"monthly" | "quarterly" | "yearly">("monthly");
  const [genMonth, setGenMonth] = useState(
    `${THIS_YEAR}-${String(new Date().getMonth() + 1).padStart(2, "0")}`
  );
  const [genQuarter, setGenQuarter] = useState("Q1");
  const [genYear, setGenYear] = useState(String(THIS_YEAR));
  const [genSelectedHeads, setGenSelectedHeads] = useState<string[]>([]);
  const [genGenerated, setGenGenerated] = useState<{ classId: string; month: string }[]>([]);
  const [genCustomDueDate, setGenCustomDueDate] = useState("");
  const [genAdvanceEnabled, setGenAdvanceEnabled] = useState(false);
  const [genAdvanceAmount, setGenAdvanceAmount] = useState("");
  const [genAdvanceMethod, setGenAdvanceMethod] = useState("cash");
  const [genAdvanceDesc, setGenAdvanceDesc] = useState("");
  const [genLoading, setGenLoading] = useState(false);

  /* Recent Payments sheet */
  const [paymentsOpen, setPaymentsOpen] = useState(false);
  const [receipts, setReceipts] = useState<any[]>([]);
  const [loadingReceipts, setLoadingReceipts] = useState(false);
  const [revertingId, setRevertingId] = useState<string | null>(null);

  const fetchPermDiscounts = async () => {
    try {
      const r = await fetch(`/api/student-fee-discounts?studentId=${studentId}`);
      if (r.ok) setPermDiscounts(await r.json());
    } catch { /* ignore */ }
  };

  /* load on mount */
  useEffect(() => { fetchPermDiscounts(); }, [studentId]);

  const openPaymentsSheet = async () => {
    setPaymentsOpen(true);
    setLoadingReceipts(true);
    setReceipts([]);
    try {
      const r = await fetch(`/api/fee-payments?studentId=${studentId}`);
      if (!r.ok) {
        const err = await r.json().catch(() => ({}));
        throw new Error(err.error || `HTTP ${r.status}`);
      }
      setReceipts(await r.json());
    } catch (e: any) {
      toast({ title: e?.message || "Failed to load payments", variant: "destructive" });
    } finally {
      setLoadingReceipts(false);
    }
  };

  const handleRevertPayment = async (paymentId: string) => {
    if (!window.confirm("Revert this payment? The invoice balance will be restored.")) return;
    setRevertingId(paymentId);
    try {
      const r = await fetch(`/api/fee-payments/${paymentId}`, { method: "DELETE" });
      if (!r.ok) { const e = await r.json().catch(() => ({})); throw new Error(e.error || `HTTP ${r.status}`); }
      toast({ title: "Payment reverted", description: "Invoice balance has been restored." });
      /* refresh receipts list */
      const updated = await fetch(`/api/fee-payments?studentId=${studentId}`);
      if (updated.ok) setReceipts(await updated.json());
      /* refresh invoices */
      refetchInvoices?.();
    } catch (e: any) {
      toast({ title: e?.message || "Failed to revert payment", variant: "destructive" });
    } finally {
      setRevertingId(null);
    }
  };

  const openDiscount = () => {
    setEditDiscountId(null);
    setDFeeHeadId("__all__");
    setDType("fixed");
    setDAmount("");
    setDReason("");
    setDiscountOpen(true);
  };

  const openPayment = (inv: any) => {
    const discount = inv.concessionAmount ?? 0;
    const fine = inv.fineAmount ?? 0;
    const paid = inv.amountPaid ?? 0;
    const balance = Math.max(0, inv.amount - discount + fine - paid);
    setPayInvoice(inv);
    setPayAmt(balance.toFixed(2));
    setPayMethod("cash");
    setPayRef("");
  };

  const handleCollect = async () => {
    if (!payInvoice) return;
    const amount = parseFloat(payAmt);
    if (!amount || amount <= 0) { toast({ title: "Enter a valid amount", variant: "destructive" }); return; }
    const balanceDue = Math.max(0, payInvoice.amount - (payInvoice.concessionAmount ?? 0) + (payInvoice.fineAmount ?? 0) - (payInvoice.amountPaid ?? 0));
    if (amount > balanceDue + 0.01) { toast({ title: `Amount exceeds balance due (${fmt(balanceDue)})`, variant: "destructive" }); return; }
    setPaying(true);
    try {
      await recordPayment.mutateAsync({
        invoiceId: payInvoice.id,
        data: { amount, method: payMethod, reference: payRef || null } as any,
      });
      await qc.invalidateQueries({ queryKey: getListFeeInvoicesQueryKey() });
      toast({ title: "Payment recorded" });
      setPayInvoice(null);
      setPayAmt(""); setPayRef("");
      /* auto-open recent payments so the user immediately sees the record */
      openPaymentsSheet();
    } catch (e: any) {
      toast({ title: e?.message || "Failed to record payment", variant: "destructive" });
    } finally {
      setPaying(false);
    }
  };

  const openEditInvoice = (inv: any) => {
    setEditInvoice(inv);
    setEditAmount(String(inv.amount ?? 0));
    setEditFine(String(inv.fineAmount ?? 0));
    setEditDueDate(inv.dueDate ? String(inv.dueDate).slice(0, 10) : "");
    setEditDescription(inv.description ?? "");
  };

  const saveEditInvoice = async () => {
    if (!editInvoice) return;
    setEditSaving(true);
    try {
      const r = await fetch(`/api/fee-invoices/${editInvoice.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: parseFloat(editAmount) || 0,
          fineAmount: parseFloat(editFine) || 0,
          dueDate: editDueDate || null,
          description: editDescription || undefined,
        }),
      });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "Failed");
      await qc.invalidateQueries({ queryKey: getListFeeInvoicesQueryKey() });
      toast({ title: "Challan updated" });
      setEditInvoice(null);
    } catch (e: any) {
      toast({ title: e?.message || "Failed to update challan", variant: "destructive" });
    } finally {
      setEditSaving(false);
    }
  };

  const deleteInvoice = async () => {
    if (!deleteInvId) return;
    setDeleting(true);
    try {
      const r = await fetch(`/api/fee-invoices/${deleteInvId}`, { method: "DELETE" });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "Failed");
      await qc.invalidateQueries({ queryKey: getListFeeInvoicesQueryKey() });
      toast({ title: "Challan deleted" });
      setDeleteInvId(null);
    } catch (e: any) {
      toast({ title: e?.message || "Failed to delete challan", variant: "destructive" });
    } finally {
      setDeleting(false);
    }
  };

  const openEditDiscount = (d: any) => {
    setEditDiscountId(d.id);
    setDFeeHeadId(d.feeHeadId ?? "__all__");
    setDType(d.type === "percent" ? "percent" : "fixed");
    setDAmount(String(d.amount ?? ""));
    setDReason(d.reason ?? "");
    setDiscountOpen(true);
  };

  const saveDiscount = async () => {
    const amt = parseFloat(dAmount);
    if (!amt || isNaN(amt)) { toast({ title: "Enter a valid amount", variant: "destructive" }); return; }
    setDSaving(true);
    try {
      const isEdit = !!editDiscountId;
      const r = await fetch(
        isEdit ? `/api/student-fee-discounts/${editDiscountId}` : "/api/student-fee-discounts",
        {
          method: isEdit ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            studentId,
            feeHeadId: dFeeHeadId === "__all__" ? null : dFeeHeadId,
            type: dType,
            amount: amt,
            reason: dReason || null,
          }),
        },
      );
      if (!r.ok) {
        const err = await r.json().catch(() => ({}));
        throw new Error((err as any).error || "Failed");
      }
      await qc.invalidateQueries({ queryKey: getListFeeInvoicesQueryKey() });
      await fetchPermDiscounts();
      toast({ title: isEdit ? "Discount updated" : "Discount saved — applies to all future invoices" });
      setEditDiscountId(null);
      setDFeeHeadId("__all__");
      setDType("fixed");
      setDAmount("");
      setDReason("");
      if (isEdit) setDiscountOpen(false);
    } catch (e: any) {
      toast({ title: e?.message || "Failed to save discount", variant: "destructive" });
    } finally {
      setDSaving(false);
    }
  };

  const deletePermDiscount = async (id: string) => {
    try {
      await fetch(`/api/student-fee-discounts/${id}`, { method: "DELETE" });
      await fetchPermDiscounts();
      await qc.invalidateQueries({ queryKey: getListFeeInvoicesQueryKey() });
      toast({ title: "Discount removed" });
    } catch {
      toast({ title: "Failed to remove discount", variant: "destructive" });
    }
  };

  const { data: student, isLoading: loadingStudent } = useGetStudent(studentId);
  const { data: schools = [] } = useListSchools({});
  const school = (schools as any[])[0] ?? null;
  const { data: allInvoices = [], isLoading: loadingInv, refetch: refetchInvoices } = useListFeeInvoices({});
  const { data: feeHeads = [] } = useListFeeHeads({});
  const { data: allStructures = [] } = useListFeeStructures({});
  const { data: classes = [] } = useListClasses();
  /* Fee structures for this student's class — used in discount dialog */
  const classStructures = useMemo(() => {
    const classId = (student as any)?.classId;
    if (!classId) return allStructures;
    const byClass = allStructures.filter((s: any) => s.classId === classId);
    /* deduplicate by feeHeadId, keeping the one with the highest amount */
    const map: Record<string, any> = {};
    for (const s of byClass) {
      const key = s.feeHeadId ?? s.id;
      if (!map[key] || s.amount > map[key].amount) map[key] = s;
    }
    return Object.values(map);
  }, [allStructures, student]);

  const invoices = useMemo(
    () =>
      [...allInvoices.filter((i) => i.studentId === studentId)].sort((a, b) => {
        const da = a.month ?? a.dueDate ?? a.createdAt ?? "";
        const db = b.month ?? b.dueDate ?? b.createdAt ?? "";
        return db.localeCompare(da);
      }),
    [allInvoices, studentId],
  );

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return invoices;
    return invoices.filter((i) =>
      (i.description ?? "").toLowerCase().includes(q) ||
      (i.feeHeadName ?? "").toLowerCase().includes(q) ||
      (i.month ?? "").includes(q) ||
      (i.status ?? "").includes(q),
    );
  }, [invoices, search]);

  /* KPIs */
  const totalBilled    = invoices.reduce((s, i) => s + i.amount, 0);
  const totalReceived  = invoices.reduce((s, i) => s + (i.amountPaid ?? 0), 0);
  const totalDiscount  = invoices.reduce((s, i) => s + (i.concessionAmount ?? 0), 0);
  const totalFine      = invoices.reduce((s, i) => s + (i.fineAmount ?? 0), 0);
  const totalBalance   = Math.max(0, totalBilled - totalReceived - totalDiscount);

  /* Discounts breakdown by fee head */
  const discountBreakdown = useMemo(() => {
    const map: Record<string, { name: string; feeHeadId: string | null; billed: number; discount: number; net: number }> = {};
    for (const inv of invoices) {
      const key = inv.feeHeadId ?? inv.description ?? "Other";
      const name = inv.feeHeadName ?? inv.description ?? "Fee";
      if (!map[key]) map[key] = { name, feeHeadId: inv.feeHeadId ?? null, billed: 0, discount: 0, net: 0 };
      map[key].billed   += inv.amount;
      map[key].discount += inv.concessionAmount ?? 0;
      map[key].net      += inv.amount - (inv.concessionAmount ?? 0);
    }
    return Object.values(map);
  }, [invoices]);

  /* Projected breakdown from class fee structures + active discount rules
     (shown when no invoices exist yet, so the discount preview isn't empty) */
  const projectedBreakdown = useMemo(() => {
    if (!(student as any)?.classId) return [];
    if (!permDiscounts.length || !classStructures.length) return [];
    return classStructures.map((s: any) => {
      const billed = s.amount ?? 0;
      let discount = 0;
      for (const d of permDiscounts) {
        const applies = !d.feeHeadId || d.feeHeadId === s.feeHeadId;
        if (!applies) continue;
        discount += d.type === "percent" ? billed * ((d.amount ?? 0) / 100) : (d.amount ?? 0);
      }
      discount = Math.min(discount, billed);
      const name = s.feeHeadName
        ?? feeHeads.find((h: any) => h.id === s.feeHeadId)?.name
        ?? s.name ?? "Fee";
      return { name, feeHeadId: s.feeHeadId ?? null, billed, discount, net: billed - discount };
    });
  }, [classStructures, permDiscounts, feeHeads]);

  /* Find the discount rule that applies to a given fee head (specific match first, then all-heads) */
  const findRuleForHead = (feeHeadId: string | null) =>
    permDiscounts.find((d) => d.feeHeadId && d.feeHeadId === feeHeadId)
    ?? permDiscounts.find((d) => !d.feeHeadId);

  /* Build breakdown rows directly from discount rules so rows always appear
     even when invoice.concessionAmount hasn't been applied per-invoice.
     - Specific-head rule  → show only that head
     - All-heads rule      → show every fee head that has invoices (or projected if none) */
  const breakdownRows = useMemo(() => {
    if (!permDiscounts.length) return [];

    /* Index invoice totals by feeHeadId (or description fallback) */
    const invMap: Record<string, { name: string; billed: number; actualDiscount: number }> = {};
    for (const inv of invoices) {
      const key = inv.feeHeadId ?? `__d:${inv.description ?? "other"}`;
      if (!invMap[key]) invMap[key] = { name: inv.feeHeadName ?? inv.description ?? "Fee", billed: 0, actualDiscount: 0 };
      invMap[key].billed += inv.amount;
      invMap[key].actualDiscount += inv.concessionAmount ?? 0;
    }

    const rows: Array<{ name: string; feeHeadId: string | null; billed: number; discount: number; net: number }> = [];
    const seen = new Set<string>();

    for (const d of permDiscounts) {
      if (d.feeHeadId) {
        /* ── specific fee-head rule ── */
        if (seen.has(d.feeHeadId)) continue;
        seen.add(d.feeHeadId);
        const inv = invMap[d.feeHeadId];
        /* fall back to class fee structure if no invoice exists yet */
        const structEntry = (classStructures as any[]).find((s) => s.feeHeadId === d.feeHeadId);
        const headName = inv?.name ?? (feeHeads as any[]).find((h) => h.id === d.feeHeadId)?.name ?? structEntry?.feeHeadName ?? "Fee";
        const billed   = inv?.billed ?? structEntry?.amount ?? 0;
        const discount = (inv?.actualDiscount ?? 0) > 0
          ? inv!.actualDiscount
          : d.type === "percent"
            ? billed * ((d.amount ?? 0) / 100)
            : Math.min(d.amount ?? 0, billed || (d.amount ?? 0));
        rows.push({ name: headName, feeHeadId: d.feeHeadId, billed, discount, net: billed - discount });
      } else {
        /* ── all-heads rule ── */
        const invKeys = Object.keys(invMap);
        if (invKeys.length > 0) {
          for (const key of invKeys) {
            if (seen.has(key)) continue;
            seen.add(key);
            const inv = invMap[key];
            const feeHeadId = key.startsWith("__d:") ? null : key;
            const discount = inv.actualDiscount > 0
              ? inv.actualDiscount
              : d.type === "percent"
                ? inv.billed * ((d.amount ?? 0) / 100)
                : Math.min(d.amount ?? 0, inv.billed);
            rows.push({ name: inv.name, feeHeadId, billed: inv.billed, discount, net: inv.billed - discount });
          }
        } else {
          /* no invoices yet — use projected class structures */
          for (const p of projectedBreakdown) {
            const mapKey = p.feeHeadId ?? `__p:${p.name}`;
            if (seen.has(mapKey)) continue;
            seen.add(mapKey);
            rows.push(p);
          }
        }
      }
    }
    return rows;
  }, [permDiscounts, invoices, feeHeads, projectedBreakdown, classStructures]);

  const breakdownBilled   = breakdownRows.reduce((s, r) => s + r.billed, 0);
  const breakdownDiscount = breakdownRows.reduce((s, r) => s + r.discount, 0);

  const handlePrint = () => window.print();

  const handleThermalPrint = async () => {
    /* fetch all payments for this student */
    let allPayments: any[] = [];
    try {
      const r = await fetch(`/api/fee-payments?studentId=${studentId}`);
      if (r.ok) allPayments = await r.json();
    } catch { /* ignore */ }

    /* filter to TODAY only */
    const todayStr = new Date().toISOString().slice(0, 10);
    const payments = allPayments.filter((p: any) => {
      const d = (p.createdAt ?? "").slice(0, 10);
      return d === todayStr;
    });

    const schoolName  = (school as any)?.name  ?? "School";
    const schoolPhone = (school as any)?.phone  ?? "";
    const studentName = student ? `${student.firstName} ${student.lastName}` : "Student";
    const admNo       = student?.admissionNo ?? "—";
    const className   = (student as any)?.className ?? "—";
    const printDate   = new Date().toLocaleDateString("en-PK", { day: "2-digit", month: "short", year: "numeric" });

    const fmtAmt = (n: number) => `Rs. ${Math.round(n).toLocaleString("en-PK")}`;

    /* today's paid amount (from filtered payments) */
    const todayPaid = payments.reduce((s: number, p: any) => s + Number(p.amount ?? 0), 0);

    /* receipt # and received-by from first payment (shown at top) */
    const topReceiptNo  = payments[0]?.id ? payments[0].id.slice(0, 8).toUpperCase() : "—";
    const topReceivedBy = payments[0]?.receivedBy ?? "";

    const rowsHtml = payments.map((p: any) => {
      const desc   = p.description ?? p.feeHeadName ?? "Fee Payment";
      const method = (p.method ?? "cash").replace(/_/g, " ");
      return `
        <tr>
          <td style="padding:2px 0;font-size:11px">${desc}<br><span style="font-size:9px;color:#666">Via: ${method}</span></td>
          <td style="padding:2px 0;font-size:11px;text-align:right;font-weight:bold;white-space:nowrap">${fmtAmt(Number(p.amount ?? 0))}</td>
        </tr>`;
    }).join("");

    const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>Thermal Receipt</title>
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  body { font-family: 'Courier New', monospace; width:80mm; margin:0 auto; padding:8px 6px 20px; font-size:11px; color:#000; }
  h1 { font-size:14px; text-align:center; font-weight:bold; margin-bottom:1px; }
  .sub { font-size:10px; text-align:center; color:#555; }
  .phone { font-size:10px; text-align:center; color:#333; margin-bottom:3px; }
  .receipt-meta { font-size:11px; text-align:center; font-weight:bold; margin:3px 0 1px; }
  .receipt-user { font-size:10px; text-align:center; color:#333; margin-bottom:3px; }
  .divider { border:none; border-top:1px dashed #aaa; margin:5px 0; }
  table { width:100%; border-collapse:collapse; }
  td { vertical-align:top; }
  .label { font-size:10px; color:#555; }
  .col-head td { font-size:10px; font-weight:bold; border-bottom:1px solid #000; padding:2px 0; }
  .totals-row td { font-size:11px; font-weight:bold; padding:2px 0; }
  .balance-row td { font-size:13px; font-weight:bold; padding:3px 0; border-top:1px solid #000; border-bottom:2px solid #000; }
  .footer { font-size:10px; text-align:center; margin-top:10px; color:#555; }
  @media print { @page { margin:0; size:80mm auto; } body { width:80mm; } }
</style>
</head>
<body>
  <h1>${schoolName}</h1>
  <p class="sub">Fee Payment Receipt</p>
  ${schoolPhone ? `<p class="phone">Tel: ${schoolPhone}</p>` : ""}
  <p class="receipt-meta">Receipt #${topReceiptNo}</p>
  ${topReceivedBy ? `<p class="receipt-user">Received by: ${topReceivedBy}</p>` : ""}
  <hr class="divider">
  <table>
    <tr><td class="label">Student</td><td style="text-align:right;font-size:11px">${studentName}</td></tr>
    <tr><td class="label">GR No.</td><td style="text-align:right;font-size:11px">${admNo}</td></tr>
    <tr><td class="label">Class</td><td style="text-align:right;font-size:11px">${className}</td></tr>
    <tr><td class="label">Date</td><td style="text-align:right;font-size:11px">${printDate}</td></tr>
  </table>
  <hr class="divider">
  <table>
    <tr class="col-head">
      <td>Particulars</td>
      <td style="text-align:right">Amount</td>
    </tr>
    ${rowsHtml || `<tr><td colspan="2" style="text-align:center;padding:10px 0;font-size:11px">No payments collected today</td></tr>`}
  </table>
  <hr class="divider">
  <table>
    <tr class="totals-row">
      <td>Today Collected</td>
      <td style="text-align:right">${fmtAmt(todayPaid)}</td>
    </tr>
    <tr class="balance-row">
      <td>Balance Due</td>
      <td style="text-align:right">${fmtAmt(totalBalance)}</td>
    </tr>
  </table>
  <p class="footer">Thank you<br>This is a computer-generated receipt</p>
</body>
</html>`;

    const w = window.open("", "_blank", "width=350,height=700");
    if (!w) return;
    w.document.write(html);
    w.document.close();
    setTimeout(() => { w.focus(); w.print(); }, 400);
  };

  const handleExport = () => {
    const rows = [
      ["Inv Date", "Fee Category", "Month", "Amount", "Discount", "Fine", "Paid", "Balance", "Status"],
      ...filtered.map((i) => [
        fmtDate(i.createdAt),
        i.feeHeadName ?? i.description ?? "",
        fmtMonth(i.month),
        i.amount,
        i.concessionAmount ?? 0,
        i.fineAmount ?? 0,
        i.amountPaid ?? 0,
        Math.max(0, i.amount - (i.amountPaid ?? 0) - (i.concessionAmount ?? 0)),
        i.status,
      ]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `fee-ledger-${student?.admissionNo ?? studentId}.csv`;
    a.click();
  };

  if (loadingStudent || loadingInv) {
    return (
      <div className="p-6 space-y-4 max-w-6xl mx-auto">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-40 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  const name = student ? `${student.firstName} ${student.lastName}` : "—";

  const printDate = new Date().toLocaleDateString("en-PK", { day: "2-digit", month: "short", year: "numeric" });

  return (
    <div className="min-h-screen bg-gray-50 print:bg-white">

      {/* ── Print CSS ── */}
      <style>{`
        @media print {
          @page { size: A4 portrait; margin: 12mm 10mm 12mm 10mm; }
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; font-size: 10px; }
          [data-sidebar="sidebar"] { display: none !important; }
          .print-report-header { display: flex !important; }
          .shadow-sm, .shadow { box-shadow: none !important; }
          .rounded-xl { border-radius: 4px !important; }
          /* Remove all borders */
          * { border-color: transparent !important; outline: none !important; }
          table, thead, tbody, tfoot, tr, th, td { border: none !important; }
          .print-report-header { border-bottom: 1.5px solid #111 !important; }
          thead tr { background: #1d4ed8 !important; }
          /* Compact KPI strip */
          .print-kpi-strip { gap: 4px !important; }
          .print-kpi-strip > div { padding: 4px 8px !important; border-radius: 4px !important; }
          .print-kpi-strip .kpi-label { font-size: 7px !important; }
          .print-kpi-strip .kpi-val { font-size: 11px !important; margin-top: 0 !important; }
          /* Compact table */
          table { font-size: 9px !important; }
          thead th, tbody td, tfoot td { padding: 3px 5px !important; }
          /* Reduce page container spacing */
          .print-content { padding: 8px 0 !important; gap: 8px !important; }
        }
      `}</style>

      {/* ── Print-only Report Header ── */}
      <div className="print-report-header hidden flex-col items-center border-b-2 border-gray-800 pb-3 mb-4">
        <div className="flex items-center gap-4 w-full">
          {school?.logoUrl && (
            <img src={school.logoUrl} alt="School Logo" className="h-16 w-16 object-contain shrink-0" />
          )}
          <div className="flex-1 text-center">
            <h1 className="text-xl font-black text-gray-900 tracking-wide uppercase">
              {school?.name ?? "School"}
            </h1>
            {(school?.address || school?.phone) && (
              <p className="text-xs text-gray-600 mt-0.5">
                {[school.address, school.phone].filter(Boolean).join("  •  ")}
              </p>
            )}
            <h2 className="text-sm font-bold text-gray-700 mt-1 uppercase tracking-widest border-t border-gray-300 pt-1">
              Student Fee Ledger Report
            </h2>
          </div>
          <div className="text-right text-xs text-gray-500 shrink-0">
            <div>Date: {printDate}</div>
            {student?.admissionNo && <div>GR#: {student.admissionNo}</div>}
          </div>
        </div>
        {/* Student summary row */}
        <div className="w-full mt-2 grid grid-cols-4 gap-x-6 text-xs border border-gray-200 rounded px-3 py-2 bg-gray-50">
          <div><span className="text-gray-500">Name: </span><span className="font-semibold">{name}</span></div>
          <div><span className="text-gray-500">Class: </span><span className="font-semibold">{student?.className ?? "—"}</span></div>
          <div><span className="text-gray-500">Guardian: </span><span className="font-semibold">{student?.guardianName ?? "—"}</span></div>
          <div><span className="text-gray-500">Phone: </span><span className="font-semibold">{student?.guardianPhone ?? "—"}</span></div>
        </div>
      </div>

      {/* ── Page Header ── */}
      <div className="bg-gradient-to-r from-orange-500 to-amber-500 px-6 py-3 flex items-center gap-4 print:hidden">
        <button
          onClick={() => navigate("/students/active")}
          className="flex items-center gap-1.5 text-white/90 hover:text-white text-sm font-medium transition-colors"
        >
          <ArrowLeft size={16} /> Back
        </button>
        <div className="flex-1 text-center">
          <h1 className="text-white font-bold text-lg tracking-wide flex items-center justify-center gap-2">
            <Receipt size={18} /> Student Fee Ledger
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setChallanOpen(true)}
            className="flex items-center gap-1.5 bg-white text-orange-600 hover:bg-orange-50 text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors shadow-sm"
          >
            <FileCheck2 size={14} /> Generate Challan
          </button>
          <button
            onClick={openPaymentsSheet}
            className="flex items-center gap-1.5 bg-white/20 hover:bg-white/30 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors"
          >
            <History size={14} /> Recent Payments
          </button>
          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 bg-white text-orange-600 hover:bg-orange-50 text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors shadow-sm"
          >
            <Printer size={14} /> Print Report
          </button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-5 space-y-4 print-content">

        {/* ── Student Info + Discounts ── */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden print:hidden">
          <div className="flex flex-col lg:flex-row">
            {/* Left panel: photo + name banner */}
            <div className="relative bg-gradient-to-br from-blue-600 via-blue-700 to-blue-900 flex flex-col items-center justify-center px-6 py-7 gap-4 lg:w-52 shrink-0 overflow-hidden">
              {/* Decorative circles */}
              <div className="absolute -top-8 -left-8 w-32 h-32 rounded-full bg-white/5" />
              <div className="absolute -bottom-10 -right-10 w-40 h-40 rounded-full bg-white/5" />
              <div className="absolute top-1/2 -right-6 w-20 h-20 rounded-full bg-white/5" />
              {/* Status badge */}
              <div className="absolute top-3 right-3 flex items-center gap-1 bg-emerald-400/20 border border-emerald-400/40 rounded-full px-2 py-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-[9px] font-bold text-emerald-300 uppercase tracking-wider">Active</span>
              </div>
              {/* Photo */}
              <div className="relative z-10">
                {(student as any)?.photoUrl ? (
                  <img
                    src={(student as any).photoUrl}
                    alt={name}
                    className="w-24 h-24 rounded-2xl object-cover ring-4 ring-white/40 shadow-xl"
                    onError={(e) => {
                      const el = e.currentTarget;
                      el.style.display = "none";
                      const fallback = el.nextElementSibling as HTMLElement | null;
                      if (fallback) fallback.style.display = "flex";
                    }}
                  />
                ) : null}
                <div
                  className="w-24 h-24 rounded-2xl bg-white/20 flex items-center justify-center text-white font-black text-4xl shadow-xl ring-4 ring-white/40"
                  style={{ display: (student as any)?.photoUrl ? "none" : "flex" }}
                >
                  {student ? student.firstName[0] : "?"}
                </div>
              </div>
              {/* Name */}
              <div className="text-center z-10">
                <p className="text-white font-bold text-sm leading-tight">{name}</p>
                <p className="text-blue-200 text-[11px] font-mono mt-0.5 tracking-wide">{student?.admissionNo ?? "—"}</p>
                {student?.className && (
                  <span className="mt-1.5 inline-block bg-white/15 border border-white/20 text-white/90 text-[10px] font-semibold px-2.5 py-0.5 rounded-full">
                    {student.className}
                  </span>
                )}
              </div>
              {/* Mini stats */}
              <div className="z-10 w-full grid grid-cols-2 gap-2 mt-1">
                <div className="bg-white/10 border border-white/15 rounded-xl p-2 text-center">
                  <p className="text-white font-bold text-base leading-none">{invoices.length}</p>
                  <p className="text-blue-200 text-[9px] font-semibold mt-0.5 uppercase tracking-wide">Invoices</p>
                </div>
                <div className="bg-white/10 border border-white/15 rounded-xl p-2 text-center">
                  <p className="text-white font-bold text-base leading-none">
                    {invoices.filter(i => i.status === "paid").length}
                  </p>
                  <p className="text-blue-200 text-[9px] font-semibold mt-0.5 uppercase tracking-wide">Paid</p>
                </div>
              </div>
            </div>

            {/* Right panel: info grid */}
            <div className="flex-1 flex flex-col">
            <div className="p-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: "GR Number",      value: student?.admissionNo,                                         icon: <User size={13} />,     color: "blue"   },
                { label: "Admission Date", value: fmtDate(student?.enrolledAt),                                 icon: <Calendar size={13} />, color: "purple" },
                { label: "Class",          value: student?.className,                                           icon: <BookOpen size={13} />, color: "teal"   },
                { label: "Parent Phone",   value: student?.guardianPhone,                                       icon: <Phone size={13} />,    color: "green"  },
                { label: "Father Name",    value: (student as any)?.fatherName ?? student?.guardianName,        icon: <User size={13} />,     color: "slate"  },
                { label: "Mother Name",    value: (student as any)?.motherName,                                 icon: <User size={13} />,     color: "pink"   },
                { label: "Guardian",       value: student?.guardianName,                                        icon: <User size={13} />,     color: "orange" },
                { label: "Gender",         value: student?.gender,                                              icon: <User size={13} />,     color: "slate"  },
              ].map(({ label, value, icon, color }) => {
                const palette: Record<string, string> = {
                  blue:   "bg-blue-50 text-blue-600 border-blue-100",
                  purple: "bg-purple-50 text-purple-600 border-purple-100",
                  teal:   "bg-teal-50 text-teal-600 border-teal-100",
                  green:  "bg-emerald-50 text-emerald-600 border-emerald-100",
                  slate:  "bg-slate-50 text-slate-500 border-slate-100",
                  pink:   "bg-pink-50 text-pink-600 border-pink-100",
                  orange: "bg-orange-50 text-orange-600 border-orange-100",
                };
                return (
                  <div key={label} className={`rounded-xl border p-3 flex flex-col gap-1 ${palette[color]}`}>
                    <div className="flex items-center gap-1.5 opacity-70">
                      {icon}
                      <span className="text-[9px] font-bold uppercase tracking-widest">{label}</span>
                    </div>
                    <p className="text-sm font-bold text-gray-800 leading-tight truncate">{value ?? "—"}</p>
                  </div>
                );
              })}
            </div>

            {/* Discounts summary */}
            <div className="px-5 pb-5">
              {/* Title + Add button */}
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-1.5">
                  <Tag size={14} className="text-orange-500" />
                  <span className="text-sm font-bold text-gray-700">Discounts</span>
                </div>
                <button
                  onClick={openDiscount}
                  className="flex items-center gap-1 bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors"
                >
                  <Plus size={12} /> Add
                </button>
              </div>
              <div className="bg-gray-50 rounded-xl border border-gray-200 overflow-hidden">
                <div className="grid grid-cols-4 bg-gray-100 text-[10px] font-bold text-gray-500 uppercase tracking-wide px-3 py-2">
                  <div className="col-span-1">Fee Head</div>
                  <div className="text-right">Billed</div>
                  <div className="text-right">Discount</div>
                  <div className="text-right">Net</div>
                </div>
                {breakdownRows.length === 0 ? (
                  <p className="text-xs text-gray-400 text-center py-4">No discounts applied</p>
                ) : (
                  breakdownRows.map((row, i) => {
                    const rule = findRuleForHead(row.feeHeadId);
                    return (
                      <div
                        key={i}
                        className={`grid grid-cols-4 px-3 py-1.5 text-xs ${i % 2 === 0 ? "bg-white" : "bg-gray-50"}`}
                      >
                        <div className="col-span-1 flex items-center gap-1 text-gray-700 font-medium truncate">
                          <span className="truncate">{row.name}</span>
                          {rule && (
                            <button
                              onClick={() => openEditDiscount(rule)}
                              className="shrink-0 text-gray-400 hover:text-orange-600 transition-colors"
                              title="Edit discount"
                            >
                              <Pencil size={11} />
                            </button>
                          )}
                        </div>
                        <div className="text-right text-gray-700 tabular-nums">{fmt(row.billed)}</div>
                        <div className="text-right text-orange-600 tabular-nums">{fmt(row.discount)}</div>
                        <div className="text-right font-semibold text-gray-800 tabular-nums">{fmt(row.net)}</div>
                      </div>
                    );
                  })
                )}
                {/* Totals */}
                <div className="grid grid-cols-4 px-3 py-2 bg-blue-700 text-white text-xs font-bold">
                  <div>TOTALS</div>
                  <div className="text-right tabular-nums">{fmt(breakdownBilled)}</div>
                  <div className="text-right tabular-nums">{fmt(breakdownDiscount)}</div>
                  <div className="text-right tabular-nums">{fmt(breakdownBilled - breakdownDiscount)}</div>
                </div>
                {invoices.length === 0 && breakdownRows.length > 0 && (
                  <div className="px-3 py-1.5 bg-amber-50 border-t border-amber-200 text-[10px] text-amber-700 text-center">
                    Projected from fee structure — no invoices generated yet
                  </div>
                )}
              </div>

              {/* Active permanent discount rules */}
              {permDiscounts.length > 0 && (
                <div className="mt-2 bg-orange-50 border border-orange-200 rounded-xl overflow-hidden">
                  <div className="px-3 py-1.5 bg-orange-100 text-[10px] font-bold text-orange-700 uppercase tracking-wide flex items-center gap-1">
                    <Tag size={9} /> Active Discount Rules
                  </div>
                  {permDiscounts.map((d) => {
                    const headName = d.feeHeadId
                      ? (feeHeads.find((h: any) => h.id === d.feeHeadId)?.name ?? "Fee Head")
                      : "All Fee Heads";
                    return (
                      <div key={d.id} className="flex items-center justify-between px-3 py-1.5 border-t border-orange-100 text-xs">
                        <span className="text-gray-700">
                          <span className="font-semibold text-orange-600">
                            {d.type === "percent" ? `${d.amount}%` : `Rs. ${fmt(d.amount)}`}
                          </span>
                          {" off "}{headName}
                        </span>
                        {d.reason && <span className="text-gray-400 text-right">{d.reason}</span>}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            </div>{/* closes flex-1 flex-col */}
          </div>{/* closes flex-row */}
        </div>{/* closes outer card */}

        {/* ── KPI Strip ── */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 print-kpi-strip">
          {[
            { label: "Total Billed",    val: fmt(totalBilled),   color: "text-slate-700",   bg: "bg-white",       border: "border-slate-200" },
            { label: "Total Received",  val: fmt(totalReceived), color: "text-emerald-700", bg: "bg-emerald-50",  border: "border-emerald-200" },
            { label: "Total Discount",  val: fmt(totalDiscount), color: "text-orange-600",  bg: "bg-orange-50",   border: "border-orange-200" },
            { label: "Total Fine",      val: fmt(totalFine),     color: "text-rose-600",    bg: "bg-rose-50",     border: "border-rose-200" },
            { label: "Balance Due",     val: fmt(totalBalance),  color: totalBalance > 0 ? "text-red-700" : "text-emerald-700", bg: totalBalance > 0 ? "bg-red-50" : "bg-emerald-50", border: totalBalance > 0 ? "border-red-200" : "border-emerald-200" },
          ].map((k) => (
            <div key={k.label} className={`${k.bg} border ${k.border} rounded-xl px-4 py-3`}>
              <p className="kpi-label text-[10px] text-gray-500 font-semibold uppercase tracking-wide">{k.label}</p>
              <p className={`kpi-val text-lg font-black mt-0.5 tabular-nums ${k.color}`}>Rs. {k.val}</p>
            </div>
          ))}
        </div>

        {/* ── Invoice Table ── */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm">
          {/* Print-only section heading */}
          <div className="hidden print:flex items-center gap-2 px-3 py-2 border-b border-gray-200">
            <span className="font-bold text-sm text-gray-800 uppercase tracking-wide">Fee Invoices</span>
            <span className="text-xs text-gray-500">({invoices.length} records)</span>
          </div>
          {/* Toolbar */}
          <div className="px-4 py-3 flex items-center justify-between gap-3 border-b border-gray-100 flex-wrap print:hidden">
            <div className="flex items-center gap-1.5">
              <Receipt size={15} className="text-gray-400" />
              <span className="text-sm font-semibold text-gray-700">
                Invoices
                <span className="ml-2 text-xs font-normal text-gray-400">{invoices.length} total</span>
              </span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {/* Column visibility toggle */}
              <div className="relative">
                <button
                  onClick={() => setColsOpen(o => !o)}
                  className="flex items-center gap-1.5 border border-gray-200 text-gray-600 hover:bg-gray-50 text-xs font-medium px-3 py-1.5 rounded-lg transition-colors"
                >
                  <Columns size={13} /> Columns <ChevronDown size={11} className={`transition-transform ${colsOpen ? "rotate-180" : ""}`} />
                </button>
                {colsOpen && (
                  <div className="absolute right-0 top-full mt-1 bg-white border border-gray-200 rounded-xl shadow-xl z-50 w-48 p-1.5 max-h-80 overflow-y-auto">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-2 py-1 sticky top-0 bg-white">Show / Hide Columns</p>
                    {[
                      { key: "sr",          label: "Sr. No."       },
                      { key: "date",        label: "Inv Date"      },
                      { key: "description", label: "Description"   },
                      { key: "category",    label: "Fee Category"  },
                      { key: "month",       label: "Fee Month"     },
                      { key: "amount",      label: "Amount"        },
                      { key: "discount",    label: "Discount"      },
                      { key: "net",         label: "Net"           },
                      { key: "fine",        label: "Fine"          },
                      { key: "paid",        label: "Paid"          },
                      { key: "balance",     label: "Balance"       },
                      { key: "status",      label: "Status"        },
                      { key: "actions",     label: "Actions"       },
                    ].map(({ key, label }) => (
                      <label
                        key={key}
                        className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-gray-50 cursor-pointer text-xs text-gray-700"
                      >
                        <Checkbox
                          checked={col(key)}
                          onCheckedChange={() => toggleCol(key)}
                          className="h-3.5 w-3.5"
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                )}
              </div>
              <button
                onClick={handleExport}
                className="flex items-center gap-1.5 border border-gray-200 text-gray-600 hover:bg-gray-50 text-xs font-medium px-3 py-1.5 rounded-lg transition-colors"
              >
                <Download size={13} /> Excel
              </button>
              <button
                onClick={handleThermalPrint}
                className="flex items-center gap-1.5 border border-gray-200 text-gray-600 hover:bg-gray-50 text-xs font-medium px-3 py-1.5 rounded-lg transition-colors"
                title="Thermal print — groups payments by date"
              >
                <Receipt size={13} /> Thermal
              </button>
              <button
                onClick={handlePrint}
                className="flex items-center gap-1.5 border border-gray-200 text-gray-600 hover:bg-gray-50 text-xs font-medium px-3 py-1.5 rounded-lg transition-colors"
              >
                <Printer size={13} /> Print
              </button>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto overflow-y-hidden rounded-b-xl">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-gradient-to-r from-blue-700 to-blue-600 text-white">
                  {col("sr")          && <th className="px-3 py-3 text-left font-semibold w-8">Sr.</th>}
                  {col("date")        && <th className="px-3 py-3 text-left font-semibold">Inv Date</th>}
                  {col("description") && <th className="px-3 py-3 text-left font-semibold">Description</th>}
                  {col("category")    && <th className="px-3 py-3 text-left font-semibold">Fee Category</th>}
                  {col("month")       && <th className="px-3 py-3 text-left font-semibold">Fee Month</th>}
                  {col("amount")      && <th className="px-3 py-3 text-right font-semibold">Amount</th>}
                  {col("discount")    && <th className="px-3 py-3 text-right font-semibold">Discount</th>}
                  {col("net")         && <th className="px-3 py-3 text-right font-semibold">Net</th>}
                  {col("fine")        && <th className="px-3 py-3 text-right font-semibold">Fine</th>}
                  {col("paid")        && <th className="px-3 py-3 text-right font-semibold">Paid</th>}
                  {col("balance")     && <th className="px-3 py-3 text-right font-semibold">Balance</th>}
                  {col("status")      && <th className="px-3 py-3 text-center font-semibold">Status</th>}
                  {col("actions")     && <th className="px-3 py-3 text-center font-semibold print:hidden">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={13} className="text-center py-16 text-gray-400">
                      <AlertCircle className="w-8 h-8 mx-auto mb-2 opacity-30" />
                      {search ? `No results for "${search}"` : "No fee records found"}
                    </td>
                  </tr>
                ) : (
                  filtered.map((inv, i) => {
                    const discount  = inv.concessionAmount ?? 0;
                    const fine      = inv.fineAmount ?? 0;
                    const paid      = inv.amountPaid ?? 0;
                    const net       = inv.amount - discount;
                    const balance   = Math.max(0, net + fine - paid);
                    const cfg       = STATUS[inv.status] ?? STATUS.unpaid;
                    return (
                      <tr
                        key={inv.id}
                        className={`hover:bg-blue-50/40 transition-colors ${i % 2 === 0 ? "bg-white" : "bg-gray-50/50"}`}
                      >
                        {col("sr")          && <td className="px-3 py-2.5 text-gray-400 font-medium">{i + 1}</td>}
                        {col("date")        && <td className="px-3 py-2.5 text-gray-600 whitespace-nowrap">{fmtDate(inv.createdAt)}</td>}
                        {col("description") && <td className="px-3 py-2.5 text-gray-700 max-w-[160px] truncate">{inv.description ?? "—"}</td>}
                        {col("category")    && <td className="px-3 py-2.5">
                          {inv.feeHeadName ? (
                            <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded-md font-medium whitespace-nowrap">
                              {inv.feeHeadName}
                            </span>
                          ) : "—"}
                        </td>}
                        {col("month")    && <td className="px-3 py-2.5 text-gray-600 whitespace-nowrap">{fmtMonth(inv.month)}</td>}
                        {col("amount")   && <td className="px-3 py-2.5 text-right font-medium tabular-nums">{fmt(inv.amount)}</td>}
                        {col("discount") && <td className="px-3 py-2.5 text-right text-orange-600 tabular-nums">{discount > 0 ? fmt(discount) : "—"}</td>}
                        {col("net")      && <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{fmt(net)}</td>}
                        {col("fine")     && <td className="px-3 py-2.5 text-right text-rose-600 tabular-nums">{fine > 0 ? fmt(fine) : "—"}</td>}
                        {col("paid")     && <td className="px-3 py-2.5 text-right text-emerald-700 font-semibold tabular-nums">{fmt(paid)}</td>}
                        {col("balance")  && <td className={`px-3 py-2.5 text-right font-bold tabular-nums ${balance > 0 ? "text-red-600" : "text-emerald-600"}`}>{fmt(balance)}</td>}
                        {col("status")   && <td className="px-3 py-2.5 text-center">
                          <span className={`text-[10px] px-2 py-0.5 rounded-md font-semibold whitespace-nowrap ${cfg.cls}`}>
                            {cfg.label}
                          </span>
                        </td>}
                        {col("actions") && <td className="px-3 py-2.5 text-center print:hidden">
                          <div className="flex items-center justify-center gap-1">
                            {/* Edit challan */}
                            <button
                              onClick={() => openEditInvoice(inv)}
                              className="w-6 h-6 flex items-center justify-center rounded-md bg-blue-50 text-blue-500 hover:bg-blue-100 transition-colors shrink-0"
                              title="Edit challan"
                            >
                              <Pencil size={11} />
                            </button>
                            {/* Print challan */}
                            <button
                              onClick={() => window.print()}
                              className="w-6 h-6 flex items-center justify-center rounded-md bg-gray-100 text-gray-500 hover:bg-gray-200 transition-colors shrink-0"
                              title="Print challan"
                            >
                              <Printer size={11} />
                            </button>
                            {/* Recent payments */}
                            <button
                              onClick={openPaymentsSheet}
                              className="w-6 h-6 flex items-center justify-center rounded-md bg-purple-50 text-purple-500 hover:bg-purple-100 transition-colors shrink-0"
                              title="Recent payments"
                            >
                              <History size={11} />
                            </button>
                            {/* Delete challan */}
                            <button
                              onClick={() => setDeleteInvId(inv.id)}
                              className="w-6 h-6 flex items-center justify-center rounded-md bg-red-50 text-red-400 hover:bg-red-100 transition-colors shrink-0"
                              title="Delete challan"
                            >
                              <Trash2 size={11} />
                            </button>
                            {/* Record payment (unpaid/partial only) */}
                            {inv.status !== "paid" && (
                              <button
                                onClick={() => openPayment(inv)}
                                className="text-[10px] bg-blue-600 hover:bg-blue-700 text-white px-2.5 py-1 rounded-md font-semibold whitespace-nowrap transition-colors ml-0.5"
                              >
                                Record Payment
                              </button>
                            )}
                          </div>
                        </td>}
                      </tr>
                    );
                  })
                )}
              </tbody>
              {filtered.length > 0 && (
                <tfoot>
                  <tr className="bg-blue-700 text-white font-bold text-xs">
                    <td colSpan={["sr","date","description","category","month"].filter(k => col(k)).length || 1} className="px-3 py-2.5">TOTALS ({filtered.length} records)</td>
                    {col("amount")   && <td className="px-3 py-2.5 text-right tabular-nums">{fmt(filtered.reduce((s, i) => s + i.amount, 0))}</td>}
                    {col("discount") && <td className="px-3 py-2.5 text-right tabular-nums">{fmt(filtered.reduce((s, i) => s + (i.concessionAmount ?? 0), 0))}</td>}
                    {col("net")      && <td className="px-3 py-2.5 text-right tabular-nums">{fmt(filtered.reduce((s, i) => s + i.amount - (i.concessionAmount ?? 0), 0))}</td>}
                    {col("fine")     && <td className="px-3 py-2.5 text-right tabular-nums">{fmt(filtered.reduce((s, i) => s + (i.fineAmount ?? 0), 0))}</td>}
                    {col("paid")     && <td className="px-3 py-2.5 text-right tabular-nums">{fmt(filtered.reduce((s, i) => s + (i.amountPaid ?? 0), 0))}</td>}
                    {col("balance")  && <td className="px-3 py-2.5 text-right tabular-nums">{fmt(Math.max(0, filtered.reduce((s, i) => s + i.amount - (i.concessionAmount ?? 0) - (i.amountPaid ?? 0), 0)))}</td>}
                    {(col("status") || col("actions")) && <td colSpan={(col("status") ? 1 : 0) + (col("actions") ? 1 : 0)} />}
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      </div>

      {/* ── Add Discount Dialog ── */}
      <Dialog open={discountOpen} onOpenChange={setDiscountOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Tag size={16} className="text-orange-500" />
              {editDiscountId ? "Edit Discount" : "Permanent Monthly Discount"}
            </DialogTitle>
            <p className="text-xs text-gray-500 mt-1">
              Discounts saved here apply automatically to every new invoice generated for this student.
            </p>
          </DialogHeader>

          {/* Existing discounts */}
          {permDiscounts.length > 0 && (
            <div className="border rounded-lg overflow-hidden">
              <div className="bg-gray-50 px-3 py-2 text-[10px] font-bold text-gray-500 uppercase tracking-wide">
                Active Discounts
              </div>
              {permDiscounts.map((d) => {
                const headName = d.feeHeadId ? (feeHeads.find((h: any) => h.id === d.feeHeadId)?.name ?? d.feeHeadId) : "All Fee Heads";
                return (
                  <div key={d.id} className="flex items-center justify-between px-3 py-2 border-t text-sm">
                    <div>
                      <span className="font-semibold text-gray-800">
                        {d.type === "percent" ? `${d.amount}%` : `Rs. ${fmt(d.amount)}`}
                      </span>
                      <span className="text-gray-500 ml-2">on {headName}</span>
                      {d.reason && <span className="text-gray-400 ml-2 text-xs">— {d.reason}</span>}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openEditDiscount(d)}
                        className="text-gray-500 hover:text-orange-600 text-xs font-medium px-2 py-0.5 rounded hover:bg-orange-50 transition-colors"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => deletePermDiscount(d.id)}
                        className="text-red-500 hover:text-red-700 text-xs font-medium px-2 py-0.5 rounded hover:bg-red-50 transition-colors"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="space-y-4 py-1">
            <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">{editDiscountId ? "Edit Discount" : "Add New Discount"}</p>

            {/* Fee head selector — from class plan */}
            <div className="space-y-1.5">
              <Label>Apply to Fee Head</Label>
              <Select value={dFeeHeadId} onValueChange={setDFeeHeadId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select fee head…" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">All Fee Heads</SelectItem>
                  {classStructures.map((s: any) => {
                    const headName = s.feeHeadName ?? feeHeads.find((h: any) => h.id === s.feeHeadId)?.name ?? s.name;
                    return (
                      <SelectItem key={s.feeHeadId ?? s.id} value={s.feeHeadId ?? s.id}>
                        {headName} — Rs. {fmt(s.amount)}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>

            {/* Type + Amount side by side */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Discount Type</Label>
                <Select value={dType} onValueChange={(v) => setDType(v as "fixed" | "percent")}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fixed">Fixed (Rs.)</SelectItem>
                    <SelectItem value="percent">Percentage (%)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{dType === "percent" ? "Percentage (%)" : "Amount (Rs.)"}</Label>
                <Input
                  type="number"
                  min={0}
                  max={dType === "percent" ? 100 : undefined}
                  placeholder={dType === "percent" ? "e.g. 10" : "e.g. 500"}
                  value={dAmount}
                  onChange={(e) => setDAmount(e.target.value)}
                />
              </div>
            </div>

            {/* Reason */}
            <div className="space-y-1.5">
              <Label>Reason <span className="text-gray-400 font-normal">(optional)</span></Label>
              <Input
                placeholder="e.g. Sibling discount, Merit scholarship…"
                value={dReason}
                onChange={(e) => setDReason(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDiscountOpen(false)} disabled={dSaving}>
              Close
            </Button>
            <Button
              className="bg-orange-500 hover:bg-orange-600 text-white"
              onClick={saveDiscount}
              disabled={dSaving}
            >
              {dSaving ? "Saving…" : editDiscountId ? "Update Discount" : "Save Discount"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Record Payment Sheet ── */}
      <Sheet open={!!payInvoice} onOpenChange={(o) => !o && setPayInvoice(null)}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <Banknote size={18} className="text-blue-600" /> Record Payment
            </SheetTitle>
          </SheetHeader>
          {payInvoice && (() => {
            const discount = payInvoice.concessionAmount ?? 0;
            const fine = payInvoice.fineAmount ?? 0;
            const paid = payInvoice.amountPaid ?? 0;
            const net = payInvoice.amount - discount + fine;
            const balance = Math.max(0, net - paid);
            return (
              <div className="space-y-4 mt-4">
                <div className="bg-gray-50 rounded-lg p-4 space-y-1 text-sm">
                  <p><span className="text-gray-500">Invoice:</span> <span className="font-medium">{payInvoice.description ?? payInvoice.feeHeadName ?? "Fee"}</span></p>
                  {payInvoice.month && <p><span className="text-gray-500">Month:</span> {fmtMonth(payInvoice.month)}</p>}
                  <p><span className="text-gray-500">Amount:</span> {fmt(payInvoice.amount)}</p>
                  {discount > 0 && <p><span className="text-gray-500">Discount:</span> {fmt(discount)}</p>}
                  {fine > 0 && <p><span className="text-gray-500">Fine:</span> {fmt(fine)}</p>}
                  <p><span className="text-gray-500">Already Paid:</span> {fmt(paid)}</p>
                  <p className="font-semibold pt-1 border-t mt-1"><span className="text-gray-500 font-normal">Balance Due:</span> {fmt(balance)}</p>
                </div>
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label>Amount</Label>
                    <Input type="number" min={0} value={payAmt} onChange={(e) => setPayAmt(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Payment Method</Label>
                    <Select value={payMethod} onValueChange={setPayMethod}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {PAYMENT_METHODS.map((m) => <SelectItem key={m.value} value={m.value}>{m.icon} {m.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Reference <span className="text-gray-400 font-normal">(optional)</span></Label>
                    <Input placeholder="Cheque / Transaction no." value={payRef} onChange={(e) => setPayRef(e.target.value)} />
                  </div>
                  <Button className="w-full bg-blue-600 hover:bg-blue-700 text-white" onClick={handleCollect} disabled={paying}>
                    {paying ? "Recording…" : "Record Payment"}
                  </Button>
                </div>
              </div>
            );
          })()}
        </SheetContent>
      </Sheet>

      {/* ── Delete Challan Confirm Dialog ── */}
      <Dialog open={!!deleteInvId} onOpenChange={(o) => !o && setDeleteInvId(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <Trash2 size={16} /> Delete Challan
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-gray-600 py-1">
            Are you sure you want to delete this challan? This action cannot be undone.
          </p>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDeleteInvId(null)} disabled={deleting}>
              Cancel
            </Button>
            <Button
              className="bg-red-600 hover:bg-red-700 text-white"
              onClick={deleteInvoice}
              disabled={deleting}
            >
              {deleting ? "Deleting…" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Edit Invoice Dialog ── */}
      <Dialog open={!!editInvoice} onOpenChange={(o) => !o && setEditInvoice(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil size={16} className="text-blue-500" /> Edit Challan
            </DialogTitle>
            {editInvoice && (
              <p className="text-xs text-gray-500 mt-1">
                {editInvoice.feeHeadName ?? editInvoice.description} — {fmtMonth(editInvoice.month)}
              </p>
            )}
          </DialogHeader>
          <div className="space-y-4 py-1">
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Input
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                placeholder="Challan description…"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Amount (Rs.)</Label>
                <Input
                  type="number"
                  min={0}
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  placeholder="0"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Fine Amount (Rs.)</Label>
                <Input
                  type="number"
                  min={0}
                  value={editFine}
                  onChange={(e) => setEditFine(e.target.value)}
                  placeholder="0"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Due Date</Label>
              <Input
                type="date"
                value={editDueDate}
                onChange={(e) => setEditDueDate(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setEditInvoice(null)} disabled={editSaving}>
              Cancel
            </Button>
            <Button
              className="bg-blue-600 hover:bg-blue-700 text-white"
              onClick={saveEditInvoice}
              disabled={editSaving}
            >
              {editSaving ? "Saving…" : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Fee Generation Dialog ── */}
      {(() => {
        const studentClassId = (student as any)?.classId ?? "";

        const genQuarterMonths = (() => {
          const map: Record<string, string[]> = {
            Q1: ["01","02","03"], Q2: ["04","05","06"],
            Q3: ["07","08","09"], Q4: ["10","11","12"],
          };
          return (map[genQuarter] || []).map((m) => `${genYear}-${m}`);
        })();
        const genYearMonths = Array.from({ length: 12 }, (_, i) =>
          `${genYear}-${String(i + 1).padStart(2, "0")}`
        );
        const genMonthsToGenerate =
          genPeriodType === "monthly" ? [genMonth]
          : genPeriodType === "quarterly" ? genQuarterMonths
          : genYearMonths;

        const genMatchingStructures = allStructures.filter((s: any) => {
          const classMatch = !s.classId || s.classId === studentClassId;
          const headMatch = genSelectedHeads.length === 0 || !s.feeHeadId || genSelectedHeads.includes(s.feeHeadId);
          return classMatch && headMatch;
        });

        const genEstInvoices = genMonthsToGenerate.length * (genMatchingStructures.length || 1);

        const handleGenerate = async () => {
          if (genMatchingStructures.length === 0) {
            toast({ title: "No matching fee structures", description: "Create fee structures for this class first.", variant: "destructive" });
            return;
          }
          setGenLoading(true);
          let totalCreated = 0;
          let anyError = false;
          try {
            for (const m of genMonthsToGenerate) {
              for (const structure of genMatchingStructures) {
                try {
                  const res = await fetch(`/api/fee-structures/${structure.id}/generate-invoices`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      studentId,
                      month: m,
                      customDueDate: genCustomDueDate || undefined,
                    }),
                  }).then((r) => r.json());
                  totalCreated += res?.created ?? 0;
                  setGenGenerated((prev) => [...prev, { classId: studentClassId, month: m }]);
                } catch { anyError = true; }
              }
            }
            /* Advance fee */
            if (genAdvanceEnabled) {
              const advAmt = parseFloat(genAdvanceAmount);
              if (advAmt > 0) {
                try {
                  await fetch("/api/fee-advance-payments", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      studentId,
                      amount: advAmt,
                      method: genAdvanceMethod,
                      description: genAdvanceDesc || "Advance Fee",
                    }),
                  });
                } catch { anyError = true; }
              }
            }
            await qc.invalidateQueries({ queryKey: getListFeeInvoicesQueryKey() });
            if (anyError && totalCreated === 0) {
              toast({ title: "Failed to generate", variant: "destructive" });
            } else {
              const advNote = genAdvanceEnabled && parseFloat(genAdvanceAmount) > 0
                ? ` + advance PKR ${parseFloat(genAdvanceAmount).toLocaleString()}` : "";
              toast({
                title: "Done",
                description: `${totalCreated} invoice${totalCreated !== 1 ? "s" : ""} created${advNote}.`,
              });
              setChallanOpen(false);
            }
          } finally {
            setGenLoading(false);
          }
        };

        return (
          <Dialog open={challanOpen} onOpenChange={setChallanOpen}>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto p-0">
              <DialogHeader className="px-6 pt-5 pb-3 border-b bg-white">
                <DialogTitle className="text-xl font-bold text-gray-900">Fee Generation</DialogTitle>
                <p className="text-sm text-gray-500 mt-0.5">Generate fee invoices for {name}</p>
              </DialogHeader>

              <div className="p-6">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Left: Config */}
                  <div className="lg:col-span-2 space-y-5">

                    {/* Generation Period */}
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-sm font-semibold flex items-center gap-2">
                          <Calendar className="w-4 h-4 text-blue-600" />
                          Generation Period
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="flex gap-2">
                          {(["monthly", "quarterly", "yearly"] as const).map((t) => (
                            <button
                              key={t}
                              onClick={() => setGenPeriodType(t)}
                              className={`px-4 py-2 rounded-lg text-sm font-medium border transition-colors capitalize ${
                                genPeriodType === t
                                  ? "bg-blue-600 text-white border-blue-600"
                                  : "bg-white text-gray-700 border-gray-200 hover:border-blue-300"
                              }`}
                            >
                              {t.charAt(0).toUpperCase() + t.slice(1)}
                            </button>
                          ))}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {genPeriodType === "monthly" && (
                            <div className="space-y-1.5">
                              <Label>Month</Label>
                              <Select value={genMonth} onValueChange={setGenMonth}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent className="max-h-60">
                                  {GEN_MONTH_OPTIONS.map((m) => (
                                    <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                          )}
                          {genPeriodType === "quarterly" && (
                            <>
                              <div className="space-y-1.5">
                                <Label>Quarter</Label>
                                <Select value={genQuarter} onValueChange={setGenQuarter}>
                                  <SelectTrigger><SelectValue /></SelectTrigger>
                                  <SelectContent>
                                    {GEN_QUARTERS.map((q) => <SelectItem key={q.value} value={q.value}>{q.label}</SelectItem>)}
                                  </SelectContent>
                                </Select>
                              </div>
                              <div className="space-y-1.5">
                                <Label>Year</Label>
                                <Select value={genYear} onValueChange={setGenYear}>
                                  <SelectTrigger><SelectValue /></SelectTrigger>
                                  <SelectContent>
                                    {[THIS_YEAR - 1, THIS_YEAR, THIS_YEAR + 1].map((y) => (
                                      <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>
                            </>
                          )}
                          {genPeriodType === "yearly" && (
                            <div className="space-y-1.5">
                              <Label>Academic Year</Label>
                              <Select value={genYear} onValueChange={setGenYear}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                  {[THIS_YEAR - 1, THIS_YEAR, THIS_YEAR + 1].map((y) => (
                                    <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {genMonthsToGenerate.map((m) => (
                            <Badge key={m} variant="secondary" className="text-xs">{m}</Badge>
                          ))}
                        </div>

                        {/* Custom Due Date */}
                        <div className="space-y-1.5 pt-1">
                          <Label className="text-sm font-medium">Custom Due Date <span className="text-gray-400 font-normal">(optional)</span></Label>
                          <Input
                            type="date"
                            value={genCustomDueDate}
                            onChange={(e) => setGenCustomDueDate(e.target.value)}
                            className="w-full"
                          />
                          {genCustomDueDate && (
                            <p className="text-xs text-blue-600">Invoices will be due on {new Date(genCustomDueDate + "T00:00:00").toLocaleDateString("en-PK", { day: "numeric", month: "long", year: "numeric" })}</p>
                          )}
                        </div>
                      </CardContent>
                    </Card>

                    {/* Fee Heads */}
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-sm font-semibold">Fee Heads (optional filter)</CardTitle>
                      </CardHeader>
                      <CardContent>
                        {feeHeads.length === 0 ? (
                          <p className="text-sm text-gray-400">No fee heads configured</p>
                        ) : (
                          <div className="flex flex-wrap gap-3">
                            {(feeHeads as any[]).map((h) => (
                              <label key={h.id} className="flex items-center gap-2 cursor-pointer">
                                <Checkbox
                                  checked={genSelectedHeads.includes(h.id)}
                                  onCheckedChange={() =>
                                    setGenSelectedHeads((prev) =>
                                      prev.includes(h.id) ? prev.filter((x) => x !== h.id) : [...prev, h.id]
                                    )
                                  }
                                />
                                <span className="text-sm">{h.name}</span>
                              </label>
                            ))}
                          </div>
                        )}
                      </CardContent>
                    </Card>

                    {/* Advance Fee */}
                    <Card className={genAdvanceEnabled ? "border-emerald-300" : ""}>
                      <CardHeader className="pb-3">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-sm font-semibold flex items-center gap-2">
                            <TrendingUp className="w-4 h-4 text-emerald-600" />
                            Advance Fee
                            <span className="text-xs font-normal text-gray-400">(optional)</span>
                          </CardTitle>
                          <button
                            onClick={() => setGenAdvanceEnabled((v) => !v)}
                            className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${genAdvanceEnabled ? "bg-emerald-500" : "bg-gray-200"}`}
                          >
                            <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${genAdvanceEnabled ? "translate-x-5" : "translate-x-1"}`} />
                          </button>
                        </div>
                      </CardHeader>
                      {genAdvanceEnabled && (
                        <CardContent className="space-y-3 pt-0">
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                              <Label className="text-xs">Amount (PKR)</Label>
                              <Input
                                type="number"
                                min="0"
                                placeholder="0"
                                value={genAdvanceAmount}
                                onChange={(e) => setGenAdvanceAmount(e.target.value)}
                              />
                            </div>
                            <div className="space-y-1.5">
                              <Label className="text-xs">Payment Method</Label>
                              <Select value={genAdvanceMethod} onValueChange={setGenAdvanceMethod}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                  {["cash","bank_transfer","cheque","online"].map((m) => (
                                    <SelectItem key={m} value={m}>{m.replace("_"," ").replace(/\b\w/g,(c)=>c.toUpperCase())}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-xs">Description</Label>
                            <Input
                              placeholder="Advance Fee"
                              value={genAdvanceDesc}
                              onChange={(e) => setGenAdvanceDesc(e.target.value)}
                            />
                          </div>
                          <p className="text-xs text-emerald-700 bg-emerald-50 rounded px-2 py-1.5">
                            This advance will be credited to the student's balance and can be adjusted against future invoices.
                          </p>
                        </CardContent>
                      )}
                    </Card>
                  </div>

                  {/* Right: Preview & Generate */}
                  <div className="space-y-4">
                    <Card className="border-blue-200 bg-blue-50">
                      <CardHeader className="pb-3">
                        <CardTitle className="text-sm font-semibold text-blue-700">Generation Preview</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-gray-600">Months</span>
                          <span className="font-semibold">{genMonthsToGenerate.length}</span>
                        </div>
                        {genCustomDueDate && (
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-gray-600">Due Date</span>
                            <span className="font-semibold text-blue-700">{genCustomDueDate}</span>
                          </div>
                        )}
                        {genAdvanceEnabled && parseFloat(genAdvanceAmount) > 0 && (
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-gray-600">Advance Fee</span>
                            <span className="font-semibold text-emerald-700">PKR {parseFloat(genAdvanceAmount).toLocaleString()}</span>
                          </div>
                        )}
                        <div className="border-t pt-3 flex items-center justify-between">
                          <span className="text-gray-700 font-medium">Est. Invoices</span>
                          <span className="text-2xl font-bold text-blue-700">{genEstInvoices}</span>
                        </div>
                      </CardContent>
                    </Card>

                    <div className="bg-orange-50 border border-orange-200 rounded-lg p-3 text-sm text-orange-700">
                      <AlertCircle className="w-4 h-4 inline mr-1.5" />
                      Existing invoices for the same student+month won't be duplicated.
                    </div>

                    <Button
                      onClick={handleGenerate}
                      disabled={genLoading || genMatchingStructures.length === 0}
                      className="w-full bg-blue-600 hover:bg-blue-700"
                    >
                      {genLoading ? (
                        <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Generating…</>
                      ) : (
                        <><Zap className="w-4 h-4 mr-2" /> Generate Invoices</>
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        );
      })()}

      {/* ── Recent Payments Sheet ── */}
      <Sheet open={paymentsOpen} onOpenChange={setPaymentsOpen}>
        <SheetContent side="right" className="w-full sm:max-w-lg p-0 flex flex-col">
          <SheetHeader className="px-5 py-4 border-b bg-gradient-to-r from-blue-700 to-blue-600">
            <SheetTitle className="flex items-center gap-2 text-white text-base">
              <History size={16} /> Recent Payments — {name}
            </SheetTitle>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto">
            {loadingReceipts ? (
              <div className="p-5 space-y-3">
                {[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full rounded-xl" />)}
              </div>
            ) : receipts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-gray-400 gap-2">
                <History size={32} strokeWidth={1.5} />
                <p className="text-sm">No payment receipts found</p>
              </div>
            ) : (
              <div className="p-4 space-y-2">
                {/* Summary bar */}
                <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 flex items-center justify-between mb-3">
                  <div className="text-xs text-blue-600 font-semibold uppercase tracking-wide">Total Collected</div>
                  <div className="text-blue-700 font-bold text-base">
                    Rs. {fmt(receipts.reduce((s, r) => s + (r.amount ?? 0), 0))}
                  </div>
                </div>

                {receipts.map((r) => (
                  <div key={r.id} className="bg-white border border-gray-200 rounded-xl p-3.5 hover:border-blue-200 transition-colors">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-green-50 border border-green-200 flex items-center justify-center shrink-0">
                          <CheckCircle2 size={15} className="text-green-600" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-gray-700">
                            {r.feeHeadName ?? r.description ?? "Payment"}
                            {r.month ? ` — ${fmtMonth(r.month)}` : ""}
                          </p>
                          <p className="text-[11px] text-gray-400">{fmtDate(r.createdAt)}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-sm font-bold text-green-600 tabular-nums">
                          Rs. {fmt(r.amount ?? 0)}
                        </span>
                        <button
                          onClick={() => handleRevertPayment(r.id)}
                          disabled={revertingId === r.id}
                          className="w-6 h-6 flex items-center justify-center rounded-md bg-red-50 text-red-400 hover:bg-red-100 hover:text-red-600 transition-colors disabled:opacity-50"
                          title="Revert this payment"
                        >
                          {revertingId === r.id
                            ? <Loader2 size={11} className="animate-spin" />
                            : <RotateCcw size={11} />}
                        </button>
                      </div>
                    </div>

                    <div className="mt-2 flex items-center gap-3 pl-10">
                      <span className="flex items-center gap-1 text-[11px] text-gray-500 capitalize">
                        {PAYMENT_METHOD_ICON[r.method] ?? <Banknote size={12} />}
                        {r.method?.replace("_", " ") ?? "Cash"}
                      </span>
                      {r.receivedBy && (
                        <span className="text-[11px] text-gray-400">by {r.receivedBy}</span>
                      )}
                      {r.reference && (
                        <span className="text-[11px] text-gray-400 italic truncate">Ref: {r.reference}</span>
                      )}
                      {r.note && (
                        <span className="text-[11px] text-gray-400 italic truncate">{r.note}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

/* ─── tiny helper ─────────────────────────────────────────────── */
function InfoLine({
  label, value, icon, bold,
}: {
  label: string; value?: string | null; icon?: React.ReactNode; bold?: boolean;
}) {
  return (
    <div className="flex items-start gap-1.5">
      <span className="text-gray-400 mt-0.5 shrink-0">{icon}</span>
      <div>
        <span className="text-[10px] text-gray-400 uppercase tracking-wide font-semibold">{label}</span>
        <p className={`text-sm ${bold ? "font-bold text-blue-700" : "text-gray-700"} leading-tight`}>{value ?? "—"}</p>
      </div>
    </div>
  );
}
