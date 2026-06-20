import { useState, useEffect, useMemo, useCallback } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useListClasses, getListClassesQueryKey,
  useListSections, getListSectionsQueryKey,
  useListStudents, getListStudentsQueryKey,
} from "@workspace/api-client-react";
import { Save, CheckCircle, Info, ChevronDown, ChevronRight, Loader2 } from "lucide-react";

const AREAS = [
  { key: "practical_life", label: "Practical Life",   color: "text-orange-700", bg: "bg-orange-50 border-orange-200" },
  { key: "sensorial",      label: "Sensorial",        color: "text-purple-700", bg: "bg-purple-50 border-purple-200" },
  { key: "language",       label: "Language",         color: "text-blue-700",   bg: "bg-blue-50 border-blue-200" },
  { key: "mathematics",    label: "Mathematics",      color: "text-green-700",  bg: "bg-green-50 border-green-200" },
  { key: "cultural",       label: "Cultural Studies", color: "text-rose-700",   bg: "bg-rose-50 border-rose-200" },
];

const RATINGS = [
  { value: "not_introduced", label: "Not Introduced", short: "NI", color: "bg-gray-100 text-gray-500 border-gray-200" },
  { value: "introduced",     label: "Introduced",     short: "I",  color: "bg-yellow-100 text-yellow-700 border-yellow-300" },
  { value: "practiced",      label: "Practiced",      short: "P",  color: "bg-blue-100 text-blue-700 border-blue-300" },
  { value: "mastered",       label: "Mastered",       short: "M",  color: "bg-green-100 text-green-700 border-green-300" },
];

type Skill = { id: string; name: string; area: string; displayOrder: number };

