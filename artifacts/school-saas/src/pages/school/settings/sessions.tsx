import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useSession, type Session } from "@/contexts/session-context";
import {
  CalendarClock, Plus, RefreshCw, CheckCircle2, Archive,
  Pencil, Trash2, ToggleRight, Eye,
} from "lucide-react";

function formatDate(d: string | null) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

const EMPTY_FORM = { name: "", startDate: "", endDate: "", status: "active" as "active" | "closed", setAsCurrent: false };

export default function SessionsPage() {
  const { sessions, currentSession, selectedSession, isLoading, refreshSessions, switchSession } = useSession();
  const { toast } = useToast();

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  function openAdd() {
    setForm({ ...EMPTY_FORM });
    setEditingId(null);
    setFormOpen(true);
  }

  function openEdit(s: Session) {
    setForm({
      name: s.name,
      startDate: s.startDate ?? "",
      endDate: s.endDate ?? "",
      status: s.status,
      setAsCurrent: s.isCurrent,
    });
    setEditingId(s.id);
    setFormOpen(true);
  }

  async function handleSave() {
    if (!form.name.trim()) { toast({ title: "Session name is required", variant: "destructive" }); return; }
    setSaving(true);
    try {
      if (editingId) {
        const res = await fetch(`/api/sessions/${editingId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: form.name, startDate: form.startDate || null, endDate: form.endDate || null, status: form.status }),
        });
        if (!res.ok) throw new Error();
        toast({ title: "Session updated" });
      } else {
        const res = await fetch("/api/sessions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: form.name, startDate: form.startDate || null, endDate: form.endDate || null, status: form.status, setAsCurrent: form.setAsCurrent }),
        });
        if (!res.ok) throw new Error();
        toast({ title: "Session created" });
      }
      await refreshSessions();
      setFormOpen(false);
    } catch {
      toast({ title: "Failed to save session", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  async function handleSetCurrent(sessionId: string) {
    try {
      const res = await fetch(`/api/sessions/${sessionId}/set-current`, { method: "POST" });
      if (!res.ok) throw new Error();
      await refreshSessions();
      toast({ title: "Active session updated" });
    } catch {
      toast({ title: "Failed to switch session", variant: "destructive" });
    }
  }

  async function handleArchive(sessionId: string) {
    try {
      const res = await fetch(`/api/sessions/${sessionId}/archive`, { method: "POST" });
      if (!res.ok) throw new Error();
      await refreshSessions();
      toast({ title: "Session archived" });
    } catch {
      toast({ title: "Failed to archive session", variant: "destructive" });
    }
  }

  async function handleDelete() {
    if (!deleteId) return;
    try {
      await fetch(`/api/sessions/${deleteId}`, { method: "DELETE" });
      await refreshSessions();
      toast({ title: "Session deleted" });
    } catch {
      toast({ title: "Failed to delete session", variant: "destructive" });
    } finally {
      setDeleteId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <CalendarClock size={20} className="text-blue-600" /> Session Management
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">Create and switch academic sessions. All modules reflect the selected session's data.</p>
        </div>
        <Button onClick={openAdd} className="bg-blue-600 hover:bg-blue-700 text-white gap-2">
          <Plus size={15} /> New Session
        </Button>
      </div>

      {/* Current session banner */}
      {currentSession && (
        <div className="flex items-center gap-3 bg-green-50 border border-green-200 rounded-lg px-4 py-3">
          <CheckCircle2 size={18} className="text-green-600 shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-green-800">Active Session: {currentSession.name}</p>
            <p className="text-xs text-green-600">
              {formatDate(currentSession.startDate)} — {formatDate(currentSession.endDate)}
            </p>
          </div>
          {selectedSession && selectedSession.id !== currentSession.id && (
            <div className="flex items-center gap-2 bg-amber-100 border border-amber-200 rounded px-3 py-1.5">
              <Eye size={13} className="text-amber-700" />
              <span className="text-xs font-semibold text-amber-800">Viewing: {selectedSession.name}</span>
            </div>
          )}
        </div>
      )}

      {/* Sessions table */}
      {isLoading ? (
        <Skeleton className="h-48 rounded-lg" />
      ) : (
        <div className="rounded-lg overflow-hidden border border-gray-200">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#1e2a4a] text-white">
                <th className="px-4 py-3 text-left font-semibold">Session</th>
                <th className="px-4 py-3 text-left font-semibold">Start Date</th>
                <th className="px-4 py-3 text-left font-semibold">End Date</th>
                <th className="px-4 py-3 text-center font-semibold">Status</th>
                <th className="px-4 py-3 text-center font-semibold">Current</th>
                <th className="px-4 py-3 text-left font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {sessions.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-gray-400">
                    <CalendarClock size={32} className="mx-auto mb-2 opacity-30" />
                    <p className="text-sm font-medium">No sessions yet</p>
                    <p className="text-xs mt-1">Create your first academic session to get started.</p>
                  </td>
                </tr>
              )}
              {sessions.map((s, idx) => {
                const isViewing = selectedSession?.id === s.id;
                return (
                  <tr key={s.id} className={`${idx % 2 === 0 ? "bg-white" : "bg-gray-50"} ${isViewing ? "ring-2 ring-inset ring-blue-300" : ""}`}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-gray-800">{s.name}</span>
                        {isViewing && (
                          <span className="text-[10px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded font-semibold">Viewing</span>
                        )}
                        {s.isCurrent && (
                          <span className="text-[10px] bg-green-100 text-green-700 px-1.5 py-0.5 rounded font-semibold">Active</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{formatDate(s.startDate)}</td>
                    <td className="px-4 py-3 text-gray-600">{formatDate(s.endDate)}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full ${
                        s.status === "active" ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
                      }`}>
                        {s.status === "active" ? "Active" : "Closed"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      {s.isCurrent ? (
                        <CheckCircle2 size={18} className="text-green-500 mx-auto" />
                      ) : (
                        <span className="text-gray-300">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        {/* View / Switch */}
                        <button
                          title="View this session's data"
                          onClick={() => switchSession(s)}
                          className={`h-7 px-2.5 flex items-center gap-1 text-xs rounded-lg transition-all font-medium ${
                            isViewing
                              ? "bg-blue-600 text-white"
                              : "bg-blue-100 text-blue-700 hover:bg-blue-200"
                          }`}
                        >
                          <Eye size={12} /> {isViewing ? "Viewing" : "View"}
                        </button>
                        {/* Set as current */}
                        {!s.isCurrent && (
                          <button
                            title="Set as active session"
                            onClick={() => handleSetCurrent(s.id)}
                            className="h-7 px-2.5 flex items-center gap-1 text-xs rounded-lg bg-green-100 text-green-700 hover:bg-green-200 transition-all font-medium"
                          >
                            <ToggleRight size={12} /> Set Active
                          </button>
                        )}
                        {/* Edit */}
                        <button
                          title="Edit"
                          onClick={() => openEdit(s)}
                          className="h-7 w-7 flex items-center justify-center rounded-lg bg-amber-100 text-amber-600 hover:bg-amber-200 transition-all"
                        >
                          <Pencil size={13} />
                        </button>
                        {/* Archive */}
                        {s.status === "active" && !s.isCurrent && (
                          <button
                            title="Archive"
                            onClick={() => handleArchive(s.id)}
                            className="h-7 w-7 flex items-center justify-center rounded-lg bg-gray-100 text-gray-500 hover:bg-gray-200 transition-all"
                          >
                            <Archive size={13} />
                          </button>
                        )}
                        {/* Delete */}
                        {!s.isCurrent && (
                          <button
                            title="Delete"
                            onClick={() => setDeleteId(s.id)}
                            className="h-7 w-7 flex items-center justify-center rounded-lg bg-red-100 text-red-500 hover:bg-red-200 transition-all"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit Dialog */}
      <Dialog open={formOpen} onOpenChange={(o) => !o && setFormOpen(false)}>
        <DialogContent className="sm:max-w-md p-0 overflow-hidden">
          <DialogHeader className="bg-blue-600 px-6 py-4">
            <DialogTitle className="text-white font-semibold flex items-center gap-2">
              <CalendarClock size={16} /> {editingId ? "Edit Session" : "New Session"}
            </DialogTitle>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <div>
              <label className="text-xs font-semibold text-gray-600 mb-1 block">Session Name *</label>
              <Input
                placeholder="e.g. 2026-27"
                value={form.name}
                onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                className="bg-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-gray-600 mb-1 block">Start Date</label>
                <Input type="date" value={form.startDate} onChange={e => setForm(p => ({ ...p, startDate: e.target.value }))} className="bg-white" />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-600 mb-1 block">End Date</label>
                <Input type="date" value={form.endDate} onChange={e => setForm(p => ({ ...p, endDate: e.target.value }))} className="bg-white" />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-600 mb-1 block">Session Status</label>
              <Select value={form.status} onValueChange={v => setForm(p => ({ ...p, status: v as "active" | "closed" }))}>
                <SelectTrigger className="bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="closed">Closed</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {!editingId && (
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.setAsCurrent}
                  onChange={e => setForm(p => ({ ...p, setAsCurrent: e.target.checked }))}
                  className="rounded"
                />
                <span className="text-sm text-gray-700">Set as Active Session</span>
              </label>
            )}
            <div className="flex justify-end gap-3 pt-1">
              <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
              <Button onClick={handleSave} disabled={saving} className="bg-blue-600 hover:bg-blue-700 text-white">
                {saving ? "Saving…" : editingId ? "Update" : "Create Session"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <Dialog open={!!deleteId} onOpenChange={o => !o && setDeleteId(null)}>
        <DialogContent className="sm:max-w-sm p-0 overflow-hidden">
          <DialogHeader className="bg-red-500 px-6 py-4">
            <DialogTitle className="text-white font-semibold">Delete Session</DialogTitle>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <p className="text-sm text-gray-600">Are you sure you want to delete this session? This cannot be undone.</p>
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setDeleteId(null)}>Cancel</Button>
              <Button onClick={handleDelete} className="bg-red-500 hover:bg-red-600 text-white">Delete</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
