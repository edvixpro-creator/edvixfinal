import { useState, useMemo } from "react";
import { useLocation } from "wouter";
import {
  useListStudents,
  useListFeeInvoices,
  useListClasses,
} from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  ArrowLeft, Search, BookOpen, User, TrendingDown, CheckCircle2,
  Clock, AlertCircle, ChevronRight, Wallet,
} from "lucide-react";
import { StudentAvatar } from "@/pages/school/students/student-avatar";

function fmtRs(n: number) {
  return "Rs " + Math.round(n).toLocaleString("en-PK");
}

const STATUS_CFG = {
  paid:    { label: "Paid",    cls: "bg-emerald-100 text-emerald-700 border-emerald-200", icon: <CheckCircle2 size={11} /> },
  partial: { label: "Partial", cls: "bg-blue-100 text-blue-700 border-blue-200",         icon: <Clock size={11} /> },
  unpaid:  { label: "Unpaid",  cls: "bg-orange-100 text-orange-700 border-orange-200",   icon: <AlertCircle size={11} /> },
  overdue: { label: "Overdue", cls: "bg-red-100 text-red-700 border-red-200",            icon: <TrendingDown size={11} /> },
  none:    { label: "No Dues", cls: "bg-gray-100 text-gray-500 border-gray-200",         icon: <CheckCircle2 size={11} /> },
} as const;

type StatusKey = keyof typeof STATUS_CFG;

