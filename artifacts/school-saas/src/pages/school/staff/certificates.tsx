import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useTheme } from "@/contexts/theme-context";
import { useToast } from "@/hooks/use-toast";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Award, Printer, History, FilePlus, Trash2, Search, RefreshCw,
  ShieldCheck, LogOut, Star, Briefcase, Plus, X, LayoutTemplate,
  Bold, Italic, Underline, AlignLeft, AlignCenter, AlignRight,
  Type, ChevronDown, FileText, UserCheck, Banknote, ClipboardList,
} from "lucide-react";

// ── Built-in certificate types (staff-specific) ──────────────────────────────
const BUILTIN_TYPES = [
  { value: "experience",   label: "Experience Certificate",  icon: Briefcase,     color: "bg-slate-100 text-slate-600",     builtin: true },
  { value: "appointment",  label: "Appointment Letter",      icon: FileText,      color: "bg-blue-100 text-blue-600",       builtin: true },
  { value: "relieving",    label: "Relieving Certificate",   icon: LogOut,        color: "bg-orange-100 text-orange-600",   builtin: true },
  { value: "character",    label: "Character Certificate",   icon: ShieldCheck,   color: "bg-emerald-100 text-emerald-600", builtin: true },
  { value: "service",      label: "Service Certificate",     icon: UserCheck,     color: "bg-violet-100 text-violet-600",   builtin: true },
  { value: "salary",       label: "Salary Certificate",      icon: Banknote,      color: "bg-green-100 text-greenald-600", builtin: true },
  { value: "noc",          label: "No Objection Certificate",icon: ClipboardList, color: "bg-cyan-100 text-cyan-600",       builtin: true },
  { value: "merit",        label: "Merit Certificate",       icon: Star,          color: "bg-amber-100 text-amber-600",     builtin: true },
];

const CUSTOM_COLORS = [
  "bg-purple-100 text-purple-600",
  "bg-pink-100 text-pink-600",
  "bg-cyan-100 text-cyan-600",
  "bg-lime-100 text-lime-600",
  "bg-teal-100 text-teal-600",
  "bg-indigo-100 text-indigo-600",
  "bg-fuchsia-100 text-fuchsia-600",
  "bg-sky-100 text-sky-600",
];

const DEFAULT_BODY: Record<string, (name: string, desig?: string, dept?: string) => string> = {
  experience:  (n, d, dept) => `This is to certify that <strong>${n}</strong>${d ? `, <em>${d}</em>` : ""}${dept ? ` in the <strong>${dept}</strong> department` : ""}, has been a valued member of our institution. During the tenure of service, <strong>${n}</strong> has demonstrated commendable skill, dedication, and professionalism.`,
  appointment: (n, d)       => `This is to formally confirm that <strong>${n}</strong> has been appointed to the position of <strong>${d ?? "Staff Member"}</strong> in our institution, effective from the date of joining, subject to the terms and conditions of employment.`,
  relieving:   (n, d)       => `This is to certify that <strong>${n}</strong>${d ? `, who served as <em>${d}</em>` : ""}, has been officially relieved from duties. We acknowledge and appreciate the valuable contribution made during the period of service.`,
  character:   (n)          => `This is to certify that <strong>${n}</strong> has been associated with this institution and has maintained excellent moral character and professional conduct throughout the period of service.`,
  service:     (n, d, dept) => `This is to certify that <strong>${n}</strong>${d ? `, <em>${d}</em>` : ""}${dept ? ` — ${dept}` : ""}, has rendered satisfactory service to this institution. The work, behaviour, and conduct during the period of service have been found to be good.`,
  salary:      (n, d)       => `This is to certify that <strong>${n}</strong>${d ? `, working as <em>${d}</em>` : ""}, is currently employed with our institution. This certificate is issued upon request and confirms the employment and salary details as per institutional records.`,
  noc:         (n)          => `This is to certify that the management of this institution has no objection if <strong>${n}</strong> applies for a position / visa / any other purpose as requested. This NOC is issued for official purposes only.`,
  merit:       (n)          => `This is to certify that <strong>${n}</strong> has demonstrated outstanding performance and exceptional dedication in the course of duty. This certificate is awarded in recognition of exemplary service and meritorious conduct.`,
};

