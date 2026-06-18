import { useState, useEffect } from "react";
import { X, Trash2, MapPin, FileText, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

export interface CalendarEvent {
  id: string;
  schoolId: string;
  title: string;
  description: string | null;
  category: string;
  startDate: string;
  endDate: string;
  startTime: string | null;
  endTime: string | null;
  allDay: boolean;
  status: string;
  color: string | null;
  location: string | null;
  notes: string | null;
  classId: string | null;
  className: string | null;
  visibleToTeachers: boolean;
  visibleToStudents: boolean;
  visibleToParents: boolean;
  createdAt: string;
  updatedAt: string;
}

export const CATEGORIES = [
  { id: "academic", label: "Academic", color: "#3b82f6", bg: "#eff6ff" },
  { id: "examination", label: "Examination", color: "#f43f5e", bg: "#fff1f2" },
  { id: "holiday", label: "Holiday", color: "#10b981", bg: "#ecfdf5" },
  { id: "meeting", label: "Meeting", color: "#f59e0b", bg: "#fffbeb" },
  { id: "sports", label: "Sports", color: "#f97316", bg: "#fff7ed" },
  { id: "workshop", label: "Workshop / Seminar", color: "#a855f7", bg: "#faf5ff" },
  { id: "ptm", label: "PTM", color: "#14b8a6", bg: "#f0fdfa" },
  { id: "assembly", label: "Assembly", color: "#6366f1", bg: "#eef2ff" },
  { id: "general", label: "General", color: "#6b7280", bg: "#f9fafb" },
];

export const STATUSES = [
  { id: "scheduled", label: "Scheduled", color: "#3b82f6" },
  { id: "completed", label: "Completed", color: "#10b981" },
  { id: "cancelled", label: "Cancelled", color: "#ef4444" },
  { id: "postponed", label: "Postponed", color: "#f59e0b" },
];

export function getCategoryMeta(id: string) {
  return CATEGORIES.find(c => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];
}

export function getStatusMeta(id: string) {
  return STATUSES.find(s => s.id === id) ?? STATUSES[0];
}

type Form = {
  title: string;
  description: string;
  category: string;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  allDay: boolean;
  status: string;
  location: string;
  notes: string;
  visibleToTeachers: boolean;
  visibleToStudents: boolean;
  visibleToParents: boolean;
};

const EMPTY = (initialDate?: string): Form => ({
  title: "",
  description: "",
  category: "general",
  startDate: initialDate ?? new Date().toISOString().slice(0, 10),
  endDate: initialDate ?? new Date().toISOString().slice(0, 10),
  startTime: "",
  endTime: "",
  allDay: true,
  status: "scheduled",
  location: "",
  notes: "",
  visibleToTeachers: true,
  visibleToStudents: true,
  visibleToParents: true,
});

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSaved: (event: CalendarEvent) => void;
  onDeleted?: (id: string) => void;
  event?: CalendarEvent | null;
  initialDate?: string;
}

