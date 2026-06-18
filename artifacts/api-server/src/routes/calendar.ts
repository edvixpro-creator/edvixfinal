import { Router } from "express";
import { z } from "zod";
import { db, calendarEventsTable } from "@workspace/db";
import { getCtx, requireSchool } from "../lib/auth";
import { eq, and, gte, lte } from "drizzle-orm";

const router = Router();
router.use(requireSchool);

const EventBody = z.object({
  title: z.string().min(1),
  description: z.string().optional().nullable(),
  category: z.string().default("general"),
  startDate: z.string(),
  endDate: z.string(),
  startTime: z.string().optional().nullable(),
  endTime: z.string().optional().nullable(),
  allDay: z.boolean().default(true),
  status: z.string().default("scheduled"),
  color: z.string().optional().nullable(),
  location: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  classId: z.string().uuid().optional().nullable(),
  className: z.string().optional().nullable(),
  visibleToTeachers: z.boolean().default(true),
  visibleToStudents: z.boolean().default(true),
  visibleToParents: z.boolean().default(true),
});

router.get("/calendar/events", async (req, res) => {
  try {
    const { schoolId } = getCtx(req);
    const { startDate, endDate } = req.query as { startDate?: string; endDate?: string };
    const conditions: ReturnType<typeof eq>[] = [eq(calendarEventsTable.schoolId, schoolId!)];
    if (startDate) conditions.push(gte(calendarEventsTable.endDate, startDate) as any);
    if (endDate) conditions.push(lte(calendarEventsTable.startDate, endDate) as any);
    const events = await db.select().from(calendarEventsTable)
      .where(and(...conditions))
      .orderBy(calendarEventsTable.startDate);
    res.json(events);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post("/calendar/events", async (req, res) => {
  try {
    const { schoolId, user } = getCtx(req);
    const body = EventBody.parse(req.body);
    const [event] = await db.insert(calendarEventsTable).values({
      ...body,
      schoolId: schoolId!,
      createdBy: user.id,
    }).returning();
    res.json(event);
  } catch (err) {
    res.status(400).json({ error: String(err) });
  }
});

router.patch("/calendar/events/:id", async (req, res) => {
  try {
    const { schoolId } = getCtx(req);
    const { id } = req.params;
    const body = EventBody.partial().parse(req.body);
    const [event] = await db.update(calendarEventsTable)
      .set({ ...body, updatedAt: new Date() })
      .where(and(eq(calendarEventsTable.id, id), eq(calendarEventsTable.schoolId, schoolId!)))
      .returning();
    if (!event) return res.status(404).json({ error: "Event not found" });
    res.json(event);
  } catch (err) {
    res.status(400).json({ error: String(err) });
  }
});

router.delete("/calendar/events/:id", async (req, res) => {
  try {
    const { schoolId } = getCtx(req);
    const { id } = req.params;
    await db.delete(calendarEventsTable)
      .where(and(eq(calendarEventsTable.id, id), eq(calendarEventsTable.schoolId, schoolId!)));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

export default router;