export default function FeeFeeLedgerPage() {
  const [, navigate] = useLocation();
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("__all__");
  const [statusFilter, setStatusFilter] = useState("__all__");

  const { data: rawStudents = [], isLoading: loadingStudents } = useListStudents();
  const { data: allInvoices = [], isLoading: loadingInv } = useListFeeInvoices({});
  const { data: classes = [] } = useListClasses();

  const students = useMemo(
    () => (rawStudents as any[]).filter((s: any) => s.status === "active"),
    [rawStudents],
  );

  /* build per-student fee summary */
  const summaryMap = useMemo(() => {
    const map: Record<string, {
      billed: number; paid: number; discount: number; balance: number; overallStatus: StatusKey;
    }> = {};
    for (const inv of allInvoices as any[]) {
      const sid = inv.studentId;
      if (!sid) continue;
      if (!map[sid]) map[sid] = { billed: 0, paid: 0, discount: 0, balance: 0, overallStatus: "none" };
      const m = map[sid];
      m.billed   += inv.amount ?? 0;
      m.paid     += inv.amountPaid ?? 0;
      m.discount += inv.concessionAmount ?? 0;
    }
    const statusOrder: StatusKey[] = ["overdue", "partial", "unpaid", "paid", "none"];
    for (const sid of Object.keys(map)) {
      const m = map[sid];
      m.balance = Math.max(0, m.billed - m.paid - m.discount);
      const statuses = (allInvoices as any[])
        .filter((i) => i.studentId === sid)
        .map((i) => i.status as string);
      let worst: StatusKey = "none";
      for (const s of statusOrder) {
        if (statuses.includes(s)) { worst = s; break; }
      }
      m.overallStatus = worst;
    }
    return map;
  }, [allInvoices]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (students as any[]).filter((s: any) => {
      if (classFilter !== "__all__" && s.classId !== classFilter) return false;
      if (statusFilter !== "__all__") {
        const st = summaryMap[s.id]?.overallStatus ?? "none";
        if (st !== statusFilter) return false;
      }
      if (!q) return true;
      const full = `${s.firstName ?? ""} ${s.lastName ?? ""}`.toLowerCase();
      const adm  = (s.admissionNo ?? "").toLowerCase();
      return full.includes(q) || adm.includes(q);
    });
  }, [students, search, classFilter, statusFilter, summaryMap]);

  const isLoading = loadingStudents || loadingInv;

  return (
    <div className="space-y-5 pb-10">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate("/fees")}
          className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 transition-colors"
        >
          <ArrowLeft size={17} />
        </button>
        <div>
          <h1 className="text-xl font-bold text-gray-900">Student Fee Ledger</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Search a student to view their complete fee history, collect payments, and manage discounts
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
          <input
            type="text"
            placeholder="Search by name or admission no…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm border border-input rounded-md bg-background focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <Select value={classFilter} onValueChange={setClassFilter}>
          <SelectTrigger className="w-44 text-sm">
            <SelectValue placeholder="All Classes" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">All Classes</SelectItem>
            {(classes as any[]).map((c: any) => (
              <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-36 text-sm">
            <SelectValue placeholder="All Statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">All Statuses</SelectItem>
            <SelectItem value="overdue">Overdue</SelectItem>
            <SelectItem value="unpaid">Unpaid</SelectItem>
            <SelectItem value="partial">Partial</SelectItem>
            <SelectItem value="paid">Paid</SelectItem>
            <SelectItem value="none">No Dues</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Count */}
      {!isLoading && (
        <p className="text-xs text-gray-500">
          Showing <strong className="text-gray-700">{filtered.length}</strong> of{" "}
          <strong className="text-gray-700">{students.length}</strong> active students
        </p>
      )}

      {/* Student list */}
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <User className="h-10 w-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm">{students.length === 0 ? "No active students found" : "No students match your filters"}</p>
          {(search || classFilter !== "__all__" || statusFilter !== "__all__") && (
            <Button
              variant="ghost"
              size="sm"
              className="mt-2 text-xs"
              onClick={() => { setSearch(""); setClassFilter("__all__"); setStatusFilter("__all__"); }}
            >
              Clear filters
            </Button>
          )}
        </div>
      ) : (
        <div className="divide-y divide-gray-100 border border-gray-200 rounded-xl overflow-hidden bg-white shadow-sm">
          {filtered.map((s: any) => {
            const summary = summaryMap[s.id];
            const st      = (summary?.overallStatus ?? "none") as StatusKey;
            const cfg     = STATUS_CFG[st] ?? STATUS_CFG.none;
            const cls     = (classes as any[]).find((c: any) => c.id === s.classId);

            return (
              <div
                key={s.id}
                className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50 transition-colors cursor-pointer group"
                onClick={() => navigate(`/fees/fee-ledger/${s.id}`)}
              >
                <StudentAvatar
                  studentId={s.id}
                  name={`${s.firstName} ${s.lastName}`}
                  photoUrl={s.photoUrl}
                  size={36}
                />

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-gray-900 truncate">
                      {s.firstName} {s.lastName}
                    </span>
                    <span className={`flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full border ${cfg.cls}`}>
                      {cfg.icon} {cfg.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                    {s.admissionNo && (
                      <span className="text-[11px] text-gray-400 flex items-center gap-1">
                        <User size={10} /> {s.admissionNo}
                      </span>
                    )}
                    {cls && (
                      <span className="text-[11px] text-gray-400 flex items-center gap-1">
                        <BookOpen size={10} /> {cls.name}
                      </span>
                    )}
                    {s.guardianName && (
                      <span className="text-[11px] text-gray-400 truncate max-w-[140px]">
                        {s.guardianName}
                      </span>
                    )}
                  </div>
                </div>

                {summary ? (
                  <div className="hidden sm:flex items-center gap-5 text-right shrink-0">
                    <div>
                      <div className="text-[10px] text-gray-400 uppercase tracking-wide">Billed</div>
                      <div className="text-xs font-semibold text-gray-700">{fmtRs(summary.billed)}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-gray-400 uppercase tracking-wide">Paid</div>
                      <div className="text-xs font-semibold text-emerald-600">{fmtRs(summary.paid)}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-gray-400 uppercase tracking-wide flex items-center gap-0.5 justify-end">
                        <Wallet size={9} /> Balance
                      </div>
                      <div className={`text-xs font-bold ${summary.balance > 0 ? "text-red-600" : "text-gray-400"}`}>
                        {fmtRs(summary.balance)}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="hidden sm:block text-[11px] text-gray-300 shrink-0">No invoices</div>
                )}

                <ChevronRight size={15} className="text-gray-300 group-hover:text-gray-500 transition-colors shrink-0 ml-1" />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