function RatingButton({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const idx = RATINGS.findIndex(r => r.value === value);
  const current = RATINGS[idx >= 0 ? idx : 0];
  const next = RATINGS[(idx + 1) % RATINGS.length];
  return (
    <button
      onClick={() => onChange(next.value)}
      title={`${current.label} — click to advance`}
      className={`w-9 h-7 rounded border text-xs font-bold transition-all hover:scale-105 ${current.color}`}
    >
      {current.short}
    </button>
  );
}

const TERMS = ["Term 1", "Term 2", "Term 3", "Semester 1", "Semester 2", "Annual"];

export default function MontessoriAssessmentPage() {
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [term, setTerm] = useState("Term 1");
  const [expandedAreas, setExpandedAreas] = useState<Set<string>>(new Set(AREAS.map(a => a.key)));
  const [ratings, setRatings] = useState<Record<string, Record<string, string>>>({}); // studentId → skillId → rating
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  // Skills (loaded once)
  const [skills, setSkills] = useState<Skill[]>([]);
  const [skillsLoading, setSkillsLoading] = useState(true);

  // Assessments (reloaded when students or term changes)
  const [assessmentsLoading, setAssessmentsLoading] = useState(false);

  const { data: classes } = useListClasses({ query: { queryKey: getListClassesQueryKey() } });
  const { data: allSections } = useListSections(undefined, { query: { queryKey: getListSectionsQueryKey() } });
  const { data: allStudents } = useListStudents({}, { query: { queryKey: getListStudentsQueryKey() } });

  const sections = useMemo(
    () => classId ? (allSections ?? []).filter((s: any) => s.classId === classId) : [],
    [allSections, classId],
  );

  const students = useMemo(() => {
    let list = (allStudents ?? []).filter((s: any) => s.classId === classId);
    if (sectionId) list = list.filter((s: any) => s.sectionId === sectionId);
    return list.sort((a: any, b: any) => (a.rollNumber ?? 9999) - (b.rollNumber ?? 9999));
  }, [allStudents, classId, sectionId]);

  const skillsByArea = useMemo(() => {
    const map: Record<string, Skill[]> = {};
    for (const skill of skills) {
      if (!map[skill.area]) map[skill.area] = [];
      map[skill.area].push(skill);
    }
    return map;
  }, [skills]);

  // Load skills once on mount
  useEffect(() => {
    setSkillsLoading(true);
    fetch("/api/montessori/skills")
      .then(r => r.ok ? r.json() : [])
      .then(d => setSkills(Array.isArray(d) ? d : []))
      .catch(() => setSkills([]))
      .finally(() => setSkillsLoading(false));
  }, []);

  // Load existing assessments when students or term changes
  const studentIds = students.map((s: any) => s.id).join(",");
  useEffect(() => {
    if (students.length === 0) { setRatings({}); return; }
    setAssessmentsLoading(true);
    fetch(`/api/montessori/assessments?studentIds=${studentIds}&term=${encodeURIComponent(term)}`)
      .then(r => r.ok ? r.json() : [])
      .then(d => {
        const arr = Array.isArray(d) ? d : [];
        const map: Record<string, Record<string, string>> = {};
        for (const a of arr) {
          if (!map[a.studentId]) map[a.studentId] = {};
          map[a.studentId][a.skillId] = a.rating;
        }
        setRatings(map);
        setSaved(false);
      })
      .catch(() => setRatings({}))
      .finally(() => setAssessmentsLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentIds, term]);

  const setRating = useCallback((studentId: string, skillId: string, rating: string) => {
    setRatings(prev => ({
      ...prev,
      [studentId]: { ...(prev[studentId] ?? {}), [skillId]: rating },
    }));
    setSaved(false);
  }, []);

  const getRating = (studentId: string, skillId: string) =>
    ratings[studentId]?.[skillId] ?? "not_introduced";

  const saveAll = async () => {
    setSaving(true);
    try {
      const entries: { studentId: string; skillId: string; rating: string }[] = [];
      for (const student of students) {
        for (const skill of skills) {
          const r = getRating((student as any).id, skill.id);
          entries.push({ studentId: (student as any).id, skillId: skill.id, rating: r });
        }
      }
      const res = await fetch("/api/montessori/assessments/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ term, entries }),
      });
      if (res.ok) setSaved(true);
    } finally {
      setSaving(false);
    }
  };

  const toggleArea = (area: string) =>
    setExpandedAreas(prev => {
      const s = new Set(prev);
      s.has(area) ? s.delete(area) : s.add(area);
      return s;
    });

  return (
    <div className="space-y-4 p-4">
      <div>
        <h1 className="text-xl font-bold">Montessori Assessment</h1>
        <p className="text-sm text-muted-foreground">Rate each student's developmental progress across Montessori skill areas</p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 items-center">
        <Select value={classId || "_none_"} onValueChange={v => { setClassId(v === "_none_" ? "" : v); setSectionId(""); }}>
          <SelectTrigger className="w-36 h-8 text-sm"><SelectValue placeholder="Select class" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="_none_">Select class…</SelectItem>
            {(classes ?? []).map((c: any) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
        {sections.length > 0 && (
          <Select value={sectionId || "_all_"} onValueChange={v => setSectionId(v === "_all_" ? "" : v)}>
            <SelectTrigger className="w-32 h-8 text-sm"><SelectValue placeholder="All sections" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="_all_">All sections</SelectItem>
              {sections.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        <Select value={term} onValueChange={setTerm}>
          <SelectTrigger className="w-32 h-8 text-sm"><SelectValue /></SelectTrigger>
          <SelectContent>
            {TERMS.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-2 items-center text-xs">
        <span className="text-muted-foreground font-medium">Ratings:</span>
        {RATINGS.map(r => (
          <span key={r.value} className={`px-2 py-0.5 rounded border text-xs font-semibold ${r.color}`}>
            {r.short} = {r.label}
          </span>
        ))}
        <span className="text-muted-foreground ml-1">· Click a rating to cycle forward</span>
      </div>

      {skillsLoading ? (
        <div className="space-y-2">{[1, 2, 3].map(i => <Skeleton key={i} className="h-12" />)}</div>
      ) : !classId ? (
        <div className="text-center py-16 text-muted-foreground border rounded-md border-dashed">
          <Info className="h-8 w-8 mx-auto mb-2 opacity-40" />
          <p>Select a class to begin assessment</p>
        </div>
      ) : assessmentsLoading ? (
        <div className="space-y-2">{[1, 2, 3].map(i => <Skeleton key={i} className="h-16" />)}</div>
      ) : students.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground border rounded-md border-dashed">
          <p className="text-sm">No students found in this class{sectionId ? " / section" : ""}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {AREAS.map(area => {
            const areaSkills = skillsByArea[area.key] ?? [];
            if (areaSkills.length === 0) return null;
            const expanded = expandedAreas.has(area.key);
            return (
              <div key={area.key} className={`border rounded-lg overflow-hidden ${area.bg}`}>
                <button
                  className={`w-full flex items-center justify-between px-4 py-2.5 text-sm font-semibold ${area.color} hover:opacity-80 transition-opacity`}
                  onClick={() => toggleArea(area.key)}
                >
                  <span>{area.label}</span>
                  <span className="flex items-center gap-1.5">
                    <span className="text-xs font-normal opacity-70">{areaSkills.length} skills</span>
                    {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  </span>
                </button>
                {expanded && (
                  <div className="bg-white overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b bg-muted/30">
                          <th className="text-left px-4 py-2 font-medium text-muted-foreground w-40 min-w-36 text-xs">Student</th>
                          {areaSkills.map(skill => (
                            <th key={skill.id} className="text-center px-2 py-2 font-medium text-muted-foreground text-xs min-w-24">
                              {skill.name}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {students.map((student: any, idx: number) => (
                          <tr key={student.id} className={idx % 2 === 0 ? "" : "bg-muted/20"}>
                            <td className="px-4 py-1.5 font-medium text-sm">
                              <div>{student.firstName} {student.lastName}</div>
                              {student.rollNumber && (
                                <div className="text-xs text-muted-foreground">Roll {student.rollNumber}</div>
                              )}
                            </td>
                            {areaSkills.map(skill => (
                              <td key={skill.id} className="text-center px-2 py-1.5">
                                <RatingButton
                                  value={getRating(student.id, skill.id)}
                                  onChange={v => setRating(student.id, skill.id, v)}
                                />
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}

          <div className="flex items-center justify-between pt-2">
            <p className="text-xs text-muted-foreground">
              {students.length} student{students.length !== 1 ? "s" : ""} · {skills.length} skills · {term}
            </p>
            <div className="flex items-center gap-2">
              {saved && (
                <span className="flex items-center gap-1 text-green-600 text-sm">
                  <CheckCircle className="h-4 w-4" /> Saved
                </span>
              )}
              <Button size="sm" onClick={saveAll} disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Save className="h-4 w-4 mr-1" />}
                Save Assessment
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
