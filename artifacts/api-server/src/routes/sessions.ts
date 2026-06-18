import { Router } from "express";
import { z } from "zod";
import { db } from "@workspace/db";
import { sql } from "drizzle-orm";
import { getCtx, requireSchool } from "../lib/auth";

const router = Router();
router.use(requireSchool);

// ── List sessions ──────────────────────────────────────────────────────────
router.get("/sessions", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const rows = await db.execute(
    sql`SELECT * FROM sessions WHERE school_id = ${ctx.schoolId} ORDER BY start_date DESC NULLS LAST, created_at DESC`
  ).then((r: any) => r.rows);
  res.json(rows.map(serialize));
});

// ── Create session ─────────────────────────────────────────────────────────
const CreateBody = z.object({
  name: z.string().min(1),
  startDate: z.string().nullish(),
  endDate: z.string().nullish(),
  status: z.enum(["active", "closed"]).default("active"),
  setAsCurrent: z.boolean().default(false),
});

router.post("/sessions", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const b = CreateBody.safeParse(req.body);
  if (!b.success) { res.status(400).json({ error: b.error }); return; }
  const { name, startDate, endDate, status, setAsCurrent } = b.data;

  if (setAsCurrent) {
    await db.execute(sql`UPDATE sessions SET is_current = false WHERE school_id = ${ctx.schoolId}`);
  }

  const rows = await db.execute(
    sql`INSERT INTO sessions (school_id, name, start_date, end_date, status, is_current)
        VALUES (${ctx.schoolId}, ${name}, ${startDate ?? null}, ${endDate ?? null}, ${status}, ${setAsCurrent})
        RETURNING *`
  ).then((r: any) => r.rows);

  res.status(201).json(serialize(rows[0]));
});

// ── Update session ─────────────────────────────────────────────────────────
const UpdateBody = z.object({
  name: z.string().min(1).optional(),
  startDate: z.string().nullish(),
  endDate: z.string().nullish(),
  status: z.enum(["active", "closed"]).optional(),
});

router.patch("/sessions/:sessionId", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { sessionId } = req.params;
  const b = UpdateBody.safeParse(req.body);
  if (!b.success) { res.status(400).json({ error: b.error }); return; }
  const { name, startDate, endDate, status } = b.data;

  const rows = await db.execute(
    sql`UPDATE sessions SET
        name       = COALESCE(${name ?? null}, name),
        start_date = CASE WHEN ${startDate !== undefined} THEN ${startDate ?? null} ELSE start_date END,
        end_date   = CASE WHEN ${endDate !== undefined} THEN ${endDate ?? null} ELSE end_date END,
        status     = COALESCE(${status ?? null}, status)
        WHERE id = ${sessionId} AND school_id = ${ctx.schoolId}
        RETURNING *`
  ).then((r: any) => r.rows);

  if (!rows.length) { res.status(404).json({ error: "Session not found" }); return; }
  res.json(serialize(rows[0]));
});

// ── Switch current session ─────────────────────────────────────────────────
router.post("/sessions/:sessionId/set-current", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { sessionId } = req.params;

  await db.execute(sql`UPDATE sessions SET is_current = false WHERE school_id = ${ctx.schoolId}`);
  const rows = await db.execute(
    sql`UPDATE sessions SET is_current = true WHERE id = ${sessionId} AND school_id = ${ctx.schoolId} RETURNING *`
  ).then((r: any) => r.rows);

  if (!rows.length) { res.status(404).json({ error: "Session not found" }); return; }
  res.json(serialize(rows[0]));
});

// ── Archive session ────────────────────────────────────────────────────────
router.post("/sessions/:sessionId/archive", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { sessionId } = req.params;

  const rows = await db.execute(
    sql`UPDATE sessions SET status = 'closed' WHERE id = ${sessionId} AND school_id = ${ctx.schoolId} RETURNING *`
  ).then((r: any) => r.rows);

  if (!rows.length) { res.status(404).json({ error: "Session not found" }); return; }
  res.json(serialize(rows[0]));
});

// ── Delete session ─────────────────────────────────────────────────────────
router.delete("/sessions/:sessionId", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { sessionId } = req.params;
  await db.execute(sql`DELETE FROM sessions WHERE id = ${sessionId} AND school_id = ${ctx.schoolId}`);
  res.status(204).end();
});

// ── Helper ─────────────────────────────────────────────────────────────────
function serialize(r: any) {
  return {
    id:         r.id,
    schoolId:   r.school_id,
    name:       r.name,
    startDate:  r.start_date ?? null,
    endDate:    r.end_date   ?? null,
    status:     r.status,
    isCurrent:  r.is_current,
    createdAt:  r.created_at,
  };
}

export default router;
