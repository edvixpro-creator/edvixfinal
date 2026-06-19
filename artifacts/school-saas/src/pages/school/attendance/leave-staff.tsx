import { useState, useMemo, useEffect, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, CheckCircle2, XCircle, Clock, FileText, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

type LeaveStatus = "pending" | "approved" | "rejected";

type LeaveRequest = {
  id: string;
  staffId: string;
  staffName: string;
  designation: string;
  leaveType: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: LeaveStatus;
  adminNote: string;
  appliedAt: string;
};

const STATUS_CFG: Record<LeaveStatus, { label: string; color: string; bg: string; icon: typeof Clock }> = {
  pending:  { label: "Pending",  color: "text-yellow-700", bg: "bg-yellow-50 border-yellow-200", icon: Clock },
  approved: { label: "Approved", color: "text-green-700",  bg: "bg-green-50 border-green-200",   icon: CheckCircle2 },
  rejected: { label: "Rejected", color: "text-red-700",    bg: "bg-red-50 border-red-200",       icon: XCircle },
};

const LEAVE_TYPE_LABELS: Record<string, string> = {
  casual: "Casual Leave", sick: "Sick Leave", annual: "Annual Leave",
  maternity: "Maternity Leave", paternity: "Paternity Leave",
};

const days = (a: string, b: string) =>
  Math.max(1, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86400000) + 1);

const QUERY_KEY = ["hr-leave-requests"];