const LAYOUTS = [
  { value: "classic",  label: "Classic",  desc: "Clean centered with thin border" },
  { value: "elegant",  label: "Elegant",  desc: "Decorative double border frame" },
  { value: "modern",   label: "Modern",   desc: "Color header band with logo" },
];

interface CertType {
  id?: string;
  value: string;
  label: string;
  color: string;
  builtin?: boolean;
}

interface IssuedCert {
  id: string;
  cert_no: string;
  type: string;
  body_text: string;
  issued_date: string;
  issued_by: string | null;
  staff_id: string;
  first_name: string;
  last_name: string;
  employee_id: string | null;
  designation: string | null;
  department: string | null;
  created_at: string;
}

interface StaffMember {
  id: string;
  firstName: string;
  lastName: string;
  employeeId?: string | null;
  designation?: string | null;
  department?: string | null;
  dateOfBirth?: string | null;
}

// ── Rich text toolbar ─────────────────────────────────────────────────────────
function RichToolbar({ onFormat }: { onFormat: (cmd: string, val?: string) => void }) {
  const sizes = ["12px","14px","16px","18px","20px","24px"];
  const [showSize, setShowSize] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-0.5 rounded-t-xl border border-b-0 border-slate-200 bg-slate-50 px-2 py-1.5">
      {[
        { cmd: "bold",      Icon: Bold,      title: "Bold" },
        { cmd: "italic",    Icon: Italic,    title: "Italic" },
        { cmd: "underline", Icon: Underline, title: "Underline" },
      ].map(({ cmd, Icon, title }) => (
        <button key={cmd} type="button" title={title}
          onMouseDown={(e) => { e.preventDefault(); onFormat(cmd); }}
          className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-200 transition-all"
        >
          <Icon size={13} />
        </button>
      ))}
      <div className="w-px h-5 bg-slate-200 mx-1" />
      {[
        { cmd: "justifyLeft",   Icon: AlignLeft,   title: "Left" },
        { cmd: "justifyCenter", Icon: AlignCenter, title: "Center" },
        { cmd: "justifyRight",  Icon: AlignRight,  title: "Right" },
      ].map(({ cmd, Icon, title }) => (
        <button key={cmd} type="button" title={title}
          onMouseDown={(e) => { e.preventDefault(); onFormat(cmd); }}
          className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-200 transition-all"
        >
          <Icon size={13} />
        </button>
      ))}
      <div className="w-px h-5 bg-slate-200 mx-1" />
      <div className="relative">
        <button type="button"
          onMouseDown={(e) => { e.preventDefault(); setShowSize((s) => !s); }}
          className="flex items-center gap-1 h-7 rounded-lg px-2 text-xs text-slate-600 hover:bg-slate-200 transition-all"
        >
          <Type size={12} /> Size <ChevronDown size={10} />
        </button>
        {showSize && (
          <div className="absolute top-8 left-0 z-50 rounded-xl border border-slate-200 bg-white shadow-lg py-1 min-w-20">
            {sizes.map((s) => (
              <button key={s} type="button"
                onMouseDown={(e) => { e.preventDefault(); onFormat("fontSize", s); setShowSize(false); }}
                className="w-full text-left px-3 py-1 text-xs hover:bg-slate-50 transition-colors"
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Toggle row helper ─────────────────────────────────────────────────────────
function ToggleRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between py-1.5">
      <span className="text-xs text-slate-600 font-medium">{label}</span>
      <button type="button" onClick={() => onChange(!value)}
        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${value ? "bg-slate-800" : "bg-slate-200"}`}
      >
        <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${value ? "translate-x-4" : "translate-x-0"}`} />
      </button>
    </div>
  );
}

// ── Cert toggles ──────────────────────────────────────────────────────────────
interface CertToggles {
  showLogo: boolean;
  showInfoTable: boolean;
  showSignatures: boolean;
  showCertNo: boolean;
  showDateIssued: boolean;
  showLetterhead: boolean;
  letterheadHeight: number;
}

// ── Certificate preview ───────────────────────────────────────────────────────
function CertPreview({
  layout, typeLabel, typeColor, TypeIcon,
  staff, bodyHtml, issuedBy, schoolLogo, toggles, certNo, onHeightChange,
}: {
  layout: string;
  typeLabel: string;
  typeColor: string;
  TypeIcon: React.ElementType;
  staff: StaffMember;
  bodyHtml: string;
  issuedBy: string;
  schoolLogo?: string;
  toggles: CertToggles;
  certNo?: string;
  onHeightChange?: (h: number) => void;
}) {
  const today = new Date().toLocaleDateString();
  const dragStartY = useRef<number | null>(null);
  const dragStartH = useRef<number>(toggles.letterheadHeight);

  const handleDragStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    dragStartY.current = e.clientY;
    dragStartH.current = toggles.letterheadHeight;
    const onMove = (ev: MouseEvent) => {
      if (dragStartY.current === null) return;
      const delta = ev.clientY - dragStartY.current;
      const next = Math.min(300, Math.max(40, dragStartH.current + delta));
      onHeightChange?.(next);
    };
    const onUp = () => {
      dragStartY.current = null;
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
    };
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
  }, [toggles.letterheadHeight, onHeightChange]);

  const infoGrid = toggles.showInfoTable ? (
    <div className="mx-auto grid max-w-md grid-cols-2 gap-x-8 gap-y-2 text-left text-sm">
      <span className="text-muted-foreground">Staff Name</span>
      <span className="font-semibold">{staff.firstName} {staff.lastName}</span>
      {staff.employeeId && <><span className="text-muted-foreground">Employee ID</span><span className="font-semibold">{staff.employeeId}</span></>}
      {staff.designation && <><span className="text-muted-foreground">Designation</span><span className="font-semibold">{staff.designation}</span></>}
      {staff.department && <><span className="text-muted-foreground">Department</span><span className="font-semibold">{staff.department}</span></>}
      {toggles.showDateIssued && <><span className="text-muted-foreground">Date Issued</span><span className="font-semibold">{today}</span></>}
      {issuedBy && <><span className="text-muted-foreground">Issued By</span><span className="font-semibold">{issuedBy}</span></>}
    </div>
  ) : null;

  const sigs = toggles.showSignatures ? (
    <div className="flex justify-between pt-12 text-sm">
      <div className="border-t border-slate-400 pt-2 w-36 text-center">HR Manager</div>
      {issuedBy && <div className="border-t border-slate-400 pt-2 w-36 text-center">{issuedBy}</div>}
      <div className="border-t border-slate-400 pt-2 w-36 text-center">Principal</div>
    </div>
  ) : null;

  const certNoRow = toggles.showCertNo && certNo ? (
    <p className="text-[11px] text-slate-400 font-mono">{certNo}</p>
  ) : null;

  const letterheadSpace = toggles.showLetterhead ? (
    <div style={{ height: toggles.letterheadHeight }} className="relative w-full flex items-center justify-center print:border-none">
      <span className="text-[11px] text-slate-300 select-none print:hidden">
        Letterhead space — {Math.round(toggles.letterheadHeight)}px
      </span>
      <div onMouseDown={handleDragStart}
        className="print:hidden absolute bottom-0 left-0 right-0 flex flex-col items-center gap-0.5 pb-1 cursor-row-resize group"
      >
        <div className="flex gap-0.5">
          {[0,1,2,3,4].map((i) => (
            <div key={i} className="h-1 w-1 rounded-full bg-slate-300 group-hover:bg-slate-500 transition-colors" />
          ))}
        </div>
        <div className="h-px w-full bg-dashed border-t border-dashed border-slate-300 group-hover:border-slate-500 transition-colors" />
      </div>
    </div>
  ) : null;

  if (layout === "modern") {
    const bgClass = typeColor.split(" ")[0].replace("100", "600");
    return (
      <div className="rounded-2xl overflow-hidden border border-slate-200 shadow-sm bg-white">
        {letterheadSpace}
        <div className={`${bgClass} px-12 py-8 flex items-center gap-6`}>
          {toggles.showLogo && schoolLogo && <img src={schoolLogo} alt="logo" className="h-16 w-16 object-contain bg-white/20 rounded-xl p-1" />}
          <div>
            <p className="text-white/80 text-xs uppercase tracking-widest font-semibold">Certificate of</p>
            <h2 className="text-white text-2xl font-bold uppercase tracking-wide">{typeLabel}</h2>
            {certNoRow && <p className="text-white/60 text-[11px] font-mono mt-0.5">{certNo}</p>}
          </div>
        </div>
        <div className="space-y-6 px-12 py-10 text-center">
          <p className="text-lg leading-relaxed text-slate-700" dangerouslySetInnerHTML={{ __html: bodyHtml }} />
          {infoGrid && <><div className="h-px bg-border" />{infoGrid}</>}
          {sigs}
        </div>
      </div>
    );
  }

  if (layout === "elegant") {
    return (
      <div className="relative rounded-2xl border-4 border-double border-slate-400 bg-white shadow-sm">
        <div className="absolute inset-2 rounded-xl border border-slate-300 pointer-events-none" />
        {letterheadSpace}
        <div className="space-y-8 p-14 text-center">
          {toggles.showLogo && schoolLogo && <div className="flex justify-center"><img src={schoolLogo} alt="logo" className="h-20 w-20 object-contain" /></div>}
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-[0.3em] text-slate-400 font-semibold">This is to certify</p>
            <div className="flex items-center justify-center gap-2">
              <h2 className="text-2xl font-bold uppercase tracking-widest">{typeLabel}</h2>
            </div>
            {certNoRow}
          </div>
          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-slate-300" />
            <div className={`flex h-8 w-8 items-center justify-center rounded-full ${typeColor}`}><TypeIcon size={15} /></div>
            <div className="flex-1 h-px bg-slate-300" />
          </div>
          <p className="text-lg leading-relaxed text-slate-700 italic" dangerouslySetInnerHTML={{ __html: bodyHtml }} />
          {infoGrid && <><div className="h-px bg-border" />{infoGrid}</>}
          {sigs}
        </div>
      </div>
    );
  }

  // Classic
  return (
    <div className="rounded-2xl border-2 border-slate-200 bg-white shadow-sm">
      {letterheadSpace}
      <div className="space-y-8 p-12 text-center">
        {toggles.showLogo && schoolLogo && <div className="flex justify-center"><img src={schoolLogo} alt="logo" className="h-20 w-20 object-contain" /></div>}
        <div className="flex flex-col items-center gap-1">
          <div className="flex items-center justify-center gap-2">
            <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${typeColor}`}><TypeIcon size={16} /></div>
            <h2 className="text-2xl font-bold uppercase tracking-wide">{typeLabel}</h2>
          </div>
          {certNoRow}
        </div>
        <div className="h-px bg-border" />
        <p className="text-lg leading-relaxed text-slate-700" dangerouslySetInnerHTML={{ __html: bodyHtml }} />
        {infoGrid && <><div className="h-px bg-border" />{infoGrid}</>}
        {sigs}
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function StaffCertificatesPage() {
  const { toast } = useToast();
  const { logoUrl: schoolLogo } = useTheme();
  const [tab, setTab] = useState<"generate" | "history">("generate");

  // Staff list
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [staffLoading, setStaffLoading] = useState(true);

  useEffect(() => {
    fetch("/api/staff")
      .then((r) => r.json())
      .then((rows: any[]) => {
        setStaffList(rows.map((s) => ({
          id: s.id,
          firstName: s.firstName,
          lastName: s.lastName,
          employeeId: s.employeeId,
          designation: s.designation,
          department: s.department,
          dateOfBirth: s.dateOfBirth,
        })));
      })
      .catch(() => {})
      .finally(() => setStaffLoading(false));
  }, []);

  // Custom types
  const [customTypes, setCustomTypes] = useState<CertType[]>([]);
  const [showTypeManager, setShowTypeManager] = useState(false);
  const [newTypeLabel, setNewTypeLabel] = useState("");
  const [newTypeColor, setNewTypeColor] = useState(CUSTOM_COLORS[0]);
  const [addingType, setAddingType] = useState(false);

  // Generate
  const [staffId, setStaffId] = useState("");
  const [type, setType] = useState("experience");
  const [bodyHtml, setBodyHtml] = useState("");
  const [issuedBy, setIssuedBy] = useState("");
  const [issuing, setIssuing] = useState(false);
  const [layout, setLayout] = useState("classic");
  const editorRef = useRef<HTMLDivElement>(null);

  // Print toggles
  const [toggles, setToggles] = useState<CertToggles>({
    showLogo: true,
    showInfoTable: true,
    showSignatures: true,
    showCertNo: false,
    showDateIssued: true,
    showLetterhead: false,
    letterheadHeight: 100,
  });
  const setToggle = (k: keyof CertToggles) => (v: boolean) => setToggles((t) => ({ ...t, [k]: v }));

  // Auto cert number
  const [previewCertNo, setPreviewCertNo] = useState<string>("");
  const fetchNextCertNo = useCallback(async () => {
    try {
      const res = await fetch("/api/staff-certificates/next-number");
      if (res.ok) { const { certNo } = await res.json(); setPreviewCertNo(certNo); }
    } catch { /* silent */ }
  }, []);

  useEffect(() => { if (toggles.showCertNo) fetchNextCertNo(); }, [toggles.showCertNo, fetchNextCertNo]);

  // History
  const [certs, setCerts] = useState<IssuedCert[]>([]);
  const [certsLoading, setCertsLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [revokeId, setRevokeId] = useState<string | null>(null);

  const allTypes: CertType[] = useMemo(() => [
    ...BUILTIN_TYPES,
    ...customTypes,
  ], [customTypes]);

  const typeInfo = useMemo(() => allTypes.find((t) => t.value === type) ?? allTypes[0], [allTypes, type]);
  const TypeIcon = (typeInfo as any).icon ?? Award;
  const staff = staffList.find((s) => s.id === staffId);

  // Fetch custom types
  const fetchTypes = useCallback(async () => {
    const res = await fetch("/api/staff-certificate-types");
    if (res.ok) {
      const rows = await res.json();
      setCustomTypes(rows.map((r: any) => ({ id: r.id, value: r.value, label: r.label, color: r.color })));
    }
  }, []);

  useEffect(() => { fetchTypes(); }, [fetchTypes]);

  // Auto-fill body when staff/type changes
  useEffect(() => {
    if (staff) {
      const name = `${staff.firstName} ${staff.lastName}`;
      const html = DEFAULT_BODY[type]?.(name, staff.designation ?? undefined, staff.department ?? undefined)
        ?? `This is to certify that <strong>${name}</strong> is hereby awarded this certificate by this institution.`;
      setBodyHtml(html);
      if (editorRef.current) editorRef.current.innerHTML = html;
    }
  }, [staffId, type]);

  // Rich text format
  const format = useCallback((cmd: string, val?: string) => {
    editorRef.current?.focus();
    if (cmd === "fontSize" && val) {
      document.execCommand("styleWithCSS", false, "true");
      document.execCommand("fontSize", false, "7");
      const fontEls = editorRef.current?.querySelectorAll('font[size="7"]');
      fontEls?.forEach((el) => {
        (el as HTMLElement).removeAttribute("size");
        (el as HTMLElement).style.fontSize = val;
      });
    } else {
      document.execCommand(cmd, false);
    }
    setBodyHtml(editorRef.current?.innerHTML ?? "");
  }, []);

  // Fetch history
  const fetchCerts = useCallback(async () => {
    setCertsLoading(true);
    try {
      const res = await fetch("/api/staff-certificates");
      if (res.ok) setCerts(await res.json());
    } finally { setCertsLoading(false); }
  }, []);

  useEffect(() => { if (tab === "history") fetchCerts(); }, [tab, fetchCerts]);

  const issue = async () => {
    if (!staff || !bodyHtml.trim()) return;
    setIssuing(true);
    try {
      const res = await fetch("/api/staff-certificates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId, type, bodyText: bodyHtml, issuedBy: issuedBy.trim() || null }),
      });
      if (!res.ok) throw new Error(await res.text());
      const cert: IssuedCert = await res.json();
      toast({ title: `Certificate issued — ${cert.cert_no}` });
      fetchNextCertNo();
      setTimeout(() => window.print(), 300);
    } catch {
      toast({ title: "Failed to issue certificate.", variant: "destructive" });
    } finally { setIssuing(false); }
  };

  const addType = async () => {
    if (!newTypeLabel.trim()) return;
    setAddingType(true);
    try {
      const res = await fetch("/api/staff-certificate-types", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: newTypeLabel.trim(), color: newTypeColor }),
      });
      if (!res.ok) throw new Error();
      const row = await res.json();
      setCustomTypes((prev) => [...prev, { id: row.id, value: row.value, label: row.label, color: row.color }]);
      setNewTypeLabel("");
      toast({ title: "Certificate type added." });
    } catch {
      toast({ title: "Failed to add type.", variant: "destructive" });
    } finally { setAddingType(false); }
  };

  const deleteType = async (id: string) => {
    await fetch(`/api/staff-certificate-types/${id}`, { method: "DELETE" });
    setCustomTypes((prev) => prev.filter((t) => t.id !== id));
    toast({ title: "Type deleted." });
  };

  const revoke = async (id: string) => {
    try {
      await fetch(`/api/staff-certificates/${id}`, { method: "DELETE" });
      setCerts((c) => c.filter((x) => x.id !== id));
      toast({ title: "Certificate revoked." });
    } catch {
      toast({ title: "Failed to revoke.", variant: "destructive" });
    } finally { setRevokeId(null); }
  };

  const filteredCerts = useMemo(() => {
    let list = certs;
    if (filterType !== "all") list = list.filter((c) => c.type === filterType);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((c) =>
        `${c.first_name} ${c.last_name}`.toLowerCase().includes(q) ||
        c.cert_no.toLowerCase().includes(q) ||
        (c.employee_id ?? "").toLowerCase().includes(q),
      );
    }
    return list;
  }, [certs, filterType, search]);

  if (staffLoading) return <Skeleton className="h-96" />;

  return (
    <div className="space-y-6">
      <style>{`
        @media print {
          @page { size: A4; margin: 15mm; }
          body * { visibility: hidden !important; }
          #cert-print-area, #cert-print-area * { visibility: visible !important; }
          #cert-print-area {
            position: fixed !important;
            inset: 0 !important;
            padding: 0 !important;
            margin: 0 !important;
            width: 100% !important;
            background: white !important;
          }
          #cert-print-area > * {
            border-radius: 0 !important;
            box-shadow: none !important;
            border: none !important;
          }
        }
      `}</style>

      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Staff Certificates</h1>
          <p className="text-muted-foreground">Generate, customise and manage official staff certificates</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setTab("generate")}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all ${tab === "generate" ? "bg-slate-900 text-white shadow" : "border border-slate-200 text-slate-600 hover:bg-slate-50"}`}
          >
            <FilePlus size={15} /> Generate
          </button>
          <button
            onClick={() => setTab("history")}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all ${tab === "history" ? "bg-slate-900 text-white shadow" : "border border-slate-200 text-slate-600 hover:bg-slate-50"}`}
          >
            <History size={15} /> Issued Certificates
          </button>
        </div>
      </div>

      {/* ── GENERATE TAB ── */}
      {tab === "generate" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[360px_1fr] print:block">
          {/* Controls panel */}
          <div className="print:hidden space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">

            {/* Certificate type */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <Label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Certificate Type</Label>
                <button
                  onClick={() => setShowTypeManager(true)}
                  className="flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 transition-colors"
                >
                  <LayoutTemplate size={12} /> Manage Types
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5 max-h-52 overflow-y-auto pr-0.5">
                {allTypes.map((t) => {
                  const Icon = (t as any).icon ?? Award;
                  return (
                    <button
                      key={t.value}
                      onClick={() => setType(t.value)}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-all ${type === t.value ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 text-slate-600 hover:border-slate-400 hover:bg-slate-50"}`}
                    >
                      <Icon size={13} className="shrink-0" />
                      <span className="leading-tight truncate">{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Layout picker */}
            <div>
              <Label className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2 block">Page Layout</Label>
              <div className="grid grid-cols-3 gap-2">
                {LAYOUTS.map((l) => (
                  <button
                    key={l.value}
                    onClick={() => setLayout(l.value)}
                    className={`rounded-xl border p-2.5 text-center transition-all ${layout === l.value ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 text-slate-600 hover:border-slate-400"}`}
                  >
                    <p className="text-xs font-bold">{l.label}</p>
                    <p className={`text-[10px] mt-0.5 leading-tight ${layout === l.value ? "text-white/70" : "text-slate-400"}`}>{l.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Staff member */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Staff Member</Label>
              <Select value={staffId} onValueChange={setStaffId}>
                <SelectTrigger className="rounded-xl border-slate-200">
                  <SelectValue placeholder="Select staff member" />
                </SelectTrigger>
                <SelectContent>
                  {staffList.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.firstName} {s.lastName}{s.employeeId ? ` (${s.employeeId})` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Issued by */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Issued By (optional)</Label>
              <Input
                value={issuedBy}
                onChange={(e) => setIssuedBy(e.target.value)}
                placeholder="Principal / Admin name"
                className="rounded-xl border-slate-200 text-sm"
              />
            </div>

            {/* Rich text editor */}
            <div className="space-y-0">
              <Label className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1.5 block">Certificate Body</Label>
              <RichToolbar onFormat={format} />
              <div
                ref={editorRef}
                contentEditable
                suppressContentEditableWarning
                onInput={() => setBodyHtml(editorRef.current?.innerHTML ?? "")}
                className="min-h-[120px] rounded-b-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300"
                style={{ lineHeight: "1.7" }}
                dangerouslySetInnerHTML={{ __html: bodyHtml }}
              />
              <p className="text-[11px] text-slate-400 mt-1">Select text and use toolbar to format.</p>
            </div>

            {/* Print options toggles */}
            <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2">
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide mb-1">Print Options</p>
              <ToggleRow label="School Logo"       value={toggles.showLogo}       onChange={setToggle("showLogo")} />
              <ToggleRow label="Staff Info Table"  value={toggles.showInfoTable}  onChange={setToggle("showInfoTable")} />
              <ToggleRow label="Date Issued"       value={toggles.showDateIssued} onChange={setToggle("showDateIssued")} />
              <ToggleRow label="Signature Lines"   value={toggles.showSignatures} onChange={setToggle("showSignatures")} />
              <ToggleRow label="Certificate Number" value={toggles.showCertNo}   onChange={setToggle("showCertNo")} />
              <ToggleRow label="Letterhead Space"  value={toggles.showLetterhead} onChange={setToggle("showLetterhead")} />
              {toggles.showLetterhead && (
                <div className="flex items-center gap-2 py-1.5 pl-1">
                  <span className="text-xs text-slate-400 flex-1">Height (px)</span>
                  <input
                    type="number" min={40} max={300} step={10}
                    value={toggles.letterheadHeight}
                    onChange={(e) => setToggles((t) => ({ ...t, letterheadHeight: Number(e.target.value) || 100 }))}
                    className="w-20 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-right focus:outline-none focus:ring-1 focus:ring-slate-300"
                  />
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex gap-2 pt-1">
              <Button
                className="flex-1 rounded-xl gap-2"
                disabled={!staff || !bodyHtml.trim() || issuing}
                onClick={issue}
              >
                {issuing ? <RefreshCw size={14} className="animate-spin" /> : <Award size={14} />}
                Issue & Print
              </Button>
              <Button
                variant="outline"
                className="rounded-xl gap-2"
                disabled={!staff}
                onClick={() => window.print()}
                title="Preview print"
              >
                <Printer size={14} />
              </Button>
            </div>
          </div>

          {/* Preview */}
          <div id="cert-print-area">
            {staff ? (
              <CertPreview
                layout={layout}
                typeLabel={typeInfo.label}
                typeColor={typeInfo.color}
                TypeIcon={TypeIcon}
                staff={staff}
                bodyHtml={bodyHtml}
                issuedBy={issuedBy}
                schoolLogo={schoolLogo}
                toggles={toggles}
                certNo={toggles.showCertNo ? (previewCertNo || "…") : undefined}
                onHeightChange={(h) => setToggles((t) => ({ ...t, letterheadHeight: Math.round(h) }))}
              />
            ) : (
              <div className="flex items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 py-24 text-center text-muted-foreground">
                <div className="space-y-2">
                  <Award size={32} className="mx-auto text-slate-300" />
                  <p className="text-sm font-medium">Select a staff member to preview the certificate</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── HISTORY TAB ── */}
      {tab === "history" && (
        <div className="print:hidden space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-48">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, cert no or employee ID…"
                className="pl-9 rounded-xl border-slate-200 text-sm"
              />
            </div>
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="w-52 rounded-xl border-slate-200 text-sm">
                <SelectValue placeholder="All types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                {allTypes.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <button
              onClick={fetchCerts}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 transition-all"
            >
              <RefreshCw size={13} /> Refresh
            </button>
          </div>

          {certsLoading ? (
            <Skeleton className="h-64" />
          ) : filteredCerts.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 py-16 text-muted-foreground">
              <History size={28} className="mb-2 text-slate-300" />
              <p className="text-sm font-medium">No certificates issued yet</p>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Cert No</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Staff Member</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Type</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Issued Date</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Issued By</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCerts.map((cert) => {
                    const t = allTypes.find((x) => x.value === cert.type);
                    const Icon = (t as any)?.icon ?? Award;
                    return (
                      <tr key={cert.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-4 py-3">
                          <span className="font-mono text-xs font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-lg">
                            {cert.cert_no}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-800">{cert.first_name} {cert.last_name}</p>
                          <p className="text-xs text-slate-400">{cert.designation ?? cert.employee_id ?? "—"}</p>
                        </td>
                        <td className="px-4 py-3">
                          <div className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold ${t?.color ?? "bg-slate-100 text-slate-600"}`}>
                            <Icon size={11} />
                            {t?.label ?? cert.type}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-600">{new Date(cert.issued_date).toLocaleDateString()}</td>
                        <td className="px-4 py-3 text-slate-500 text-xs">{cert.issued_by ?? "—"}</td>
                        <td className="px-4 py-3">
                          <button
                            onClick={() => setRevokeId(cert.id)}
                            className="h-7 w-7 rounded-lg bg-red-100 text-red-600 hover:bg-red-200 transition-all flex items-center justify-center"
                          >
                            <Trash2 size={13} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── TYPE MANAGER DIALOG ── */}
      <Dialog open={showTypeManager} onOpenChange={setShowTypeManager}>
        <DialogContent className="rounded-2xl max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">Manage Certificate Types</DialogTitle>
          </DialogHeader>

          <div className="space-y-2 max-h-48 overflow-y-auto">
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">Built-in</p>
            {BUILTIN_TYPES.map((t) => {
              const Icon = t.icon;
              return (
                <div key={t.value} className="flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-2">
                  <div className={`flex h-7 w-7 items-center justify-center rounded-lg ${t.color}`}><Icon size={13} /></div>
                  <span className="flex-1 text-sm font-medium text-slate-700">{t.label}</span>
                  <span className="text-[11px] text-slate-400 bg-slate-100 rounded-md px-1.5 py-0.5">default</span>
                </div>
              );
            })}
            {customTypes.length > 0 && (
              <>
                <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide pt-1">Custom</p>
                {customTypes.map((t) => (
                  <div key={t.value} className="flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-2">
                    <div className={`flex h-7 w-7 items-center justify-center rounded-lg ${t.color}`}><Award size={13} /></div>
                    <span className="flex-1 text-sm font-medium text-slate-700">{t.label}</span>
                    <button
                      onClick={() => t.id && deleteType(t.id)}
                      className="h-6 w-6 rounded-lg bg-red-100 text-red-600 hover:bg-red-200 flex items-center justify-center transition-all"
                    >
                      <X size={11} />
                    </button>
                  </div>
                ))}
              </>
            )}
          </div>

          <div className="space-y-3 border-t border-slate-100 pt-4">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Add New Type</p>
            <Input
              value={newTypeLabel}
              onChange={(e) => setNewTypeLabel(e.target.value)}
              placeholder="e.g. Training Completion"
              className="rounded-xl border-slate-200 text-sm"
              onKeyDown={(e) => e.key === "Enter" && addType()}
            />
            <div>
              <p className="text-[11px] text-slate-400 mb-1.5">Badge colour</p>
              <div className="flex gap-2 flex-wrap">
                {CUSTOM_COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => setNewTypeColor(c)}
                    className={`h-6 w-6 rounded-full border-2 transition-all ${c.split(" ")[0]} ${newTypeColor === c ? "border-slate-800 scale-110" : "border-transparent"}`}
                  />
                ))}
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <button onClick={() => setShowTypeManager(false)} className="px-4 py-2 rounded-xl text-sm font-semibold border border-slate-200 text-slate-600 hover:bg-slate-50 transition-all">
              Close
            </button>
            <Button onClick={addType} disabled={!newTypeLabel.trim() || addingType} className="rounded-xl gap-2">
              <Plus size={14} /> Add Type
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Revoke confirm */}
      <AlertDialog open={!!revokeId} onOpenChange={(o) => !o && setRevokeId(null)}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke Certificate?</AlertDialogTitle>
            <AlertDialogDescription>This will permanently delete the certificate record. This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="rounded-xl bg-red-600 hover:bg-red-700"
              onClick={() => revokeId && revoke(revokeId)}
            >
              Revoke
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
