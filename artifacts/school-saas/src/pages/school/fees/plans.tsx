import { useState, useMemo, useCallback, useRef } from "react";
import {
  useListClasses,
  useListFeeStructures,
  useListFeeHeads,
  getListFeeStructuresQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { ChevronUp, ChevronDown, BookOpen, Search } from "lucide-react";

/* ─── helpers ────────────────────────────────────────────────── */

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

async function apiFetch(path: string, opts?: RequestInit) {
  const r = await fetch(`${BASE}/api${path}`, {
    headers: { "Content-Type": "application/json" },
    ...opts,
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

function fmtInput(val: string) {
  const n = parseFloat(val.replace(/,/g, ""));
  if (isNaN(n)) return val;
  return n.toLocaleString("en-PK", { minimumFractionDigits: 0 });
}

/* ─── ClassFeeRow ────────────────────────────────────────────── */

function ClassFeeRow({
  idx,
  cls,
  heads,
  structures,
  onUpdated,
}: {
  idx: number;
  cls: { id: string; name: string; section?: string | null; gradeLevel?: string | null };
  heads: { id: string; name: string; isActive?: boolean }[];
  structures: { id: string; classId: string | null; feeHeadId: string | null; amount: number; name: string }[];
  onUpdated: () => void;
}) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState<Record<string, boolean>>({});
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const activeHeads = useMemo(() => heads.filter((h) => h.isActive !== false), [heads]);

  const [amounts, setAmounts] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const h of heads) {
      const s = structures.find((s) => s.classId === cls.id && s.feeHeadId === h.id);
      init[h.id] = s ? String(s.amount) : "";
    }
    return init;
  });

  const saveHead = useCallback(async (headId: string, rawValue: string) => {
    const raw = rawValue.replace(/,/g, "").trim();
    const amt = raw ? parseFloat(raw) : null;
    if (amt == null || isNaN(amt)) return;
    const head = heads.find((h) => h.id === headId);
    if (!head) return;
    const existing = structures.find((s) => s.classId === cls.id && s.feeHeadId === headId);
    setSaving((p) => ({ ...p, [headId]: true }));
    try {
      if (existing) {
        await apiFetch(`/fee-structures/${existing.id}`, {
          method: "PUT",
          body: JSON.stringify({ amount: amt }),
        });
      } else {
        await apiFetch("/fee-structures", {
          method: "POST",
          body: JSON.stringify({ name: head.name, classId: cls.id, feeHeadId: headId, amount: amt }),
        });
      }
      onUpdated();
    } catch {
      toast({ title: "Failed to save", variant: "destructive" });
    } finally {
      setSaving((p) => ({ ...p, [headId]: false }));
    }
  }, [heads, structures, cls.id, onUpdated, toast]);

  const handleChange = (headId: string, value: string) => {
    setAmounts((p) => ({ ...p, [headId]: value }));
    clearTimeout(timers.current[headId]);
    timers.current[headId] = setTimeout(() => saveHead(headId, value), 800);
  };

  return (
    <div className="bg-white border border-gray-200 rounded-lg overflow-hidden shadow-sm">
      {/* Row header */}
      <div
        className="flex items-center gap-3 px-4 py-3 bg-gray-50 border-b border-gray-200 cursor-pointer select-none"
        onClick={() => setOpen((p) => !p)}
      >
        <span className="w-7 h-7 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center shrink-0">
          {idx}
        </span>
        <span className="flex-1 font-semibold text-blue-600 text-sm min-w-0 truncate">
          {cls.name}
        </span>
        {cls.section && (
          <span className="border border-gray-300 rounded px-3 py-0.5 text-xs text-gray-600 bg-white shrink-0">
            {cls.section}
          </span>
        )}
        <span className="text-gray-400 shrink-0">
          {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </span>
      </div>

      {/* Expanded fee head grid */}
      {open && (
        <div className="bg-[#edf4fb] px-5 py-5">
          {activeHeads.length === 0 ? (
            <p className="text-sm text-gray-500 text-center py-4">No active fee heads configured.</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {activeHeads.map((h) => (
                <div key={h.id} className="space-y-1.5">
                  <label className="text-xs font-semibold text-gray-700 flex items-center gap-1.5">
                    {h.name}
                    {saving[h.id] && (
                      <span className="text-[10px] text-sky-500 font-normal">saving…</span>
                    )}
                  </label>
                  <Input
                    value={amounts[h.id] ?? ""}
                    onChange={(e) => handleChange(h.id, e.target.value)}
                    placeholder="0"
                    className="bg-white border-gray-300 text-sm h-9"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ─── Main Page ──────────────────────────────────────────────── */

export default function ClassFeeePlansPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");

  const { data: classes = [], isLoading: loadingClasses } = useListClasses();
  const { data: structures = [], isLoading: loadingStructures } = useListFeeStructures({});
  const { data: heads = [], isLoading: loadingHeads } = useListFeeHeads({});

  const isLoading = loadingClasses || loadingStructures || loadingHeads;

  const filtered = useMemo(() => {
    if (!search.trim()) return classes;
    const q = search.toLowerCase();
    return classes.filter((c) =>
      `${c.name} ${c.section ?? ""} ${c.gradeLevel ?? ""}`.toLowerCase().includes(q)
    );
  }, [classes, search]);

  const handleUpdated = useCallback(() => {
    qc.invalidateQueries({ queryKey: getListFeeStructuresQueryKey() });
  }, [qc]);

  return (
    <div className="space-y-5 pb-10">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-blue-600" /> Class-wise Fee Plans
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Set fee amounts per class for each fee head
          </p>
        </div>
        {/* Search */}
        <div className="relative w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input
            placeholder="Search class…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-9 text-sm"
          />
        </div>
      </div>

      {/* List */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <BookOpen className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm">No classes found</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((cls, i) => (
            <ClassFeeRow
              key={cls.id}
              idx={i + 1}
              cls={cls}
              heads={heads}
              structures={structures as any}
              onUpdated={handleUpdated}
            />
          ))}
        </div>
      )}
    </div>
  );
}