export default function StaffLeavePage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [filterStatus, setFilterStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const { data: rawRequests, isLoading, refetch } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: () => fetch("/api/hr/leave-requests").then(r => r.json()),
    staleTime: 0,
  });
  const requests: LeaveRequest[] = Array.isArray(rawRequests) ? rawRequests : [];

  /* ── Listen for new submissions from teacher portal ── */
  useEffect(() => {
    const ch = new BroadcastChannel("leave_requests");
    ch.onmessage = (e) => {
      if (e.data?.type === "leave_applied") {
        qc.invalidateQueries({ queryKey: QUERY_KEY });
      }
    };
    return () => ch.close();
  }, [qc]);

  const filtered = useMemo(() => requests.filter(r => {
    if (filterStatus !== "all" && r.status !== filterStatus) return false;
    if (search && !r.staffName.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  }), [requests, filterStatus, search]);

  const reviewingRequest = reviewId ? requests.find(r => r.id === reviewId) : null;

  const handleReview = useCallback(async (status: "approved" | "rejected") => {
    if (!reviewId) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/hr/leave-requests/${reviewId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, adminNote: reviewNote }),
      });
      if (!res.ok) throw new Error();
      await qc.invalidateQueries({ queryKey: QUERY_KEY });
      new BroadcastChannel("leave_requests").postMessage({ type: "leave_status_changed" });
      toast({ title: `Leave ${status}`, description: `The leave request has been ${status}.` });
      setReviewId(null);
      setReviewNote("");
    } catch {
      toast({ title: "Could not update request", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  }, [reviewId, reviewNote, qc, toast]);

  const pendingCount  = requests.filter(r => r.status === "pending").length;
  const approvedCount = requests.filter(r => r.status === "approved").length;
  const rejectedCount = requests.filter(r => r.status === "rejected").length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Staff Leave Requests</h1>
          <p className="text-sm text-gray-500 mt-0.5">Review and approve leave applications from staff</p>
        </div>
        <Button variant="outline" onClick={() => refetch()} className="gap-2">
          <RefreshCw size={14} /> Refresh
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Pending",  value: pendingCount,  bg: "bg-yellow-500", light: "bg-yellow-50", text: "text-yellow-700" },
          { label: "Approved", value: approvedCount, bg: "bg-green-500",  light: "bg-green-50",  text: "text-green-700" },
          { label: "Rejected", value: rejectedCount, bg: "bg-red-500",    light: "bg-red-50",    text: "text-red-700" },
        ].map(({ label, value, bg, light, text }) => (
          <div key={label} className={`${light} rounded-2xl border border-transparent p-5 flex items-center gap-4`}>
            <div className={`${bg} w-12 h-12 rounded-xl flex items-center justify-center shrink-0`}>
              <span className="text-white text-xl font-bold">{value}</span>
            </div>
            <div>
              <div className={`text-lg font-bold ${text}`}>{value}</div>
              <div className="text-sm text-gray-600">{label} Requests</div>
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
        <div className="p-4 border-b border-gray-100 flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-48">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <Input placeholder="Search staff name…" value={search}
              onChange={e => setSearch(e.target.value)} className="pl-9" />
          </div>
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* List */}
        <div className="divide-y divide-gray-50">
          {isLoading && (
            <div className="py-12 text-center text-gray-400">
              <div className="animate-spin w-7 h-7 border-2 border-blue-400 border-t-transparent rounded-full mx-auto mb-3" />
              Loading leave requests…
            </div>
          )}
          {!isLoading && filtered.length === 0 && (
            <div className="py-14 text-center text-gray-400">
              <FileText size={36} className="mx-auto mb-3 opacity-30" />
              <p className="font-medium">No leave requests found</p>
              <p className="text-sm mt-1">Staff can apply for leave from their teacher portal</p>
            </div>
          )}
          {filtered.map(r => {
            const cfg = STATUS_CFG[r.status] ?? STATUS_CFG.pending;
            const Icon = cfg.icon;
            const d = days(r.fromDate, r.toDate);
            const typeLabel = LEAVE_TYPE_LABELS[r.leaveType] ?? r.leaveType;
            return (
              <div key={r.id} className="flex items-center gap-4 px-5 py-4 hover:bg-gray-50 transition-colors">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold text-sm shrink-0">
                  {r.staffName.split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-gray-800">{r.staffName}</span>
                    {r.designation && (
                      <span className="text-xs text-gray-400">· {r.designation}</span>
                    )}
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${cfg.bg} ${cfg.color}`}>
                      <Icon size={11} className="inline mr-1" />{cfg.label}
                    </span>
                  </div>
                  <div className="text-sm text-gray-500 mt-0.5">
                    {typeLabel} · {r.fromDate} → {r.toDate}
                    <span className="ml-2 font-semibold text-gray-700">({d} day{d !== 1 ? "s" : ""})</span>
                  </div>
                  {r.reason && <div className="text-xs text-gray-400 mt-0.5 truncate">{r.reason}</div>}
                  {r.adminNote && (
                    <div className="text-xs text-red-500 mt-0.5">Admin note: {r.adminNote}</div>
                  )}
                </div>
                <div className="text-xs text-gray-400 text-right shrink-0">
                  <div>Applied</div>
                  <div className="font-medium text-gray-600">{r.appliedAt}</div>
                </div>
                {r.status === "pending" && (
                  <Button size="sm" className="bg-green-600 hover:bg-green-700 text-white gap-1 shrink-0"
                    onClick={() => { setReviewId(r.id); setReviewNote(""); }}>
                    <CheckCircle2 size={13} /> Review
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Review dialog */}
      <Dialog open={!!reviewId} onOpenChange={open => { if (!open) { setReviewId(null); setReviewNote(""); } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Review Leave Request</DialogTitle>
          </DialogHeader>
          {reviewingRequest && (
            <div className="space-y-4">
              <div className="bg-gray-50 rounded-xl p-4 text-sm space-y-2">
                <div><span className="text-gray-500">Staff:</span> <span className="font-semibold">{reviewingRequest.staffName}</span></div>
                <div><span className="text-gray-500">Type:</span> {LEAVE_TYPE_LABELS[reviewingRequest.leaveType] ?? reviewingRequest.leaveType}</div>
                <div><span className="text-gray-500">Period:</span> {reviewingRequest.fromDate} → {reviewingRequest.toDate} ({days(reviewingRequest.fromDate, reviewingRequest.toDate)} days)</div>
                {reviewingRequest.reason && <div><span className="text-gray-500">Reason:</span> {reviewingRequest.reason}</div>}
              </div>
              <div>
                <Label>Admin Note <span className="text-gray-400 font-normal">(optional)</span></Label>
                <Input placeholder="Add a note for the staff member…" value={reviewNote}
                  onChange={e => setReviewNote(e.target.value)} className="mt-1.5" />
              </div>
              <div className="flex gap-3">
                <Button className="flex-1 bg-green-600 hover:bg-green-700 text-white gap-1.5"
                  disabled={submitting} onClick={() => handleReview("approved")}>
                  <CheckCircle2 size={14} /> Approve
                </Button>
                <Button className="flex-1 bg-red-600 hover:bg-red-700 text-white gap-1.5"
                  disabled={submitting} onClick={() => handleReview("rejected")}>
                  <XCircle size={14} /> Reject
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
