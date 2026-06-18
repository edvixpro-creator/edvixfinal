import { useState, useMemo, useEffect } from "react";
import {
  useListFeeConcessions,
  useCreateFeeConcession,
  useDeleteFeeConcession,
  useListStudents,
  useListFeeInvoices,
  getListFeeConcessionsQueryKey,
  getListFeeInvoicesQueryKey,
} from "@workspace/api-client-react";
import type { FeeConcession } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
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
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2, Search, Tag, Percent, BadgeDollarSign } from "lucide-react";

type StudentDiscount = {
  id: string;
  studentId: string;
  feeHeadId: string | null;
  type: "fixed" | "percent";
  amount: number;
  reason: string | null;
  isActive: boolean;
  createdAt: string;
};

export default function ConcessionsPage() {
  const { toast } = useToast();
  const qc = useQueryClient();

  const [activeTab, setActiveTab] = useState<"concessions" | "discounts">("concessions");

  // ── Concessions ──────────────────────────────────────────────────────────────
  const { data: concessions = [], isLoading } = useListFeeConcessions(
    {},
    { query: { queryKey: getListFeeConcessionsQueryKey() } },
  );
  const { data: students = [] } = useListStudents({}, { query: { queryKey: ["students"] } });

  const createConcession = useCreateFeeConcession();
  const deleteConcession = useDeleteFeeConcession();

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ studentId: "", invoiceId: "", type: "fixed" as "fixed" | "percent", amount: "", reason: "" });
  const [studentSearch, setStudentSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<FeeConcession | null>(null);

  const filteredStudents = useMemo(() => {
    if (!studentSearch.trim()) return [];
    const q = studentSearch.toLowerCase();
    return students.filter((s) => `${s.firstName} ${s.lastName}`.toLowerCase().includes(q) || s.admissionNo.toLowerCase().includes(q)).slice(0, 6);
  }, [studentSearch, students]);

  const selectedStudent = students.find((s) => s.id === form.studentId);

  const { data: studentInvoices = [] } = useListFeeInvoices(
    { studentId: form.studentId || undefined },
    { query: { enabled: !!form.studentId, queryKey: getListFeeInvoicesQueryKey({ studentId: form.studentId }) } },
  );
  const outstandingInvoices = studentInvoices.filter((i) => i.status !== "paid");

  async function handleSave() {
    if (!form.studentId || !form.amount) {
      toast({ title: "Student and amount are required", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      await createConcession.mutateAsync({
        data: {
          studentId: form.studentId,
          invoiceId: form.invoiceId || null,
          type: form.type,
          amount: parseFloat(form.amount),
          reason: form.reason || null,
        },
      });
      qc.invalidateQueries({ queryKey: getListFeeConcessionsQueryKey() });
      qc.invalidateQueries({ queryKey: getListFeeInvoicesQueryKey({ studentId: form.studentId }) });
      qc.invalidateQueries({ queryKey: getListFeeInvoicesQueryKey() });
      toast({ title: "Concession added" });
      setOpen(false);
      setForm({ studentId: "", invoiceId: "", type: "fixed", amount: "", reason: "" });
      setStudentSearch("");
    } catch {
      toast({ title: "Failed to add concession", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await deleteConcession.mutateAsync({ concessionId: deleteTarget.id });
      qc.invalidateQueries({ queryKey: getListFeeConcessionsQueryKey() });
      qc.invalidateQueries({ queryKey: getListFeeInvoicesQueryKey() });
      toast({ title: "Concession removed" });
    } catch {
      toast({ title: "Failed to remove", variant: "destructive" });
    } finally {
      setDeleteTarget(null);
    }
  }

  const totalConcession = concessions.reduce((s, c) => s + c.amount, 0);

  // ── Student Permanent Discounts ───────────────────────────────────────────────
  const [discounts, setDiscounts] = useState<StudentDiscount[]>([]);
  const [discountsLoading, setDiscountsLoading] = useState(false);
  const [discountOpen, setDiscountOpen] = useState(false);
  const [discountForm, setDiscountForm] = useState({ studentId: "", type: "fixed" as "fixed" | "percent", amount: "", reason: "" });
  const [discountStudentSearch, setDiscountStudentSearch] = useState("");
  const [discountSaving, setDiscountSaving] = useState(false);
  const [discountDeleteTarget, setDiscountDeleteTarget] = useState<StudentDiscount | null>(null);

  async function fetchDiscounts() {
    setDiscountsLoading(true);
    try {
      const res = await fetch("/api/student-fee-discounts", { credentials: "include" });
      if (res.ok) setDiscounts(await res.json());
    } finally {
      setDiscountsLoading(false);
    }
  }

  useEffect(() => { fetchDiscounts(); }, []);

  const filteredDiscountStudents = useMemo(() => {
    if (!discountStudentSearch.trim()) return [];
    const q = discountStudentSearch.toLowerCase();
    return students.filter((s) => `${s.firstName} ${s.lastName}`.toLowerCase().includes(q) || s.admissionNo.toLowerCase().includes(q)).slice(0, 6);
  }, [discountStudentSearch, students]);

  const selectedDiscountStudent = students.find((s) => s.id === discountForm.studentId);

  async function handleSaveDiscount() {
    if (!discountForm.studentId || !discountForm.amount) {
      toast({ title: "Student and amount are required", variant: "destructive" });
      return;
    }
    setDiscountSaving(true);
    try {
      const res = await fetch("/api/student-fee-discounts", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: discountForm.studentId,
          type: discountForm.type,
          amount: parseFloat(discountForm.amount),
          reason: discountForm.reason || null,
        }),
      });
      if (!res.ok) throw new Error();
      await fetchDiscounts();
      qc.invalidateQueries({ queryKey: getListFeeInvoicesQueryKey() });
      toast({ title: "Discount assigned" });
      setDiscountOpen(false);
      setDiscountForm({ studentId: "", type: "fixed", amount: "", reason: "" });
      setDiscountStudentSearch("");
    } catch {
      toast({ title: "Failed to assign discount", variant: "destructive" });
    } finally {
      setDiscountSaving(false);
    }
  }

  async function handleDeleteDiscount() {
    if (!discountDeleteTarget) return;
    try {
      const res = await fetch(`/api/student-fee-discounts/${discountDeleteTarget.id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error();
      await fetchDiscounts();
      qc.invalidateQueries({ queryKey: getListFeeInvoicesQueryKey() });
      toast({ title: "Discount removed" });
    } catch {
      toast({ title: "Failed to remove discount", variant: "destructive" });
    } finally {
      setDiscountDeleteTarget(null);
    }
  }

  const studentName = (id: string) => {
    const s = students.find((st) => st.id === id);
    return s ? `${s.firstName} ${s.lastName}` : "—";
  };
  const studentAdmNo = (id: string) => {
    const s = students.find((st) => st.id === id);
    return s ? s.admissionNo : "";
  };

  const totalDiscountFixed = discounts.filter((d) => d.type === "fixed").reduce((s, d) => s + d.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Concessions</h1>
          <p className="text-muted-foreground mt-1">Manage fee discounts, waivers, and permanent concessions for students.</p>
        </div>
        <Button onClick={() => activeTab === "concessions" ? setOpen(true) : setDiscountOpen(true)}>
          <Plus className="w-4 h-4 mr-2" />
          {activeTab === "concessions" ? "Add Concession" : "Assign Discount"}
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b">
        <button
          onClick={() => setActiveTab("concessions")}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            activeTab === "concessions"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <span className="flex items-center gap-1.5"><Tag className="w-3.5 h-3.5" /> One-off Concessions</span>
        </button>
        <button
          onClick={() => setActiveTab("discounts")}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            activeTab === "discounts"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <span className="flex items-center gap-1.5"><Percent className="w-3.5 h-3.5" /> Permanent Discounts <Badge variant="secondary" className="ml-1 text-xs">{discounts.length}</Badge></span>
        </button>
      </div>

      {/* ── One-off Concessions Tab ─────────────────────────────────────────── */}
      {activeTab === "concessions" && (
        <>
          <div className="flex gap-4">
            <div className="border rounded-lg p-4 bg-card">
              <p className="text-xs text-muted-foreground">Total Concessions</p>
              <p className="text-2xl font-bold text-green-600">{concessions.length}</p>
            </div>
            <div className="border rounded-lg p-4 bg-card">
              <p className="text-xs text-muted-foreground">Total Amount Waived</p>
              <p className="text-2xl font-bold text-green-600">Rs. {totalConcession.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
            </div>
          </div>

          {isLoading ? (
            <Skeleton className="h-64" />
          ) : (
            <div className="border rounded-md bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Invoice</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {concessions.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium">{c.studentName}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{c.invoiceDescription ?? "All invoices"}</TableCell>
                      <TableCell>
                        <Badge variant={c.type === "percent" ? "secondary" : "outline"}>
                          {c.type === "percent" ? "%" : "Fixed"}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-semibold text-green-600">
                        {c.type === "percent" ? `${c.amount}%` : `Rs. ${c.amount.toFixed(2)}`}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{c.reason ?? "—"}</TableCell>
                      <TableCell className="text-sm">{new Date(c.createdAt).toLocaleDateString()}</TableCell>
                      <TableCell className="text-right">
                        <Button size="icon" variant="ghost" className="text-destructive" onClick={() => setDeleteTarget(c)}>
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {concessions.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                        No concessions yet.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </>
      )}

      {/* ── Permanent Discounts Tab ─────────────────────────────────────────── */}
      {activeTab === "discounts" && (
        <>
          <div className="flex gap-4">
            <div className="border rounded-lg p-4 bg-card">
              <p className="text-xs text-muted-foreground">Active Discounts</p>
              <p className="text-2xl font-bold text-blue-600">{discounts.length}</p>
            </div>
            <div className="border rounded-lg p-4 bg-card">
              <p className="text-xs text-muted-foreground">Total Fixed Discount / Month</p>
              <p className="text-2xl font-bold text-blue-600">Rs. {totalDiscountFixed.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
            </div>
          </div>

          {discountsLoading ? (
            <Skeleton className="h-64" />
          ) : (
            <div className="border rounded-md bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Adm #</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {discounts.map((d) => (
                    <TableRow key={d.id}>
                      <TableCell className="font-medium">{studentName(d.studentId)}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{studentAdmNo(d.studentId)}</TableCell>
                      <TableCell>
                        <Badge variant={d.type === "percent" ? "secondary" : "outline"}>
                          {d.type === "percent" ? "%" : "Fixed"}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-semibold text-blue-600">
                        {d.type === "percent" ? `${d.amount}%` : `Rs. ${d.amount.toFixed(2)}`}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{d.reason ?? "—"}</TableCell>
                      <TableCell>
                        <Badge variant={d.isActive ? "default" : "secondary"} className={d.isActive ? "bg-green-100 text-green-700 border-green-200" : ""}>
                          {d.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm">{new Date(d.createdAt).toLocaleDateString()}</TableCell>
                      <TableCell className="text-right">
                        <Button size="icon" variant="ghost" className="text-destructive" onClick={() => setDiscountDeleteTarget(d)}>
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {discounts.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                        No permanent discounts assigned yet.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </>
      )}

      {/* ── Add Concession Dialog ──────────────────────────────────────────── */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Add Concession</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Student *</Label>
              {selectedStudent ? (
                <div className="flex items-center gap-2 p-2 border rounded-md bg-muted">
                  <span className="flex-1 text-sm font-medium">{selectedStudent.firstName} {selectedStudent.lastName} <span className="text-muted-foreground">#{selectedStudent.admissionNo}</span></span>
                  <Button size="sm" variant="ghost" className="h-6 px-2" onClick={() => { setForm({ ...form, studentId: "", invoiceId: "" }); setStudentSearch(""); }}>
                    ✕
                  </Button>
                </div>
              ) : (
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input className="pl-9" placeholder="Search student..." value={studentSearch} onChange={(e) => setStudentSearch(e.target.value)} />
                  {filteredStudents.length > 0 && (
                    <div className="absolute z-10 top-full left-0 right-0 border rounded-md bg-background shadow-md mt-1">
                      {filteredStudents.map((s) => (
                        <button key={s.id} className="w-full text-left px-3 py-2 text-sm hover:bg-muted" onClick={() => { setForm({ ...form, studentId: s.id }); setStudentSearch(""); }}>
                          {s.firstName} {s.lastName} <span className="text-muted-foreground">#{s.admissionNo}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {form.studentId && (
              <div className="space-y-1.5">
                <Label>Apply to Invoice (optional)</Label>
                <Select value={form.invoiceId} onValueChange={(v) => setForm({ ...form, invoiceId: v })}>
                  <SelectTrigger><SelectValue placeholder="All outstanding invoices" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_all">All outstanding invoices</SelectItem>
                    {outstandingInvoices.map((inv) => (
                      <SelectItem key={inv.id} value={inv.id}>
                        {inv.description} — Rs. {inv.netDue.toFixed(2)} due
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Discount Type *</Label>
                <Select value={form.type} onValueChange={(v: "fixed" | "percent") => setForm({ ...form, type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fixed">Fixed Amount</SelectItem>
                    <SelectItem value="percent">Percentage</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{form.type === "percent" ? "Percent %" : "Amount"} *</Label>
                <Input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder={form.type === "percent" ? "10" : "0.00"} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Reason</Label>
              <Textarea value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} rows={2} placeholder="e.g. Sibling discount, scholarship, hardship waiver..." />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>{saving ? "Saving…" : "Add Concession"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Assign Permanent Discount Dialog ──────────────────────────────── */}
      <Dialog open={discountOpen} onOpenChange={setDiscountOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle><BadgeDollarSign className="inline w-4 h-4 mr-1.5" />Assign Permanent Discount</DialogTitle></DialogHeader>
          <p className="text-xs text-muted-foreground -mt-2">This discount is applied automatically to all future unpaid invoices for the student.</p>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Student *</Label>
              {selectedDiscountStudent ? (
                <div className="flex items-center gap-2 p-2 border rounded-md bg-muted">
                  <span className="flex-1 text-sm font-medium">{selectedDiscountStudent.firstName} {selectedDiscountStudent.lastName} <span className="text-muted-foreground">#{selectedDiscountStudent.admissionNo}</span></span>
                  <Button size="sm" variant="ghost" className="h-6 px-2" onClick={() => { setDiscountForm({ ...discountForm, studentId: "" }); setDiscountStudentSearch(""); }}>
                    ✕
                  </Button>
                </div>
              ) : (
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input className="pl-9" placeholder="Search student..." value={discountStudentSearch} onChange={(e) => setDiscountStudentSearch(e.target.value)} />
                  {filteredDiscountStudents.length > 0 && (
                    <div className="absolute z-10 top-full left-0 right-0 border rounded-md bg-background shadow-md mt-1">
                      {filteredDiscountStudents.map((s) => (
                        <button key={s.id} className="w-full text-left px-3 py-2 text-sm hover:bg-muted" onClick={() => { setDiscountForm({ ...discountForm, studentId: s.id }); setDiscountStudentSearch(""); }}>
                          {s.firstName} {s.lastName} <span className="text-muted-foreground">#{s.admissionNo}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Discount Type *</Label>
                <Select value={discountForm.type} onValueChange={(v: "fixed" | "percent") => setDiscountForm({ ...discountForm, type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fixed">Fixed Amount</SelectItem>
                    <SelectItem value="percent">Percentage</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{discountForm.type === "percent" ? "Percent %" : "Amount"} *</Label>
                <Input type="number" value={discountForm.amount} onChange={(e) => setDiscountForm({ ...discountForm, amount: e.target.value })} placeholder={discountForm.type === "percent" ? "10" : "0.00"} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Reason</Label>
              <Textarea value={discountForm.reason} onChange={(e) => setDiscountForm({ ...discountForm, reason: e.target.value })} rows={2} placeholder="e.g. Sibling discount, scholarship, staff child..." />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDiscountOpen(false)}>Cancel</Button>
            <Button onClick={handleSaveDiscount} disabled={discountSaving}>{discountSaving ? "Saving…" : "Assign Discount"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete concession */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove concession?</AlertDialogTitle>
            <AlertDialogDescription>
              This will reverse the discount on the linked invoice if applicable.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground">Remove</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete discount */}
      <AlertDialog open={!!discountDeleteTarget} onOpenChange={(o) => !o && setDiscountDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove permanent discount?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove the discount rule. Outstanding invoices will be recalculated automatically.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteDiscount} className="bg-destructive text-destructive-foreground">Remove</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