export default function EventDialog({ isOpen, onClose, onSaved, onDeleted, event, initialDate }: Props) {
  const { toast } = useToast();
  const [form, setForm] = useState<Form>(EMPTY(initialDate));
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (event) {
      setForm({
        title: event.title,
        description: event.description ?? "",
        category: event.category,
        startDate: event.startDate,
        endDate: event.endDate,
        startTime: event.startTime ?? "",
        endTime: event.endTime ?? "",
        allDay: event.allDay,
        status: event.status,
        location: event.location ?? "",
        notes: event.notes ?? "",
        visibleToTeachers: event.visibleToTeachers,
        visibleToStudents: event.visibleToStudents,
        visibleToParents: event.visibleToParents,
      });
    } else {
      setForm(EMPTY(initialDate));
    }
  }, [event, initialDate, isOpen]);

  const set = (key: keyof Form, val: any) => setForm(f => ({ ...f, [key]: val }));

  async function handleSave() {
    if (!form.title.trim()) { toast({ title: "Title is required", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const payload = {
        ...form,
        startTime: form.allDay ? null : (form.startTime || null),
        endTime: form.allDay ? null : (form.endTime || null),
        description: form.description || null,
        location: form.location || null,
        notes: form.notes || null,
      };
      const url = event ? `/api/calendar/events/${event.id}` : "/api/calendar/events";
      const method = event ? "PATCH" : "POST";
      const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (!r.ok) throw new Error(await r.text());
      const saved: CalendarEvent = await r.json();
      toast({ title: event ? "Event updated" : "Event created" });
      onSaved(saved);
      onClose();
    } catch (e: any) {
      toast({ title: "Save failed", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!event) return;
    if (!confirm("Delete this event?")) return;
    setDeleting(true);
    try {
      await fetch(`/api/calendar/events/${event.id}`, { method: "DELETE" });
      toast({ title: "Event deleted" });
      onDeleted?.(event.id);
      onClose();
    } catch (e: any) {
      toast({ title: "Delete failed", description: e.message, variant: "destructive" });
    } finally {
      setDeleting(false);
    }
  }

  if (!isOpen) return null;

  const cat = getCategoryMeta(form.category);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderLeft: `4px solid ${cat.color}` }}>
          <h2 className="text-base font-bold text-[#1e3a5f]">{event ? "Edit Event" : "New Event"}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
        </div>

        <div className="px-5 py-4 space-y-4">
          {/* Title */}
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Event Title *</label>
            <Input className="h-9" placeholder="e.g. Annual Sports Day" value={form.title} onChange={e => set("title", e.target.value)} />
          </div>

          {/* Category + Status */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Category</label>
              <select className="w-full border rounded-md h-9 px-2 text-sm bg-white focus:outline-none focus:ring-1 focus:ring-blue-400"
                value={form.category} onChange={e => set("category", e.target.value)}>
                {CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Status</label>
              <select className="w-full border rounded-md h-9 px-2 text-sm bg-white focus:outline-none focus:ring-1 focus:ring-blue-400"
                value={form.status} onChange={e => set("status", e.target.value)}>
                {STATUSES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </div>
          </div>

          {/* All Day Toggle */}
          <div className="flex items-center justify-between py-2 px-3 bg-gray-50 rounded-lg">
            <div>
              <p className="text-sm font-medium text-gray-700">All Day Event</p>
              <p className="text-xs text-gray-400">No specific time needed</p>
            </div>
            <button onClick={() => set("allDay", !form.allDay)}
              className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent transition-colors ${form.allDay ? "bg-[#1e3a5f]" : "bg-gray-300"}`}>
              <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transform transition-transform ${form.allDay ? "translate-x-4" : "translate-x-0"}`} />
            </button>
          </div>

          {/* Dates */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Start Date *</label>
              <Input type="date" className="h-9 text-sm" value={form.startDate} onChange={e => {
                set("startDate", e.target.value);
                if (e.target.value > form.endDate) set("endDate", e.target.value);
              }} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">End Date *</label>
              <Input type="date" className="h-9 text-sm" value={form.endDate} min={form.startDate} onChange={e => set("endDate", e.target.value)} />
            </div>
          </div>

          {/* Times (shown only when not all-day) */}
          {!form.allDay && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Start Time</label>
                <Input type="time" className="h-9 text-sm" value={form.startTime} onChange={e => set("startTime", e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">End Time</label>
                <Input type="time" className="h-9 text-sm" value={form.endTime} onChange={e => set("endTime", e.target.value)} />
              </div>
            </div>
          )}

          {/* Location */}
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1 flex items-center gap-1"><MapPin size={11} />Location</label>
            <Input className="h-9" placeholder="e.g. School Hall, Ground Floor" value={form.location} onChange={e => set("location", e.target.value)} />
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1 flex items-center gap-1"><FileText size={11} />Description</label>
            <textarea rows={2} className="w-full border rounded-md px-3 py-2 text-sm resize-none focus:outline-none focus:ring-1 focus:ring-blue-400"
              placeholder="Brief description of this event..."
              value={form.description} onChange={e => set("description", e.target.value)} />
          </div>

          {/* Visibility */}
          <div className="space-y-1">
            <p className="text-xs font-semibold text-gray-600 flex items-center gap-1"><Eye size={11} />Visible To</p>
            <div className="flex gap-3">
              {[
                { key: "visibleToTeachers", label: "Teachers" },
                { key: "visibleToStudents", label: "Students" },
                { key: "visibleToParents", label: "Parents" },
              ].map(({ key, label }) => (
                <label key={key} className="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" className="accent-[#1e3a5f]"
                    checked={form[key as keyof Form] as boolean}
                    onChange={e => set(key as keyof Form, e.target.checked)} />
                  <span className="text-xs text-gray-600">{label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-4 border-t bg-gray-50 rounded-b-xl">
          <div>
            {event && (
              <Button variant="ghost" size="sm" className="text-red-500 hover:text-red-700 hover:bg-red-50"
                disabled={deleting} onClick={handleDelete}>
                <Trash2 size={14} className="mr-1" />{deleting ? "Deleting…" : "Delete"}
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
            <Button size="sm" className="bg-[#1e3a5f] hover:bg-[#16304f] text-white" disabled={saving} onClick={handleSave}>
              {saving ? "Saving…" : event ? "Update Event" : "Create Event"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
