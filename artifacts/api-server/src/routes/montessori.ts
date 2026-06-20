import { Router } from "express";
import { z } from "zod";
import { db, montessoriSkillsTable, montessoriAssessmentsTable } from "@workspace/db";
import { getCtx, requireSchool } from "../lib/auth";
import { eq, and, inArray } from "drizzle-orm";

const router = Router();
router.use(requireSchool);

const DEFAULT_SKILLS = [
  { area: "practical_life", name: "Care of Self",        displayOrder: 1 },
  { area: "practical_life", name: "Care of Environment", displayOrder: 2 },
  { area: "practical_life", name: "Grace & Courtesy",    displayOrder: 3 },
  { area: "practical_life", name: "Fine Motor Skills",   displayOrder: 4 },
  { area: "sensorial",      name: "Visual Discrimination",  displayOrder: 5 },
  { area: "sensorial",      name: "Auditory Discrimination",displayOrder: 6 },
  { area: "sensorial",      name: "Tactile Sense",          displayOrder: 7 },
  { area: "sensorial",      name: "Stereognostic Sense",    displayOrder: 8 },
  { area: "language",       name: "Listening & Speaking",   displayOrder: 9 },
  { area: "language",       name: "Phonemic Awareness",     displayOrder: 10 },
  { area: "language",       name: "Pre-Writing Skills",     displayOrder: 11 },
  { area: "language",       name: "Vocabulary",             displayOrder: 12 },
  { area: "mathematics",    name: "Number Recognition",     displayOrder: 13 },
  { area: "mathematics",    name: "Counting & Quantity",    displayOrder: 14 },
  { area: "mathematics",    name: "Simple Operations",      displayOrder: 15 },
  { area: "mathematics",    name: "Patterns & Sorting",     displayOrder: 16 },
  { area: "cultural",       name: "Science & Nature",       displayOrder: 17 },
  { area: "cultural",       name: "Geography Awareness",    displayOrder: 18 },
  { area: "cultural",       name: "Art & Creativity",       displayOrder: 19 },
  { area: "cultural",       name: "Music & Movement",       displayOrder: 20 },
];

router.get("/api/montessori/skills", async (req, res) => {
  try {
    const { schoolId } = getCtx(req);
    let skills = await db.select().from(montessoriSkillsTable)
      .where(eq(montessoriSkillsTable.schoolId, schoolId!))
      .orderBy(montessoriSkillsTable.displayOrder);
    if (skills.length === 0) {
      const inserted = await db.insert(montessoriSkillsTable)
        .values(DEFAULT_SKILLS.map(s => ({ ...s, schoolId: schoolId! })))
        .returning();
      skills = inserted.sort((a, b) => a.displayOrder - b.displayOrder);
    }
    res.json(skills);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

const SkillBody = z.object({
  name: z.string().min(1),
  area: z.string().min(1),
  displayOrder: z.number().int().default(0),
});

router.post("/api/montessori/skills", async (req, res) => {
  try {
    const { schoolId } = getCtx(req);
    const body = SkillBody.parse(req.body);
    const [skill] = await db.insert(montessoriSkillsTable)
      .values({ ...body, schoolId: schoolId! })
      .returning();
    res.json(skill);
  } catch (err) {
    res.status(400).json({ error: String(err) });
  }
});

router.put("/api/montessori/skills/:id", async (req, res) => {
  try {
    const { schoolId } = getCtx(req);
    const body = SkillBody.partial().parse(req.body);
    const [skill] = await db.update(montessoriSkillsTable)
      .set(body)
      .where(and(eq(montessoriSkillsTable.id, req.params.id), eq(montessoriSkillsTable.schoolId, schoolId!)))
      .returning();
    if (!skill) return res.status(404).json({ error: "Not found" });
    res.json(skill);
  } catch (err) {
    res.status(400).json({ error: String(err) });
  }
});

router.delete("/api/montessori/skills/:id", async (req, res) => {
  try {
    const { schoolId } = getCtx(req);
    await db.delete(montessoriSkillsTable)
      .where(and(eq(montessoriSkillsTable.id, req.params.id), eq(montessoriSkillsTable.schoolId, schoolId!)));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/api/montessori/assessments", async (req, res) => {
  try {
    const { schoolId } = getCtx(req);
    const { studentIds, term } = req.query as { studentIds?: string; term?: string };
    const conditions: ReturnType<typeof eq>[] = [eq(montessoriAssessmentsTable.schoolId, schoolId!)];
    if (studentIds) {
      const ids = studentIds.split(",").filter(Boolean);
      if (ids.length > 0) conditions.push(inArray(montessoriAssessmentsTable.studentId, ids) as any);
    }
    if (term) conditions.push(eq(montessoriAssessmentsTable.term, term) as any);
    const rows = await db.select().from(montessoriAssessmentsTable).where(and(...conditions));
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

const BulkBody = z.object({
  term: z.string().optional().nullable(),
  entries: z.array(z.object({
    studentId: z.string().uuid(),
    skillId: z.string().uuid(),
    rating: z.string(),
    notes: z.string().optional().nullable(),
  })),
});

router.post("/api/montessori/assessments/bulk", async (req, res) => {
  try {
    const { schoolId, user } = getCtx(req);
    const { term, entries } = BulkBody.parse(req.body);
    if (entries.length === 0) return res.json({ saved: 0 });
    for (const e of entries) {
      const existing = await db.select({ id: montessoriAssessmentsTable.id })
        .from(montessoriAssessmentsTable)
        .where(and(
          eq(montessoriAssessmentsTable.schoolId, schoolId!),
          eq(montessoriAssessmentsTable.studentId, e.studentId),
          eq(montessoriAssessmentsTable.skillId, e.skillId),
          term ? eq(montessoriAssessmentsTable.term, term) : eq(montessoriAssessmentsTable.term, "") as any,
        )).limit(1);
      if (existing.length > 0) {
        await db.update(montessoriAssessmentsTable)
          .set({ rating: e.rating, notes: e.notes ?? null, assessedBy: user?.id ?? null, assessedAt: new Date() })
          .where(eq(montessoriAssessmentsTable.id, existing[0].id));
      } else {
        await db.insert(montessoriAssessmentsTable).values({
          schoolId: schoolId!,
          studentId: e.studentId,
          skillId: e.skillId,
          rating: e.rating,
          term: term ?? null,
          notes: e.notes ?? null,
          assessedBy: user?.id ?? null,
        });
      }
    }
    res.json({ saved: entries.length });
  } catch (err) {
    res.status(400).json({ error: String(err) });
  }
});

export default router;
