import { Router, type IRouter } from "express";
import { eq, and, inArray, count, sql, or, isNull } from "drizzle-orm";
import { z } from "zod";
import {
  db,
  classesTable,
  sectionsTable,
  schoolsTable,
  sessionsTable,
  subjectsTable,
  termsTable,
  studentsTable,
  staffTable,
  attendanceTable,
  examsTable,
  gradesTable,
  gradeConfigTable,
  timetableTable,
  timetablePeriodsTable,
  timetableRoomsTable,
} from "@workspace/db";
import {
  ListClassesResponse,
  CreateClassBody,
  UpdateClassParams,
  UpdateClassBody,
  UpdateClassResponse,
  DeleteClassParams,
  ListSubjectsResponse,
  CreateSubjectBody,
  DeleteSubjectParams,
  ListTermsResponse,
  CreateTermBody,
  GetAttendanceRosterResponse,
  SaveAttendanceBody,
  SaveAttendanceResponse,
  ListExamsQueryParams,
  ListExamsResponse,
  CreateExamBody,
  DeleteExamParams,
  GetGradeRosterQueryParams,
  GetGradeRosterResponse,
  SaveGradesBody,
  SaveGradesResponse,
  GetReportCardParams,
  GetReportCardResponse,
  GetTimetableQueryParams,
  GetTimetableResponse,
  CreateTimetableEntryBody,
  DeleteTimetableEntryParams,
} from "@workspace/api-zod";
import {
  requireSchool,
  requireRole,
  requireActiveSchool,
  getCtx,
  gradeLetter,
} from "../lib/auth";

const router: IRouter = Router();

router.use(requireSchool);
router.use(requireActiveSchool);
router.use((req, res, next) => {
  if (req.method === "GET") {
    // Students and parents can read exams and timetable (read-only portal use)
    if (req.path === "/exams" || req.path.startsWith("/exams?") || req.path === "/timetable") {
      return requireRole("school_admin", "teacher", "student", "parent")(req, res, next);
    }
    return requireRole("school_admin", "teacher")(req, res, next);
  }
  if (req.path === "/attendance" || req.path === "/grades") {
    return requireRole("school_admin", "teacher")(req, res, next);
  }
  return requireRole("school_admin")(req, res, next);
});

async function teacherName(schoolId: string, id: string | null): Promise<string | null> {
  if (!id) return null;
  const [s] = await db
    .select()
    .from(staffTable)
    .where(and(eq(staffTable.schoolId, schoolId), eq(staffTable.id, id)));
  return s ? `${s.firstName} ${s.lastName}` : null;
}


async function teacherHandlesClass(
  ctx: ReturnType<typeof getCtx>,
  classId: string,
  subjectId?: string | null,
): Promise<boolean> {
  if (!ctx.staffId) return false;
  const [cls] = await db
    .select()
    .from(classesTable)
    .where(
      and(eq(classesTable.schoolId, ctx.schoolId!), eq(classesTable.id, classId)),
    );
  if (!cls) return false;
  if (cls.classTeacherId === ctx.staffId) return true;
  if (cls.inchargeId === ctx.staffId) return true;
  const conds = [
    eq(timetableTable.schoolId, ctx.schoolId!),
    eq(timetableTable.classId, classId),
    eq(timetableTable.teacherId, ctx.staffId),
  ];
  if (subjectId) conds.push(eq(timetableTable.subjectId, subjectId));
  const rows = await db
    .select({ id: timetableTable.id })
    .from(timetableTable)
    .where(and(...conds))
    .limit(1);
  return rows.length > 0;
}

type ClassRow = typeof classesTable.$inferSelect;

async function serializeClassRow(schoolId: string, c: ClassRow) {
  const [{ value: studentCount }] = await db
    .select({ value: count() })
    .from(studentsTable)
    .where(eq(studentsTable.classId, c.id));
  const fee = c.fee ?? 0;
  let inchargeName: string | null = null;
  if (c.inchargeId) {
    const [inc] = await db.select().from(staffTable).where(eq(staffTable.id, c.inchargeId));
    if (inc) inchargeName = `${inc.firstName} ${inc.lastName}`;
  }
  return {
    id: c.id,
    schoolId: c.schoolId,
    name: c.name,
    gradeLevel: c.gradeLevel,
    section: c.section,
    classTeacherId: c.classTeacherId,
    classTeacherName: await teacherName(schoolId, c.classTeacherId),
    inchargeId: c.inchargeId ?? null,
    inchargeName,
    academicYear: c.academicYear,
    examMarkingSystem: c.examMarkingSystem ?? null,
    sequence: c.sequence ?? null,
    fee,
    totalFee: fee * studentCount,
    budget: 0,
    studentCount,
  };
}

async function serializeClass(schoolId: string, id: string) {
  const [c] = await db
    .select()
    .from(classesTable)
    .where(and(eq(classesTable.schoolId, schoolId), eq(classesTable.id, id)));
  if (!c) return null;
  return serializeClassRow(schoolId, c);
}

router.get("/classes", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const classes = await db
    .select()
    .from(classesTable)
    .where(eq(classesTable.schoolId, ctx.schoolId!))
    .orderBy(classesTable.name);
  const data = await Promise.all(
    classes.map((c) => serializeClassRow(ctx.schoolId!, c)),
  );
  res.json(ListClassesResponse.parse(data));
});

router.post("/classes", async (req, res): Promise<void> => {
  const parsed = CreateClassBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const ctx = getCtx(req);
  const b = parsed.data;
  if (b.classTeacherId) {
    const [teacher] = await db
      .select({ id: staffTable.id })
      .from(staffTable)
      .where(and(eq(staffTable.schoolId, ctx.schoolId!), eq(staffTable.id, b.classTeacherId)));
    if (!teacher) {
      res.status(400).json({ error: "classTeacherId does not belong to this school" });
      return;
    }
  }
  const [c] = await db
    .insert(classesTable)
    .values({
      schoolId: ctx.schoolId!,
      name: b.name,
      gradeLevel: b.gradeLevel ?? null,
      section: b.section ?? null,
      classTeacherId: b.classTeacherId ?? null,
      inchargeId: b.inchargeId ?? null,
      academicYear: b.academicYear ?? null,
      fee: b.fee ?? 0,
      examMarkingSystem: b.examMarkingSystem ?? null,
      sequence: b.sequence ?? null,
    })
    .returning();
  res
    .status(201)
    .json(UpdateClassResponse.parse(await serializeClass(ctx.schoolId!, c.id)));
});

router.patch("/classes/:classId", async (req, res): Promise<void> => {
  const params = UpdateClassParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateClassBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const ctx = getCtx(req);
  const b = parsed.data;
  if (b.classTeacherId) {
    const [teacher] = await db
      .select({ id: staffTable.id })
      .from(staffTable)
      .where(and(eq(staffTable.schoolId, ctx.schoolId!), eq(staffTable.id, b.classTeacherId)));
    if (!teacher) {
      res.status(400).json({ error: "classTeacherId does not belong to this school" });
      return;
    }
  }
  const [c] = await db
    .update(classesTable)
    .set({
      name: b.name,
      gradeLevel: b.gradeLevel ?? null,
      section: b.section ?? null,
      classTeacherId: b.classTeacherId ?? null,
      inchargeId: b.inchargeId ?? null,
      academicYear: b.academicYear ?? null,
      fee: b.fee ?? 0,
      examMarkingSystem: b.examMarkingSystem ?? null,
      sequence: b.sequence ?? null,
    })
    .where(
      and(
        eq(classesTable.schoolId, ctx.schoolId!),
        eq(classesTable.id, params.data.classId),
      ),
    )
    .returning();
  if (!c) {
    res.status(404).json({ error: "Class not found" });
    return;
  }
  res.json(UpdateClassResponse.parse(await serializeClass(ctx.schoolId!, c.id)));
});

router.delete("/classes/:classId", async (req, res): Promise<void> => {
  const params = DeleteClassParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const ctx = getCtx(req);
  await db
    .delete(classesTable)
    .where(
      and(
        eq(classesTable.schoolId, ctx.schoolId!),
        eq(classesTable.id, params.data.classId),
      ),
    );
  res.sendStatus(204);
});

router.get("/sections", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;
  const classIdFilter = req.query.classId as string | undefined;
  const sections = await db
    .select({ id: sectionsTable.id, schoolId: sectionsTable.schoolId, classId: sectionsTable.classId, name: sectionsTable.name, displayOrder: sectionsTable.displayOrder })
    .from(sectionsTable)
    .where(classIdFilter
      ? and(eq(sectionsTable.schoolId, schoolId), eq(sectionsTable.classId, classIdFilter))
      : eq(sectionsTable.schoolId, schoolId))
    .orderBy(sectionsTable.classId, sectionsTable.displayOrder);
  const allClasses = await db.select({ id: classesTable.id, name: classesTable.name }).from(classesTable).where(eq(classesTable.schoolId, schoolId));
  const classMap = Object.fromEntries(allClasses.map((c) => [c.id, c.name]));
  res.json(sections.map((s) => ({ id: s.id, schoolId: s.schoolId, classId: s.classId, className: classMap[s.classId] ?? null, name: s.name, displayOrder: s.displayOrder, inchargeId: null, inchargeName: null })));
});

router.get("/subjects", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const rows = await db
    .select({
      id: subjectsTable.id,
      schoolId: subjectsTable.schoolId,
      name: subjectsTable.name,
      code: subjectsTable.code,
      classId: subjectsTable.classId,
      passingPercentage: subjectsTable.passingPercentage,
      className: classesTable.name,
    })
    .from(subjectsTable)
    .leftJoin(classesTable, eq(subjectsTable.classId, classesTable.id))
    .where(eq(subjectsTable.schoolId, ctx.schoolId!))
    .orderBy(subjectsTable.name);
  res.json(ListSubjectsResponse.parse(rows.map(r => ({
    ...r,
    passingPercentage: r.passingPercentage != null ? Number(r.passingPercentage) : null,
  }))));
});

router.post("/subjects", async (req, res): Promise<void> => {
  const parsed = CreateSubjectBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const ctx = getCtx(req);
  const [s] = await db
    .insert(subjectsTable)
    .values({
      schoolId: ctx.schoolId!,
      name: parsed.data.name,
      code: parsed.data.code ?? null,
      classId: parsed.data.classId ?? null,
      passingPercentage: parsed.data.passingPercentage != null ? String(parsed.data.passingPercentage) : null,
    })
    .returning();
  res.status(201).json(s);
});

router.delete("/subjects/:subjectId", async (req, res): Promise<void> => {
  const params = DeleteSubjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const ctx = getCtx(req);
  await db
    .delete(subjectsTable)
    .where(
      and(
        eq(subjectsTable.schoolId, ctx.schoolId!),
        eq(subjectsTable.id, params.data.subjectId),
      ),
    );
  res.sendStatus(204);
});

function serializeTerm(t: typeof termsTable.$inferSelect) {
  return {
    ...t,
    startDate: t.startDate ? new Date(t.startDate) : null,
    endDate: t.endDate ? new Date(t.endDate) : null,
    resultDate: t.resultDate ? new Date(t.resultDate) : null,
    passingPercentage: t.passingPercentage != null ? Number(t.passingPercentage) : null,
    finalWeightage: t.finalWeightage != null ? Number(t.finalWeightage) : null,
  };
}

router.get("/terms", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const rows = await db
    .select()
    .from(termsTable)
    .where(eq(termsTable.schoolId, ctx.schoolId!));
  res.json(ListTermsResponse.parse(rows.map(serializeTerm)));
});

router.post("/terms", async (req, res): Promise<void> => {
  const parsed = CreateTermBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const ctx = getCtx(req);
  const b = parsed.data;
  const [t] = await db
    .insert(termsTable)
    .values({
      schoolId: ctx.schoolId!,
      name: b.name,
      academicYear: b.academicYear ?? null,
      startDate: b.startDate ? b.startDate.toISOString().slice(0, 10) : null,
      endDate: b.endDate ? b.endDate.toISOString().slice(0, 10) : null,
      resultDate: (b as any).resultDate ? new Date((b as any).resultDate).toISOString().slice(0, 10) : null,
      isCurrent: b.isCurrent ?? false,
      classId: (b as any).classId ?? null,
      passingPercentage: (b as any).passingPercentage != null ? String((b as any).passingPercentage) : null,
      finalWeightage: (b as any).finalWeightage != null ? String((b as any).finalWeightage) : null,
      details: (b as any).details ?? null,
    })
    .returning();
  res.status(201).json(serializeTerm(t));
});

router.patch("/terms/:termId", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const b = req.body as any;
  const [t] = await db
    .update(termsTable)
    .set({
      ...(b.name !== undefined ? { name: b.name } : {}),
      ...(b.academicYear !== undefined ? { academicYear: b.academicYear } : {}),
      ...(b.startDate !== undefined ? { startDate: b.startDate ? new Date(b.startDate).toISOString().slice(0, 10) : null } : {}),
      ...(b.endDate !== undefined ? { endDate: b.endDate ? new Date(b.endDate).toISOString().slice(0, 10) : null } : {}),
      ...(b.resultDate !== undefined ? { resultDate: b.resultDate ? new Date(b.resultDate).toISOString().slice(0, 10) : null } : {}),
      ...(b.isCurrent !== undefined ? { isCurrent: b.isCurrent } : {}),
      ...(b.classId !== undefined ? { classId: b.classId ?? null } : {}),
      ...(b.passingPercentage !== undefined ? { passingPercentage: b.passingPercentage != null ? String(b.passingPercentage) : null } : {}),
      ...(b.finalWeightage !== undefined ? { finalWeightage: b.finalWeightage != null ? String(b.finalWeightage) : null } : {}),
      ...(b.details !== undefined ? { details: b.details ?? null } : {}),
    })
    .where(and(eq(termsTable.id, req.params.termId), eq(termsTable.schoolId, ctx.schoolId!)))
    .returning();
  if (!t) { res.status(404).json({ error: "Term not found" }); return; }
  res.json(serializeTerm(t));
});

router.delete("/terms/:termId", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  await db.delete(termsTable)
    .where(and(eq(termsTable.id, req.params.termId), eq(termsTable.schoolId, ctx.schoolId!)));
  res.status(204).send();
});

// ── Student attendance history (month-wise) ──────────────────────────────────
router.get("/attendance/student/:studentId", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { studentId } = req.params;
  const year = req.query.year ? String(req.query.year) : String(new Date().getFullYear());
  const rows = await db
    .select()
    .from(attendanceTable)
    .where(
      and(
        eq(attendanceTable.schoolId, ctx.schoolId!),
        eq(attendanceTable.studentId, studentId),
        // filter by year using SQL string prefix match on date
        ...(year ? [inArray(attendanceTable.studentId, [studentId])] : []),
      ),
    );
  // filter by year in JS (date is stored as "YYYY-MM-DD" string)
  const filtered = year
    ? rows.filter((r) => r.date.startsWith(year))
    : rows;
  filtered.sort((a, b) => b.date.localeCompare(a.date));
  res.json(filtered);
});

router.get("/attendance", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const classId = Array.isArray(req.query.classId)
    ? String(req.query.classId[0])
    : (req.query.classId as string | undefined);
  const dateStr = Array.isArray(req.query.date)
    ? String(req.query.date[0])
    : (req.query.date as string | undefined);
  if (!classId || !dateStr) {
    res.status(400).json({ error: "classId and date are required" });
    return;
  }
  const date = dateStr.slice(0, 10);
  const [cls] = await db
    .select()
    .from(classesTable)
    .where(
      and(eq(classesTable.schoolId, ctx.schoolId!), eq(classesTable.id, classId)),
    );
  if (!cls) {
    res.status(404).json({ error: "Class not found" });
    return;
  }
  if (ctx.role === "teacher" && !(await teacherHandlesClass(ctx, classId))) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  const students = await db
    .select()
    .from(studentsTable)
    .where(eq(studentsTable.classId, classId))
    .orderBy(sql`${studentsTable.classRollNo} ASC NULLS LAST`, studentsTable.lastName);
  const existing = await db
    .select()
    .from(attendanceTable)
    .where(
      and(eq(attendanceTable.classId, classId), eq(attendanceTable.date, date)),
    );
  const byStudent = new Map(existing.map((e) => [e.studentId, e.status]));

  res.json(
    GetAttendanceRosterResponse.parse({
      classId,
      className: cls.name,
      date: new Date(date),
      entries: students.map((s) => ({
        studentId: s.id,
        studentName: `${s.firstName} ${s.lastName}`,
        admissionNo: s.admissionNo,
        status: (byStudent.get(s.id) ?? "unmarked") as
          | "present"
          | "absent"
          | "late"
          | "excused"
          | "halfday"
          | "leave"
          | "holiday"
          | "unmarked",
      })),
    }),
  );
});

router.post("/attendance", async (req, res): Promise<void> => {
  const parsed = SaveAttendanceBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const ctx = getCtx(req);
  const { classId, entries } = parsed.data;
  const date = parsed.data.date.toISOString().slice(0, 10);
  const [cls] = await db
    .select()
    .from(classesTable)
    .where(
      and(eq(classesTable.schoolId, ctx.schoolId!), eq(classesTable.id, classId)),
    );
  if (!cls) {
    res.status(404).json({ error: "Class not found" });
    return;
  }
  if (ctx.role === "teacher" && !(await teacherHandlesClass(ctx, classId))) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  const classStudents = await db
    .select({ id: studentsTable.id })
    .from(studentsTable)
    .where(
      and(
        eq(studentsTable.schoolId, ctx.schoolId!),
        eq(studentsTable.classId, classId),
      ),
    );
  const validStudentIds = new Set(classStudents.map((s) => s.id));
  for (const e of entries) {
    if (!validStudentIds.has(e.studentId)) continue;
    await db
      .insert(attendanceTable)
      .values({
        schoolId: ctx.schoolId!,
        classId,
        studentId: e.studentId,
        date,
        status: e.status,
      })
      .onConflictDoUpdate({
        target: [attendanceTable.studentId, attendanceTable.date],
        set: { status: e.status },
      });
  }
  const students = await db
    .select()
    .from(studentsTable)
    .where(eq(studentsTable.classId, classId))
    .orderBy(sql`${studentsTable.classRollNo} ASC NULLS LAST`, studentsTable.lastName);
  const existing = await db
    .select()
    .from(attendanceTable)
    .where(
      and(eq(attendanceTable.classId, classId), eq(attendanceTable.date, date)),
    );
  const byStudent = new Map(existing.map((e) => [e.studentId, e.status]));
  res.json(
    SaveAttendanceResponse.parse({
      classId,
      className: cls.name,
      date: new Date(date),
      entries: students.map((s) => ({
        studentId: s.id,
        studentName: `${s.firstName} ${s.lastName}`,
        admissionNo: s.admissionNo,
        status: (byStudent.get(s.id) ?? "unmarked") as
          | "present"
          | "absent"
          | "late"
          | "excused"
          | "halfday"
          | "leave"
          | "holiday"
          | "unmarked",
      })),
    }),
  );
});

async function serializeExam(schoolId: string, id: string) {
  const [e] = await db
    .select()
    .from(examsTable)
    .where(and(eq(examsTable.schoolId, schoolId), eq(examsTable.id, id)));
  if (!e) return null;
  let termName: string | null = null;
  let subjectName: string | null = null;
  let className: string | null = null;
  let multiClassIds: string[] | null = null;
  let multiClassNames: string[] | null = null;
  if (e.termId) {
    const [t] = await db.select().from(termsTable)
      .where(and(eq(termsTable.schoolId, schoolId), eq(termsTable.id, e.termId)));
    termName = t?.name ?? null;
  }
  if (e.subjectId) {
    const [s] = await db.select().from(subjectsTable)
      .where(and(eq(subjectsTable.schoolId, schoolId), eq(subjectsTable.id, e.subjectId)));
    subjectName = s?.name ?? null;
  }
  if (e.classId) {
    const [c] = await db.select().from(classesTable)
      .where(and(eq(classesTable.schoolId, schoolId), eq(classesTable.id, e.classId)));
    className = c?.name ?? null;
  }
  if ((e as any).multiClassIds) {
    try {
      const ids: string[] = JSON.parse((e as any).multiClassIds);
      if (ids.length > 0) {
        multiClassIds = ids;
        const rows = await db.select({ id: classesTable.id, name: classesTable.name })
          .from(classesTable)
          .where(and(eq(classesTable.schoolId, schoolId), inArray(classesTable.id, ids)));
        multiClassNames = ids.map(id => rows.find(r => r.id === id)?.name ?? id);
      }
    } catch {}
  }
  return {
    id: e.id,
    schoolId: e.schoolId,
    name: e.name,
    termId: e.termId ?? null,
    termName,
    subjectId: e.subjectId ?? null,
    subjectName,
    classId: e.classId ?? null,
    className,
    multiClassIds,
    multiClassNames,
    sectionId: e.sectionId ?? null,
    maxMarks: e.maxMarks,
    passingMarks: e.passingMarks ?? null,
    date: e.date ? new Date(e.date) : null,
    category: e.category ?? null,
    examType: e.examType ?? null,
    status: e.status ?? "draft",
    venue: e.venue ?? null,
    duration: e.duration ?? null,
    description: e.description ?? null,
    startDate: e.startDate ? new Date(e.startDate) : null,
    endDate: e.endDate ? new Date(e.endDate) : null,
    resultDate: e.resultDate ? new Date(e.resultDate) : null,
    finalWeightage: e.finalWeightage ?? null,
  };
}

// GET /exams
router.get("/exams", async (req, res): Promise<void> => {
  const q = ListExamsQueryParams.safeParse(req.query);
  if (!q.success) { res.status(400).json({ error: q.error.message }); return; }
  const ctx = getCtx(req);
  const conds = [eq(examsTable.schoolId, ctx.schoolId!)];
  if (q.data.classId) conds.push(or(eq(examsTable.classId, q.data.classId), isNull(examsTable.classId))!);
  if (q.data.sectionId) conds.push(eq(examsTable.sectionId!, q.data.sectionId));
  if (q.data.subjectId) conds.push(eq(examsTable.subjectId!, q.data.subjectId));
  if (q.data.termId) conds.push(eq(examsTable.termId, q.data.termId));
  if (q.data.category) conds.push(eq(examsTable.category, q.data.category));
  if (q.data.examType) conds.push(eq(examsTable.examType!, q.data.examType));
  if (q.data.status) conds.push(eq(examsTable.status, q.data.status));
  const exams = await db.select().from(examsTable).where(and(...conds)).orderBy(examsTable.createdAt);
  const data = await Promise.all(exams.map((e) => serializeExam(ctx.schoolId!, e.id)));
  res.json(ListExamsResponse.parse(data));
});

// POST /exams
router.post("/exams", async (req, res): Promise<void> => {
  const parsed = CreateExamBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const ctx = getCtx(req);
  const b = parsed.data as any;
  const multiIds: string[] | null = Array.isArray(b.multiClassIds) && b.multiClassIds.length > 0 ? b.multiClassIds : null;
  const [e] = await db.insert(examsTable).values({
    schoolId: ctx.schoolId!,
    name: b.name,
    termId: b.termId ?? null,
    subjectId: b.subjectId ?? null,
    classId: multiIds ? null : (b.classId ?? null),
    sectionId: b.sectionId ?? null,
    maxMarks: b.maxMarks,
    passingMarks: b.passingMarks ?? null,
    date: b.date ? (b.date as Date).toISOString().slice(0, 10) : null,
    category: b.category ?? "test",
    examType: b.examType ?? null,
    status: b.status ?? "draft",
    venue: b.venue ?? null,
    duration: b.duration ?? null,
    description: b.description ?? null,
    startDate: b.startDate ? (b.startDate as Date).toISOString().slice(0, 10) : null,
    endDate: b.endDate ? (b.endDate as Date).toISOString().slice(0, 10) : null,
    resultDate: b.resultDate ? (b.resultDate as Date).toISOString().slice(0, 10) : null,
    finalWeightage: b.finalWeightage ?? null,
    multiClassIds: multiIds ? JSON.stringify(multiIds) : null,
  } as any).returning();
  res.status(201).json(ListExamsResponse.element.parse(await serializeExam(ctx.schoolId!, e.id)));
});

// GET /exams/stats — per-exam grade counts, MUST be before /:examId
router.get("/exams/stats", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const exams = await db.select({ id: examsTable.id, classId: examsTable.classId }).from(examsTable).where(eq(examsTable.schoolId, ctx.schoolId!));
  if (!exams.length) { res.json({}); return; }
  const examIds = exams.map(e => e.id);

  // Grade rows for attended/absent counts
  const rows = await db.select().from(gradesTable).where(and(eq(gradesTable.schoolId, ctx.schoolId!), inArray(gradesTable.examId, examIds)));

  // Class student counts (total enrollment per classId)
  const classIds = [...new Set(exams.map(e => e.classId).filter(Boolean))] as string[];
  const studentRows = classIds.length
    ? await db.select({ classId: studentsTable.classId }).from(studentsTable).where(and(eq(studentsTable.schoolId, ctx.schoolId!), inArray(studentsTable.classId, classIds)))
    : [];
  const classCounts: Record<string, number> = {};
  for (const s of studentRows) { if (s.classId) classCounts[s.classId] = (classCounts[s.classId] ?? 0) + 1; }

  const stats: Record<string, { total: number; attended: number; absent: number }> = {};
  for (const e of exams) {
    stats[e.id] = { total: e.classId ? (classCounts[e.classId] ?? 0) : 0, attended: 0, absent: 0 };
  }
  for (const r of rows) {
    if (!stats[r.examId]) stats[r.examId] = { total: 0, attended: 0, absent: 0 };
    if (r.isAbsent) stats[r.examId].absent++; else stats[r.examId].attended++;
  }
  res.json(stats);
});

// GET /exams/analytics — MUST be before /:examId
router.get("/exams/analytics", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const allExams = await db.select().from(examsTable).where(eq(examsTable.schoolId, ctx.schoolId!));
  const today = new Date().toISOString().slice(0, 10);
  // Upcoming: future-dated exams OR open/scheduled exams with no date
  const upcoming = allExams
    .filter(e => (e.date && e.date >= today) || (!e.date && (e.status === "open" || e.status === "scheduled")))
    .sort((a, b) => {
      if (a.date && b.date) return a.date.localeCompare(b.date);
      if (a.date) return -1;
      if (b.date) return 1;
      return 0;
    })
    .slice(0, 5);
  const upcomingIds = new Set(upcoming.map(e => e.id));
  // Recent: exams with a past/today date, excluding anything in upcoming
  const recent = allExams
    .filter(e => !upcomingIds.has(e.id) && (!e.date || e.date <= today))
    .sort((a, b) => {
      const da = a.date ?? a.createdAt?.toISOString().slice(0, 10) ?? "";
      const db2 = b.date ?? b.createdAt?.toISOString().slice(0, 10) ?? "";
      return db2.localeCompare(da);
    })
    .slice(0, 5);
  const [recentSerialized, upcomingSerialized] = await Promise.all([
    Promise.all(recent.map(e => serializeExam(ctx.schoolId!, e.id))),
    Promise.all(upcoming.map(e => serializeExam(ctx.schoolId!, e.id))),
  ]);
  res.json({
    totalExams: allExams.length,
    testCount: allExams.filter(e => !e.termId).length,
    termExamCount: allExams.filter(e => !!e.termId).length,
    completedCount: allExams.filter(e => e.status === "completed" || e.status === "result_declared").length,
    pendingResultCount: allExams.filter(e => e.status === "completed").length,
    avgPassRate: null,
    recentExams: recentSerialized.filter(Boolean),
    upcomingExams: upcomingSerialized.filter(Boolean),
  });
});

// POST /exams/ai-remarks — MUST be before /:examId
router.post("/exams/ai-remarks", async (req, res): Promise<void> => {
  const schema = z.object({
    examId: z.string(),
    examName: z.string(),
    subjectName: z.string().nullish(),
    entries: z.array(z.object({
      studentId: z.string(),
      studentName: z.string(),
      marks: z.number().nullish(),
      maxMarks: z.number(),
      isAbsent: z.boolean().default(false),
    })),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const { examName, subjectName, entries } = parsed.data;

  const baseUrl = process.env.AI_INTEGRATIONS_OPENAI_BASE_URL;
  const apiKey = process.env.AI_INTEGRATIONS_OPENAI_API_KEY;
  if (!baseUrl || !apiKey) {
    const remarks = entries.map(e => {
      if (e.isAbsent) return { studentId: e.studentId, remark: `${e.studentName} was absent for this examination.` };
      const pct = e.marks != null ? (e.marks / e.maxMarks) * 100 : null;
      if (pct == null) return { studentId: e.studentId, remark: "No marks recorded." };
      if (pct >= 90) return { studentId: e.studentId, remark: `${e.studentName} has shown excellent performance. Keep up the outstanding work!` };
      if (pct >= 75) return { studentId: e.studentId, remark: `${e.studentName} has performed very well. Continue this good effort.` };
      if (pct >= 60) return { studentId: e.studentId, remark: `${e.studentName} has performed satisfactorily. There is room for improvement.` };
      if (pct >= 40) return { studentId: e.studentId, remark: `${e.studentName} needs to work harder. Please focus on weak areas.` };
      return { studentId: e.studentId, remark: `${e.studentName} requires significant improvement. Please seek extra help.` };
    });
    res.json({ remarks, classSummary: null });
    return;
  }

  const summaries = entries.map(e => {
    if (e.isAbsent) return `${e.studentName}: Absent`;
    const pct = e.marks != null ? Math.round((e.marks / e.maxMarks) * 100) : null;
    return `${e.studentName}: ${e.marks ?? "N/A"}/${e.maxMarks}${pct != null ? ` (${pct}%)` : ""}`;
  }).join("\n");

  try {
    const aiRes = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gpt-5-mini",
        messages: [{ role: "user", content: `You are a school teacher writing brief constructive remarks.\nExam: ${examName}${subjectName ? ` (${subjectName})` : ""}\n\nResults:\n${summaries}\n\nFor each student write a 1-2 sentence constructive remark. Respond with JSON: {"remarks":[{"studentName":"...","remark":"..."}],"classSummary":"..."}` }],
        max_tokens: 800,
        response_format: { type: "json_object" },
      }),
    });
    const aiData = await aiRes.json() as any;
    const content = aiData.choices?.[0]?.message?.content ?? '{"remarks":[],"classSummary":null}';
    const result = JSON.parse(content) as { remarks: Array<{ studentName: string; remark: string }>; classSummary: string | null };
    const nameToId = new Map(entries.map(e => [e.studentName, e.studentId]));
    res.json({
      remarks: (result.remarks ?? []).map(r => ({ studentId: nameToId.get(r.studentName) ?? "", remark: r.remark })),
      classSummary: result.classSummary ?? null,
    });
  } catch {
    res.status(500).json({ error: "AI generation failed" });
  }
});

// PATCH /exams/:examId
router.patch("/exams/:examId", async (req, res): Promise<void> => {
  const { examId } = req.params as { examId: string };
  const parsed = CreateExamBody.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const ctx = getCtx(req);
  const b = parsed.data as any;
  const upd: Record<string, unknown> = {};
  if (b.name !== undefined) upd.name = b.name;
  if (b.termId !== undefined) upd.termId = b.termId ?? null;
  if (b.subjectId !== undefined) upd.subjectId = b.subjectId ?? null;
  if (b.multiClassIds !== undefined) {
    const multiIds = Array.isArray(b.multiClassIds) && b.multiClassIds.length > 0 ? b.multiClassIds : null;
    (upd as any).multiClassIds = multiIds ? JSON.stringify(multiIds) : null;
    if (multiIds) upd.classId = null; else if (b.classId !== undefined) upd.classId = b.classId ?? null;
  } else if (b.classId !== undefined) upd.classId = b.classId ?? null;
  if (b.sectionId !== undefined) upd.sectionId = b.sectionId ?? null;
  if (b.maxMarks !== undefined) upd.maxMarks = b.maxMarks;
  if (b.passingMarks !== undefined) upd.passingMarks = b.passingMarks ?? null;
  if (b.date !== undefined) upd.date = b.date ? (b.date as Date).toISOString().slice(0, 10) : null;
  if (b.category !== undefined) upd.category = b.category ?? "test";
  if (b.examType !== undefined) upd.examType = b.examType ?? null;
  if (b.status !== undefined) upd.status = b.status ?? "draft";
  if (b.venue !== undefined) upd.venue = b.venue ?? null;
  if (b.duration !== undefined) upd.duration = b.duration ?? null;
  if (b.description !== undefined) upd.description = b.description ?? null;
  if (b.startDate !== undefined) upd.startDate = b.startDate ? (b.startDate as Date).toISOString().slice(0, 10) : null;
  if (b.endDate !== undefined) upd.endDate = b.endDate ? (b.endDate as Date).toISOString().slice(0, 10) : null;
  if (b.resultDate !== undefined) upd.resultDate = b.resultDate ? (b.resultDate as Date).toISOString().slice(0, 10) : null;
  if (b.finalWeightage !== undefined) upd.finalWeightage = b.finalWeightage ?? null;
  const [updated] = await db.update(examsTable).set(upd)
    .where(and(eq(examsTable.schoolId, ctx.schoolId!), eq(examsTable.id, examId))).returning();
  if (!updated) { res.status(404).json({ error: "Exam not found" }); return; }
  res.json(ListExamsResponse.element.parse(await serializeExam(ctx.schoolId!, updated.id)));
});

// GET /exams/class-overview?classId=xxx&examId=yyy(optional)  — full class results matrix
router.get("/exams/class-overview", async (req, res): Promise<void> => {
  const { classId, examId: filterExamId } = req.query as { classId?: string; examId?: string };
  if (!classId) { res.status(400).json({ error: "classId is required" }); return; }
  const ctx = getCtx(req);
  const schoolId = ctx.schoolId!;

  // Class info
  const [cls] = await db.select().from(classesTable)
    .where(and(eq(classesTable.schoolId, schoolId), eq(classesTable.id, classId)));
  if (!cls) { res.status(404).json({ error: "Class not found" }); return; }

  // All students in class
  const students = await db.select().from(studentsTable)
    .where(and(eq(studentsTable.schoolId, schoolId), eq(studentsTable.classId, classId)))
    .orderBy(sql`${studentsTable.classRollNo} ASC NULLS LAST`, studentsTable.lastName);

  const studentIds = students.map(s => s.id);

  // Section names for students
  const studentSectionIds = [...new Set(students.map(s => s.sectionId).filter(Boolean))] as string[];
  const sectionMap = new Map<string, string>();
  if (studentSectionIds.length > 0) {
    const secRows = await db.select({ id: sectionsTable.id, name: sectionsTable.name })
      .from(sectionsTable)
      .where(and(eq(sectionsTable.schoolId, schoolId), inArray(sectionsTable.id, studentSectionIds)));
    secRows.forEach(sec => sectionMap.set(sec.id, sec.name));
  }

  // Find ALL grades for these students (discovers exams entered via Marks Entry regardless of exam.classId)
  let allGrades = studentIds.length > 0
    ? await db.select().from(gradesTable)
        .where(and(eq(gradesTable.schoolId, schoolId), inArray(gradesTable.studentId, studentIds)))
    : [];

  // Collect all unique examIds from grades + exams directly linked to class
  const directExamRows = await db.select().from(examsTable)
    .where(and(eq(examsTable.schoolId, schoolId), eq(examsTable.classId, classId)))
    .orderBy(examsTable.date);

  const gradeExamIds = [...new Set(allGrades.map(g => g.examId))];
  const directExamIds = directExamRows.map(e => e.id);
  const allExamIds = [...new Set([...directExamIds, ...gradeExamIds])];

  // Fetch all relevant exams
  let examRows = allExamIds.length > 0
    ? await db.select().from(examsTable)
        .where(and(eq(examsTable.schoolId, schoolId), inArray(examsTable.id, allExamIds)))
        .orderBy(examsTable.date)
    : [];

  // Apply optional single-exam filter
  if (filterExamId) {
    examRows = examRows.filter(e => e.id === filterExamId);
    const filteredExamIds = new Set(examRows.map(e => e.id));
    allGrades = allGrades.filter(g => filteredExamIds.has(g.examId));
  }

  const examIds = examRows.map(e => e.id);
  const examById = new Map(examRows.map(e => [e.id, e]));

  // Collect all subject IDs (from exam.subjectId AND from grade.subjectId)
  const allSubjectIds = [...new Set([
    ...examRows.map(e => e.subjectId).filter(Boolean) as string[],
    ...allGrades.map(g => g.subjectId).filter(Boolean) as string[],
  ])];
  const subjectMap = new Map<string, string>();
  if (allSubjectIds.length > 0) {
    const subs = await db.select().from(subjectsTable)
      .where(and(eq(subjectsTable.schoolId, schoolId), inArray(subjectsTable.id, allSubjectIds)));
    subs.forEach(s => subjectMap.set(s.id, s.name));
  }

  // Grade config
  const gradeConfig = await db.select().from(gradeConfigTable)
    .where(eq(gradeConfigTable.schoolId, schoolId))
    .orderBy(gradeConfigTable.minPercent);

  function gradeLetter(pct: number) {
    if (pct >= 90) return "A+"; if (pct >= 80) return "A"; if (pct >= 70) return "B+";
    if (pct >= 60) return "B";  if (pct >= 50) return "C"; if (pct >= 40) return "D"; return "F";
  }
  function getGrade(pct: number | null) {
    if (pct == null) return null;
    if (gradeConfig.length > 0) {
      const band = gradeConfig.find(b => pct >= b.minPercent && pct <= b.maxPercent);
      return band ? band.label : gradeLetter(pct);
    }
    return gradeLetter(pct);
  }

  // Build columns: each unique (examId, subjectId) combo = one column.
  // Key = "examId:subjectId" (subjectId may be empty string if none).
  // Ordering: by exam date, then by subject name alphabetically.
  const columnMap = new Map<string, {
    key: string; examId: string; subjectId: string | null;
    examName: string; subjectName: string | null; maxMarks: number;
  }>();

  // Seed columns from actual grade rows (captures grades saved with subjectId)
  for (const g of allGrades) {
    const key = `${g.examId}:${g.subjectId ?? ''}`;
    if (!columnMap.has(key)) {
      const exam = examById.get(g.examId);
      if (!exam) continue;
      columnMap.set(key, {
        key, examId: g.examId, subjectId: g.subjectId ?? null,
        examName: exam.name,
        subjectName: g.subjectId ? (subjectMap.get(g.subjectId) ?? null) : null,
        maxMarks: exam.maxMarks,
      });
    }
  }
  // Also seed from exams that have no grades yet
  for (const e of examRows) {
    const key = `${e.id}:${e.subjectId ?? ''}`;
    if (!columnMap.has(key)) {
      columnMap.set(key, {
        key, examId: e.id, subjectId: e.subjectId ?? null,
        examName: e.name,
        subjectName: e.subjectId ? (subjectMap.get(e.subjectId) ?? null) : null,
        maxMarks: e.maxMarks,
      });
    }
  }
  // Suppress the legacy combined (null-subject) column for any exam that
  // already has per-subject columns — keeps the "1st Term" ghost row out.
  const examsWithSubjectCols = new Set(
    [...columnMap.values()].filter(c => c.subjectId).map(c => c.examId)
  );
  for (const [key, col] of columnMap) {
    if (!col.subjectId && examsWithSubjectCols.has(col.examId)) columnMap.delete(key);
  }

  const columns = [...columnMap.values()];

  // Grade lookup: colKey → studentId → grade row
  const gradeMap = new Map<string, Map<string, typeof allGrades[number]>>();
  for (const g of allGrades) {
    const key = `${g.examId}:${g.subjectId ?? ''}`;
    if (!gradeMap.has(key)) gradeMap.set(key, new Map());
    gradeMap.get(key)!.set(g.studentId, g);
  }

  const studentRows = students.map(s => {
    const colResults: Record<string, { marks: number | null; percentage: number | null; grade: string | null; isAbsent: boolean; hasEntry: boolean }> = {};
    let totalMarks = 0; let totalMaxMarks = 0; let hasAny = false;

    for (const col of columns) {
      const g = gradeMap.get(col.key)?.get(s.id);
      const hasEntry = g !== undefined;
      const isAbsent = g?.isAbsent ?? false;
      const marks = hasEntry ? (isAbsent ? null : (g!.marks ?? null)) : null;
      const pct = marks != null ? Math.round((marks / col.maxMarks) * 1000) / 10 : null;
      colResults[col.key] = { marks, percentage: pct, grade: getGrade(pct), isAbsent, hasEntry };
      if (hasEntry) {
        totalMaxMarks += col.maxMarks;
        if (marks != null) { totalMarks += marks; hasAny = true; }
      }
    }

    const overallPercent = totalMaxMarks > 0 && hasAny
      ? Math.round(totalMarks / totalMaxMarks * 1000) / 10 : null;

    return {
      studentId: s.id,
      studentName: `${s.firstName} ${s.lastName}`,
      fatherName: (s as any).fatherName ?? null,
      admissionNo: s.admissionNo ?? null,
      rollNo: (s as any).classRollNo ?? null,
      sectionName: s.sectionId ? (sectionMap.get(s.sectionId) ?? null) : null,
      totalMarks: hasAny ? totalMarks : null,
      totalMaxMarks,
      overallPercent,
      overallGrade: getGrade(overallPercent),
      columns: colResults,
      rank: null as number | null,
    };
  });

  // Rank by total marks desc
  const ranked = [...studentRows].filter(r => r.totalMarks != null)
    .sort((a, b) => (b.totalMarks ?? 0) - (a.totalMarks ?? 0));
  let rv = 1;
  for (let i = 0; i < ranked.length; i++) {
    if (i > 0 && ranked[i].totalMarks !== ranked[i - 1].totalMarks) rv = i + 1;
    const sr = studentRows.find(r => r.studentId === ranked[i].studentId);
    if (sr) sr.rank = rv;
  }

  // Teacher performance: avg % per column
  const teacherPerf: Record<string, { avgPct: number | null }> = {};
  for (const col of columns) {
    const pcts = studentRows.map(s => s.columns[col.key]?.percentage).filter((p): p is number => p != null);
    teacherPerf[col.key] = { avgPct: pcts.length > 0 ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length * 10) / 10 : null };
  }

  res.json({ classId, className: cls.name, filterExamId: filterExamId ?? null, columns, students: studentRows, teacherPerf });
});

// ── GET /exams/student-results  (MUST be before /:examId) ────────────────────
router.get("/exams/student-results", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { studentId, category } = req.query as { studentId?: string; category?: string };
  if (!studentId) { res.status(400).json({ error: "studentId required" }); return; }

  // Load all grades for this student
  const gradeRows = await db.select().from(gradesTable)
    .where(and(eq(gradesTable.schoolId, ctx.schoolId!), eq(gradesTable.studentId, studentId)));

  if (!gradeRows.length) { res.json([]); return; }

  const examIds = [...new Set(gradeRows.map(g => g.examId))];

  // Load matching exams (filter by category if given)
  const examConds = [
    eq(examsTable.schoolId, ctx.schoolId!),
    inArray(examsTable.id, examIds),
  ];
  if (category) examConds.push(eq(examsTable.category, category));
  const exams = await db.select().from(examsTable).where(and(...examConds));
  if (!exams.length) { res.json([]); return; }

  // Load subjects + terms referenced by these exams
  const subjectIds = [...new Set(exams.map(e => e.subjectId).filter(Boolean))] as string[];
  const termIds    = [...new Set(exams.map(e => e.termId).filter(Boolean))] as string[];
  const subjects   = subjectIds.length
    ? await db.select({ id: subjectsTable.id, name: subjectsTable.name }).from(subjectsTable).where(inArray(subjectsTable.id, subjectIds))
    : [];
  const terms      = termIds.length
    ? await db.select({ id: termsTable.id, name: termsTable.name, academicYear: termsTable.academicYear }).from(termsTable).where(inArray(termsTable.id, termIds))
    : [];

  const subjectMap = new Map(subjects.map(s => [s.id, s.name]));
  const termMap    = new Map(terms.map(t => [t.id, t]));
  const gradeMap   = new Map(gradeRows.map(g => [g.examId, g]));

  const rows = exams.map(exam => {
    const g = gradeMap.get(exam.id);
    const marks      = g?.marks ?? null;
    const isAbsent   = g?.isAbsent ?? false;
    const percentage = marks != null && exam.maxMarks ? Math.round((marks / exam.maxMarks) * 100) : null;
    const passed     = marks != null && exam.passingMarks != null ? marks >= (exam.passingMarks / 100) * exam.maxMarks : null;
    const term       = exam.termId ? termMap.get(exam.termId) ?? null : null;
    return {
      examId:        exam.id,
      examName:      exam.name,
      category:      exam.category,
      date:          exam.date ?? exam.startDate ?? null,
      maxMarks:      exam.maxMarks,
      passingMarks:  exam.passingMarks ?? null,
      marks,
      percentage,
      passed,
      isAbsent,
      teacherRemarks: g?.teacherRemarks ?? null,
      subjectId:     exam.subjectId ?? null,
      subjectName:   exam.subjectId ? (subjectMap.get(exam.subjectId) ?? null) : null,
      termId:        exam.termId ?? null,
      termName:      term?.name ?? null,
      academicYear:  term?.academicYear ?? null,
      examType:      exam.examType ?? null,
      status:        exam.status,
    };
  });

  res.json(rows);
});

// ── GET /exams/class-result-cards ────────────────────────────────────────────
router.get("/exams/class-result-cards", async (req, res): Promise<void> => {
  const q = z.object({
    classId: z.string().uuid(),
    termId: z.string().uuid().nullish(),
  }).safeParse(req.query);
  if (!q.success) { res.status(400).json({ error: q.error.message }); return; }
  const ctx = getCtx(req);
  const { classId, termId } = q.data;

  const [cls] = await db.select().from(classesTable)
    .where(and(eq(classesTable.schoolId, ctx.schoolId!), eq(classesTable.id, classId)));
  if (!cls) { res.status(404).json({ error: "Class not found" }); return; }

  let termName: string | null = null;
  if (termId) {
    const [t] = await db.select().from(termsTable).where(eq(termsTable.id, termId));
    termName = t?.name ?? null;
  }

  // School header (name / address / phone / logo) for the result card
  const [school] = await db.select().from(schoolsTable)
    .where(eq(schoolsTable.id, ctx.schoolId!));

  // Current session name
  const [currentSession] = await db.select().from(sessionsTable)
    .where(and(eq(sessionsTable.schoolId, ctx.schoolId!), eq(sessionsTable.isCurrent, true)));

  // Section names map for this class
  const classSections = await db.select().from(sectionsTable)
    .where(and(eq(sectionsTable.schoolId, ctx.schoolId!), eq(sectionsTable.classId, classId)));
  const sectionMap = new Map(classSections.map(s => [s.id, s.name]));

  const students = await db.select().from(studentsTable)
    .where(and(eq(studentsTable.schoolId, ctx.schoolId!), eq(studentsTable.classId, classId)));

  const examConds: Parameters<typeof and>[0][] = [
    eq(examsTable.schoolId, ctx.schoolId!),
    eq(examsTable.classId, classId),
  ];
  if (termId) examConds.push(eq(examsTable.termId, termId));
  const exams = await db.select().from(examsTable).where(and(...examConds));

  // All subjects of this school, so per-subject grade rows resolve to a name.
  const allSchoolSubjects = await db.select().from(subjectsTable)
    .where(eq(subjectsTable.schoolId, ctx.schoolId!));
  const subjectMap = new Map(allSchoolSubjects.map(s => [s.id, s.name]));

  const gradeConfig = await db.select().from(gradeConfigTable)
    .where(eq(gradeConfigTable.schoolId, ctx.schoolId!))
    .orderBy(gradeConfigTable.minPercent);

  function rcGradeLetter(pct: number): string {
    if (gradeConfig.length > 0) {
      for (let i = gradeConfig.length - 1; i >= 0; i--) {
        if (pct >= gradeConfig[i].minPercent) return gradeConfig[i].label;
      }
    }
    if (pct >= 90) return "A+"; if (pct >= 80) return "A"; if (pct >= 70) return "B+";
    if (pct >= 60) return "B"; if (pct >= 50) return "C"; if (pct >= 40) return "D";
    return "F";
  }

  const examIds = exams.map(e => e.id);
  const allGrades = examIds.length
    ? await db.select().from(gradesTable).where(inArray(gradesTable.examId, examIds))
    : [];

  const examById = new Map(exams.map(e => [e.id, e]));

  const studentResults = students.map(student => {
    const subjectSummary = new Map<string, { subjectName: string; obtained: number; max: number; isAbsent: boolean }>();
    let totalObtained = 0;
    let totalMax = 0;

    // One exam covers all subjects of the class; marks are entered per subject,
    // so each grade row carries its own subjectId. Group rows by subject.
    const studentGrades = allGrades.filter(g => g.studentId === student.id && examById.has(g.examId));
    // Exams that already have per-subject grades for this student — used to ignore
    // any legacy "combined" (no-subject) grade so it doesn't show as an extra row.
    const examsWithSubjectGrades = new Set(studentGrades.filter(g => g.subjectId).map(g => g.examId));
    for (const grade of studentGrades) {
      if (!grade.subjectId && examsWithSubjectGrades.has(grade.examId)) continue;
      const exam = examById.get(grade.examId)!;
      const subKey = grade.subjectId ?? `__exam_${grade.examId}`;
      const subName = grade.subjectId
        ? (subjectMap.get(grade.subjectId) ?? "Subject")
        : exam.name;

      if (!subjectSummary.has(subKey)) {
        subjectSummary.set(subKey, { subjectName: subName, obtained: 0, max: 0, isAbsent: false });
      }
      const entry = subjectSummary.get(subKey)!;
      entry.max += exam.maxMarks;
      totalMax += exam.maxMarks;

      const isAbsent = grade.isAbsent ?? false;
      const marks = grade.marks ?? null;
      if (!isAbsent && marks != null) {
        entry.obtained += marks;
        totalObtained += marks;
      }
      if (isAbsent) entry.isAbsent = true;
    }

    const percentage = totalMax > 0
      ? Math.round((totalObtained / totalMax) * 1000) / 10
      : null;

    return {
      studentId: student.id,
      studentName: `${student.firstName} ${student.lastName}`,
      rollNo: student.classRollNo ?? null,
      fatherName: student.guardianName ?? null,
      admissionNo: student.admissionNo ?? null,
      photoUrl: student.photoUrl ?? null,
      gender: student.gender ?? null,
      sectionName: student.sectionId ? (sectionMap.get(student.sectionId) ?? null) : null,
      subjects: Array.from(subjectSummary.entries()).map(([, d]) => {
        const pct = d.max > 0 ? Math.round((d.obtained / d.max) * 1000) / 10 : null;
        return {
          subjectName: d.subjectName,
          obtained: d.obtained,
          max: d.max,
          percentage: pct,
          grade: d.max > 0 ? rcGradeLetter((d.obtained / d.max) * 100) : null,
          status: d.isAbsent ? "ABSENT" : (pct != null && pct >= 40 ? "PASS" : "FAIL"),
          isAbsent: d.isAbsent,
        };
      }),
      totalObtained,
      totalMax,
      percentage,
      grade: percentage != null ? rcGradeLetter(percentage) : null,
      result: percentage != null && percentage >= 40 ? "PASS" : "FAIL",
      rank: 0,
    };
  });

  // Fetch attendance for all students in the class
  const studentIds = students.map(s => s.id);
  const allAttendance = studentIds.length
    ? await db.select().from(attendanceTable).where(and(
        eq(attendanceTable.schoolId, ctx.schoolId!),
        eq(attendanceTable.classId, classId),
        inArray(attendanceTable.studentId, studentIds),
      ))
    : [];
  // Total unique school days recorded for this class
  const uniqueDates = new Set(allAttendance.map(a => a.date));
  const totalDays = uniqueDates.size;

  // Build a map: studentId → attendance stats
  const attendanceByStudent = new Map<string, { present: number; late: number; absent: number }>();
  for (const sid of studentIds) attendanceByStudent.set(sid, { present: 0, late: 0, absent: 0 });
  for (const att of allAttendance) {
    const entry = attendanceByStudent.get(att.studentId);
    if (!entry) continue;
    if (att.status === "present") entry.present++;
    else if (att.status === "late") entry.late++;
    else if (att.status === "absent") entry.absent++;
  }

  // Enrich student results with attendance + remarks
  const studentResultsFull = studentResults.map(sr => {
    const att = attendanceByStudent.get(sr.studentId) ?? { present: 0, late: 0, absent: 0 };
    const presentDays = att.present + att.late;
    const attPercent = totalDays > 0 ? Math.round((presentDays / totalDays) * 1000) / 10 : null;

    // Collect teacher remarks from grades for this student
    const remarksList = allGrades
      .filter(g => g.studentId === sr.studentId && g.teacherRemarks)
      .map(g => g.teacherRemarks!)
      .filter((r, i, arr) => arr.indexOf(r) === i);

    return {
      ...sr,
      attendance: {
        totalDays,
        presentDays,
        lateDays: att.late,
        absentDays: att.absent,
        percentage: attPercent,
      },
      teacherRemarks: remarksList.join(" • ") || null,
    };
  });

  studentResultsFull.sort((a, b) => b.totalObtained - a.totalObtained);
  let rv = 1;
  for (let i = 0; i < studentResultsFull.length; i++) {
    if (i > 0 && studentResultsFull[i].totalObtained !== studentResultsFull[i - 1].totalObtained) rv = i + 1;
    studentResultsFull[i].rank = rv;
  }

  res.json({
    classId,
    className: cls.name,
    termId: termId ?? null,
    termName,
    sessionName: currentSession?.name ?? null,
    school: {
      name: school?.name ?? null,
      address: school?.address ?? null,
      phone: school?.phone ?? null,
      logoUrl: school?.logoUrl ?? null,
    },
    totalStudents: studentResultsFull.length,
    totalDays,
    students: studentResultsFull,
  });
});

// ── MONTESSORI ASSESSMENT MODULE ────────────────────────────────────────────

// GET /montessori/domains
router.get("/montessori/domains", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const rows = await db.execute(sql`SELECT id, name, skills_description AS "skillsDescription", order_index AS "orderIndex" FROM montessori_domains WHERE school_id = ${ctx.schoolId!}::uuid ORDER BY order_index, created_at`);
  res.json(rows.rows);
});

// POST /montessori/domains
router.post("/montessori/domains", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { name, skillsDescription, orderIndex } = req.body as { name: string; skillsDescription?: string; orderIndex?: number };
  if (!name) { res.status(400).json({ error: "name is required" }); return; }
  const rows = await db.execute(sql`INSERT INTO montessori_domains (school_id, name, skills_description, order_index) VALUES (${ctx.schoolId!}::uuid, ${name}, ${skillsDescription ?? null}, ${orderIndex ?? 0}) RETURNING id, name, skills_description AS "skillsDescription", order_index AS "orderIndex"`);
  res.status(201).json(rows.rows[0]);
});

// PUT /montessori/domains/:domainId
router.put("/montessori/domains/:domainId", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { domainId } = req.params as { domainId: string };
  const { name, skillsDescription, orderIndex } = req.body as { name: string; skillsDescription?: string; orderIndex?: number };
  await db.execute(sql`UPDATE montessori_domains SET name = ${name}, skills_description = ${skillsDescription ?? null}, order_index = ${orderIndex ?? 0} WHERE id = ${domainId}::uuid AND school_id = ${ctx.schoolId!}::uuid`);
  res.json({ ok: true });
});

// DELETE /montessori/domains/:domainId
router.delete("/montessori/domains/:domainId", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { domainId } = req.params as { domainId: string };
  await db.execute(sql`DELETE FROM montessori_entries WHERE domain_id = ${domainId}::uuid AND school_id = ${ctx.schoolId!}::uuid`);
  await db.execute(sql`DELETE FROM montessori_domains WHERE id = ${domainId}::uuid AND school_id = ${ctx.schoolId!}::uuid`);
  res.sendStatus(204);
});

// POST /montessori/seed-domains
router.post("/montessori/seed-domains", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const defaults = [
    { name: "Language & Literacy", skills: "Letter Recognition, Phonics, Vocabulary, Speaking, Storytelling", idx: 0 },
    { name: "Mathematics", skills: "Number Recognition, Counting, Sorting, Shapes, Patterns", idx: 1 },
    { name: "Practical Life", skills: "Self-Care, Independence, Responsibility, Organization", idx: 2 },
    { name: "Sensorial Development", skills: "Observation, Matching, Classification, Sensory Activities", idx: 3 },
    { name: "Social & Emotional Development", skills: "Sharing, Cooperation, Confidence, Respect", idx: 4 },
    { name: "Physical Development", skills: "Fine Motor Skills, Gross Motor Skills, Coordination", idx: 5 },
    { name: "Creative Arts", skills: "Drawing, Coloring, Craft Work, Creativity", idx: 6 },
    { name: "Islamic / Moral Values", skills: "Manners, Dua Memorization, Good Behavior", idx: 7 },
    { name: "General Knowledge", skills: "Environment Awareness, Community Helpers, Nature", idx: 8 },
    { name: "Technology Awareness", skills: "Basic Computer & Digital Learning Activities", idx: 9 },
  ];
  for (const d of defaults) {
    await db.execute(sql`INSERT INTO montessori_domains (school_id, name, skills_description, order_index) VALUES (${ctx.schoolId!}::uuid, ${d.name}, ${d.skills}, ${d.idx})`);
  }
  res.json({ ok: true, count: defaults.length });
});

// GET /montessori/entries?examId=&classId=&sectionId=
router.get("/montessori/entries", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { examId, classId, sectionId } = req.query as { examId?: string; classId?: string; sectionId?: string };
  if (!examId || !classId) { res.status(400).json({ error: "examId and classId required" }); return; }
  const baseWhere = and(
    eq(studentsTable.schoolId, ctx.schoolId!),
    eq(studentsTable.classId, classId),
    ...(sectionId ? [eq(studentsTable.sectionId, sectionId)] : []),
  );
  const students = await db.select({
    id: studentsTable.id, firstName: studentsTable.firstName, lastName: studentsTable.lastName,
    admissionNo: studentsTable.admissionNo, classRollNo: studentsTable.classRollNo, sectionId: studentsTable.sectionId,
  }).from(studentsTable).where(baseWhere)
    .orderBy(sql`${studentsTable.classRollNo} ASC NULLS LAST`, studentsTable.lastName);

  const allEntries = (await db.execute(sql`SELECT student_id AS "studentId", domain_id AS "domainId", rating FROM montessori_entries WHERE school_id = ${ctx.schoolId!}::uuid AND exam_id = ${examId}::uuid`)).rows;
  const allMetas  = (await db.execute(sql`SELECT student_id AS "studentId", teacher_remarks AS "teacherRemarks", learning_habits AS "learningHabits", attendance_pct AS "attendancePct" FROM montessori_meta WHERE school_id = ${ctx.schoolId!}::uuid AND exam_id = ${examId}::uuid`)).rows;

  const studentIds = new Set(students.map(s => s.id));
  const entries = (allEntries as any[]).filter(e => studentIds.has(e.studentId));
  const metas   = (allMetas  as any[]).filter(m => studentIds.has(m.studentId));
  res.json({ students, entries, metas });
});

// POST /montessori/entries/save
router.post("/montessori/entries/save", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { examId, studentId, ratings } = req.body as { examId: string; studentId: string; ratings: { domainId: string; rating: string | null }[] };
  for (const r of ratings) {
    if (r.rating) {
      await db.execute(sql`INSERT INTO montessori_entries (school_id, exam_id, student_id, domain_id, rating) VALUES (${ctx.schoolId!}::uuid, ${examId}::uuid, ${studentId}::uuid, ${r.domainId}::uuid, ${r.rating}) ON CONFLICT (school_id, exam_id, student_id, domain_id) DO UPDATE SET rating = EXCLUDED.rating`);
    } else {
      await db.execute(sql`DELETE FROM montessori_entries WHERE school_id = ${ctx.schoolId!}::uuid AND exam_id = ${examId}::uuid AND student_id = ${studentId}::uuid AND domain_id = ${r.domainId}::uuid`);
    }
  }
  res.json({ ok: true });
});

// POST /montessori/meta
router.post("/montessori/meta", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { examId, studentId, teacherRemarks, learningHabits, attendancePct } = req.body as { examId: string; studentId: string; teacherRemarks?: string; learningHabits?: Record<string, string>; attendancePct?: number };
  await db.execute(sql`INSERT INTO montessori_meta (school_id, exam_id, student_id, teacher_remarks, learning_habits, attendance_pct) VALUES (${ctx.schoolId!}::uuid, ${examId}::uuid, ${studentId}::uuid, ${teacherRemarks ?? null}, ${JSON.stringify(learningHabits ?? {})}::jsonb, ${attendancePct ?? null}) ON CONFLICT (school_id, exam_id, student_id) DO UPDATE SET teacher_remarks = EXCLUDED.teacher_remarks, learning_habits = EXCLUDED.learning_habits, attendance_pct = EXCLUDED.attendance_pct`);
  res.json({ ok: true });
});

// POST /montessori/ai-remarks
router.post("/montessori/ai-remarks", async (req, res): Promise<void> => {
  const { studentName, domains, habits, attendancePct } = req.body as {
    studentName: string;
    domains: { name: string; rating: string | null }[];
    habits: { name: string; rating: string | null }[];
    attendancePct?: number | null;
  };

  const LABEL: Record<string, string> = {
    "A+": "Outstanding", "A": "Excellent", "B+": "Very Good",
    "B": "Good", "C": "Developing", "D": "Needs Support",
  };

  const domainLines = domains.map(d => `  - ${d.name}: ${d.rating ? `${d.rating} (${LABEL[d.rating] ?? d.rating})` : "Not assessed"}`).join("\n");
  const habitLines  = habits.map(h => `  - ${h.name}: ${h.rating ? `${h.rating} (${LABEL[h.rating] ?? h.rating})` : "Not assessed"}`).join("\n");
  const attLine     = attendancePct != null ? `\nAttendance: ${attendancePct}%` : "";

  const prompt = `You are an experienced Montessori teacher writing a warm, constructive, and personalised report card remark for a young student.

Student: ${studentName}${attLine}

Assessment Domain Ratings:
${domainLines}

Learning Habit Ratings:
${habitLines}

Write 2-3 sentences of teacher remarks that:
- Address the student by first name (use just the first name if the full name is given)
- Highlight genuine strengths from the domain and habit ratings
- Offer one gentle, encouraging area of growth
- Use warm, age-appropriate, parent-friendly language
- Do NOT mention specific rating codes like A+/B/C — describe qualities instead

Respond with valid JSON: {"remark": "..."}`;

  const baseUrl = process.env.AI_INTEGRATIONS_OPENAI_BASE_URL;
  const apiKey  = process.env.AI_INTEGRATIONS_OPENAI_API_KEY;

  if (!baseUrl || !apiKey) {
    // Fallback: rule-based remark
    const topDomains   = domains.filter(d => d.rating === "A+" || d.rating === "A").map(d => d.name);
    const weakDomains  = domains.filter(d => d.rating === "C"  || d.rating === "D").map(d => d.name);
    const firstName    = studentName.split(" ")[0];
    let remark = `${firstName} has shown great effort during this assessment period.`;
    if (topDomains.length) remark += ` Particularly impressive progress was observed in ${topDomains.slice(0, 2).join(" and ")}.`;
    if (weakDomains.length) remark += ` With continued encouragement and practice, ${firstName} can further develop in ${weakDomains[0]}.`;
    else remark += ` Keep up the wonderful work!`;
    res.json({ remark });
    return;
  }

  try {
    const aiRes = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        max_tokens: 300,
        response_format: { type: "json_object" },
      }),
    });
    const aiData = await aiRes.json() as any;
    const content = aiData.choices?.[0]?.message?.content ?? '{"remark":""}';
    const result = JSON.parse(content) as { remark: string };
    res.json({ remark: result.remark ?? "" });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ── END MONTESSORI ────────────────────────────────────────────────────────────

// DELETE /exams/:examId
router.delete("/exams/:examId", async (req, res): Promise<void> => {
  const params = DeleteExamParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const ctx = getCtx(req);
  await db.delete(gradesTable).where(and(eq(gradesTable.schoolId, ctx.schoolId!), eq(gradesTable.examId, params.data.examId)));
  await db.delete(examsTable).where(and(eq(examsTable.schoolId, ctx.schoolId!), eq(examsTable.id, params.data.examId)));
  res.sendStatus(204);
});

// GET /exams/:examId/results
router.get("/exams/:examId/results", async (req, res): Promise<void> => {
  const { examId } = req.params as { examId: string };
  const ctx = getCtx(req);
  const exam = await serializeExam(ctx.schoolId!, examId);
  if (!exam) { res.status(404).json({ error: "Exam not found" }); return; }

  const gradeConfig = await db.select().from(gradeConfigTable)
    .where(eq(gradeConfigTable.schoolId, ctx.schoolId!))
    .orderBy(gradeConfigTable.minPercent);

  const multiIds = (exam as any).multiClassIds as string[] | null;
  const students = exam.classId
    ? await db.select().from(studentsTable).where(eq(studentsTable.classId, exam.classId)).orderBy(sql`${studentsTable.classRollNo} ASC NULLS LAST`, studentsTable.lastName)
    : multiIds && multiIds.length > 0
      ? await db.select().from(studentsTable).where(inArray(studentsTable.classId, multiIds)).orderBy(sql`${studentsTable.classRollNo} ASC NULLS LAST`, studentsTable.lastName)
      : [];
  const gradeRows = await db.select().from(gradesTable).where(eq(gradesTable.examId, exam.id));
  // One exam covers all subjects; marks are entered per subject, so each student
  // can have several grade rows. Group them and sum across subjects per student.
  const gradesByStudent = new Map<string, typeof gradeRows>();
  for (const g of gradeRows) {
    const arr = gradesByStudent.get(g.studentId) ?? [];
    arr.push(g);
    gradesByStudent.set(g.studentId, arr);
  }
  // passingMarks is stored as a PERCENTAGE (set at exam creation); fallback 40%
  const passingPercent = exam.passingMarks ?? 40;

  const entries = students.map(s => {
    const sg = gradesByStudent.get(s.id) ?? [];
    // Ignore a legacy combined (no-subject) grade when per-subject grades exist.
    const hasSubjectGrades = sg.some(g => g.subjectId);
    const counted = sg.filter(g => !(hasSubjectGrades && !g.subjectId));

    let totalMarks: number | null = null;
    let maxTotalMarks = 0;
    let anyPresent = false;
    let anyAbsent = false;
    for (const g of counted) {
      maxTotalMarks += exam.maxMarks;
      if (g.isAbsent) { anyAbsent = true; continue; }
      if (g.marks != null) { totalMarks = (totalMarks ?? 0) + g.marks; anyPresent = true; }
    }

    // Absent only when there is an entry, nothing present, and an absent flag.
    const isAbsent = counted.length > 0 && !anyPresent && anyAbsent;
    const marks = isAbsent ? null : totalMarks;
    const pct = (marks != null && maxTotalMarks > 0)
      ? Math.round((marks / maxTotalMarks) * 1000) / 10
      : null;
    const isPass = !isAbsent && pct != null && pct >= passingPercent;
    let grade: string | null = null;
    let gpa: number | null = null;
    if (pct != null) {
      if (gradeConfig.length > 0) {
        const band = gradeConfig.find(b => pct >= b.minPercent && pct <= b.maxPercent);
        if (band) { grade = band.label; gpa = band.gpa; }
        else grade = gradeLetter(pct);
      } else {
        grade = gradeLetter(pct);
      }
    }
    const remarks = counted.map(g => g.teacherRemarks).filter(Boolean).join("; ") || null;
    return {
      studentId: s.id,
      studentName: `${s.firstName} ${s.lastName}`,
      rollNumber: s.admissionNo ?? null,
      totalMarks: marks,
      maxTotalMarks,
      percentage: pct,
      grade,
      gpa,
      isPass,
      isAbsent,
      teacherRemarks: remarks,
      rank: null as number | null,
    };
  });

  // Representative full max = the largest per-student total (all subjects entered).
  const fullMaxMarks = entries.reduce((m, e) => Math.max(m, e.maxTotalMarks), exam.maxMarks);
  const passingMarks = Math.round((passingPercent / 100) * fullMaxMarks * 10) / 10;

  const ranked = entries.filter(e => e.percentage != null && !e.isAbsent)
    .sort((a, b) => (b.percentage ?? 0) - (a.percentage ?? 0));
  let rankVal = 1;
  for (let i = 0; i < ranked.length; i++) {
    if (i > 0 && ranked[i].percentage !== ranked[i - 1].percentage) rankVal = i + 1;
    const entry = entries.find(e => e.studentId === ranked[i].studentId);
    if (entry) entry.rank = rankVal;
  }

  const present = entries.filter(e => !e.isAbsent && e.totalMarks != null);
  const classAvgPercent = present.length > 0
    ? Math.round(present.reduce((s, e) => s + (e.percentage ?? 0), 0) / present.length * 10) / 10
    : null;

  res.json({
    examId: exam.id, examName: exam.name, className: exam.className,
    maxMarks: fullMaxMarks, passingMarks, passingPercent,
    totalStudents: entries.length,
    passedStudents: entries.filter(e => e.isPass).length,
    failedStudents: entries.filter(e => !e.isAbsent && e.totalMarks != null && !e.isPass).length,
    absentStudents: entries.filter(e => e.isAbsent).length,
    classAvgPercent,
    passRate: entries.length > 0
      ? Math.round(entries.filter(e => e.isPass).length / entries.length * 1000) / 10
      : null,
    entries,
  });
});

router.get("/grades", async (req, res): Promise<void> => {
  const q = GetGradeRosterQueryParams.safeParse(req.query);
  if (!q.success) { res.status(400).json({ error: q.error.message }); return; }
  const ctx = getCtx(req);
  const exam = await serializeExam(ctx.schoolId!, q.data.examId);
  if (!exam) { res.status(404).json({ error: "Exam not found" }); return; }
  const rosterClassId = (req.query.classId as string | undefined) || exam.classId || null;
  // Exams are subject-agnostic; marks are entered per subject. Authorize the
  // teacher against the requested subject (not exam.subjectId, which is null).
  const authSubjectId = q.data.subjectId ?? exam.subjectId;
  if (ctx.role === "teacher") {
    if (exam.classId) {
      if (!(await teacherHandlesClass(ctx, exam.classId, authSubjectId))) {
        res.status(403).json({ error: "Forbidden" }); return;
      }
    } else if (rosterClassId) {
      if (!(await teacherHandlesClass(ctx, rosterClassId, authSubjectId))) {
        res.status(403).json({ error: "Forbidden" }); return;
      }
    }
  }
  const rosterMultiIds = (exam as any).multiClassIds as string[] | null;
  const students = exam.classId
    ? await db.select().from(studentsTable).where(eq(studentsTable.classId, exam.classId)).orderBy(sql`${studentsTable.classRollNo} ASC NULLS LAST`, studentsTable.lastName)
    : rosterMultiIds && rosterMultiIds.length > 0
      ? await db.select().from(studentsTable).where(inArray(studentsTable.classId, rosterMultiIds)).orderBy(sql`${studentsTable.classRollNo} ASC NULLS LAST`, studentsTable.lastName)
      : rosterClassId
        ? await db.select().from(studentsTable).where(eq(studentsTable.classId, rosterClassId)).orderBy(sql`${studentsTable.classRollNo} ASC NULLS LAST`, studentsTable.lastName)
        : [];
  const subjectFilter = q.data.subjectId ?? null;
  const gradeRows = await db.select().from(gradesTable).where(
    subjectFilter
      ? and(eq(gradesTable.examId, exam.id), eq(gradesTable.subjectId!, subjectFilter))
      : and(eq(gradesTable.examId, exam.id), sql`${gradesTable.subjectId} IS NULL`)
  );
  const byStudent = new Map(gradeRows.map(g => [g.studentId, g]));
  // Look up section names from each student's own sectionId
  const studentSectionIds = [...new Set(students.map(s => (s as any).sectionId).filter(Boolean))] as string[];
  const sectionRows = studentSectionIds.length > 0
    ? await db.select({ id: sectionsTable.id, name: sectionsTable.name }).from(sectionsTable)
        .where(and(eq(sectionsTable.schoolId, ctx.schoolId!), inArray(sectionsTable.id, studentSectionIds)))
    : [];
  const sectionMap = new Map(sectionRows.map(r => [r.id, r.name]));
  res.json(GetGradeRosterResponse.parse({
    exam,
    entries: students.map(s => {
      const g = byStudent.get(s.id);
      const m = g?.marks ?? null;
      const isAbsent = g?.isAbsent ?? false;
      const sid = (s as any).sectionId as string | null | undefined;
      return {
        studentId: s.id,
        studentName: `${s.firstName} ${s.lastName}`,
        marks: isAbsent ? null : m,
        grade: !isAbsent && m != null ? gradeLetter((m / exam.maxMarks) * 100) : null,
        isAbsent,
        teacherRemarks: g?.teacherRemarks ?? null,
        guardianName: s.guardianName ?? null,
        sectionName: sid ? (sectionMap.get(sid) ?? null) : null,
      };
    }),
  }));
});

router.post("/grades", async (req, res): Promise<void> => {
  const parsed = SaveGradesBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const ctx = getCtx(req);
  const exam = await serializeExam(ctx.schoolId!, parsed.data.examId);
  if (!exam) { res.status(404).json({ error: "Exam not found" }); return; }
  const saveClassId = (req.body.classId as string | undefined) || exam.classId || null;
  // Exams are subject-agnostic; authorize the teacher against the subject being saved.
  const saveAuthSubjectId = parsed.data.subjectId ?? exam.subjectId;
  if (ctx.role === "teacher") {
    if (exam.classId) {
      if (!(await teacherHandlesClass(ctx, exam.classId, saveAuthSubjectId))) {
        res.status(403).json({ error: "Forbidden" }); return;
      }
    } else if (saveClassId) {
      if (!(await teacherHandlesClass(ctx, saveClassId, saveAuthSubjectId))) {
        res.status(403).json({ error: "Forbidden" }); return;
      }
    }
  }
  const examClassStudents = saveClassId
    ? await db.select({ id: studentsTable.id }).from(studentsTable)
        .where(and(eq(studentsTable.schoolId, ctx.schoolId!), eq(studentsTable.classId, saveClassId)))
    : [];
  const validIds = new Set(examClassStudents.map(s => s.id));
  const saveSubjectId = parsed.data.subjectId ?? null;
  for (const e of parsed.data.entries) {
    if (!validIds.has(e.studentId)) continue;
    // Delete existing row for this exact (exam, student, subject) combo, then insert fresh
    const deleteWhere = saveSubjectId
      ? and(eq(gradesTable.examId, exam.id), eq(gradesTable.studentId, e.studentId), eq(gradesTable.subjectId!, saveSubjectId))
      : and(eq(gradesTable.examId, exam.id), eq(gradesTable.studentId, e.studentId), sql`${gradesTable.subjectId} IS NULL`);
    await db.delete(gradesTable).where(deleteWhere);
    await db.insert(gradesTable).values({
      schoolId: ctx.schoolId!,
      examId: exam.id,
      studentId: e.studentId,
      subjectId: saveSubjectId,
      marks: e.marks ?? null,
      isAbsent: e.isAbsent ?? false,
      teacherRemarks: e.teacherRemarks ?? null,
    });
  }
  const students = saveClassId
    ? await db.select().from(studentsTable).where(eq(studentsTable.classId, saveClassId)).orderBy(sql`${studentsTable.classRollNo} ASC NULLS LAST`, studentsTable.lastName)
    : [];
  const gradeRows = await db.select().from(gradesTable).where(
    saveSubjectId
      ? and(eq(gradesTable.examId, exam.id), eq(gradesTable.subjectId!, saveSubjectId))
      : and(eq(gradesTable.examId, exam.id), sql`${gradesTable.subjectId} IS NULL`)
  );
  const byStudent = new Map(gradeRows.map(g => [g.studentId, g]));
  res.json(SaveGradesResponse.parse({
    exam,
    entries: students.map(s => {
      const g = byStudent.get(s.id);
      const m = g?.marks ?? null;
      const isAbsent = g?.isAbsent ?? false;
      return {
        studentId: s.id,
        studentName: `${s.firstName} ${s.lastName}`,
        marks: isAbsent ? null : m,
        grade: !isAbsent && m != null ? gradeLetter((m / exam.maxMarks) * 100) : null,
        isAbsent,
        teacherRemarks: g?.teacherRemarks ?? null,
      };
    }),
  }));
});

router.get(
  "/students/:studentId/report-card",
  async (req, res): Promise<void> => {
    const params = GetReportCardParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const ctx = getCtx(req);
    const [student] = await db
      .select()
      .from(studentsTable)
      .where(
        and(
          eq(studentsTable.schoolId, ctx.schoolId!),
          eq(studentsTable.id, params.data.studentId),
        ),
      );
    if (!student) {
      res.status(404).json({ error: "Student not found" });
      return;
    }
    if (
      ctx.role === "teacher" &&
      (!student.classId || !(await teacherHandlesClass(ctx, student.classId)))
    ) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    let className: string | null = null;
    if (student.classId) {
      const [c] = await db
        .select()
        .from(classesTable)
        .where(eq(classesTable.id, student.classId));
      className = c?.name ?? null;
    }
    const exams = student.classId
      ? await db
          .select()
          .from(examsTable)
          .where(
            and(
              eq(examsTable.schoolId, ctx.schoolId!),
              eq(examsTable.classId, student.classId),
            ),
          )
      : [];
    const examIds = exams.map((e) => e.id);
    const grades = examIds.length
      ? await db
          .select()
          .from(gradesTable)
          .where(
            and(
              eq(gradesTable.studentId, student.id),
              inArray(gradesTable.examId, examIds),
            ),
          )
      : [];
    const gradeByExam = new Map(grades.map((g) => [g.examId, g.marks]));

    const subjectCache = new Map<string, string>();
    const items = [];
    let totalPct = 0;
    let counted = 0;
    let termName: string | null = null;
    for (const e of exams) {
      let subjectName = "General";
      if (e.subjectId) {
        if (!subjectCache.has(e.subjectId)) {
          const [s] = await db
            .select()
            .from(subjectsTable)
            .where(eq(subjectsTable.id, e.subjectId));
          subjectCache.set(e.subjectId, s?.name ?? "General");
        }
        subjectName = subjectCache.get(e.subjectId)!;
      }
      if (e.termId && !termName) {
        const [t] = await db
          .select()
          .from(termsTable)
          .where(eq(termsTable.id, e.termId));
        termName = t?.name ?? null;
      }
      const marks = gradeByExam.get(e.id) ?? null;
      const pct = marks != null ? (marks / e.maxMarks) * 100 : null;
      if (pct != null) {
        totalPct += pct;
        counted += 1;
      }
      items.push({
        subjectName,
        examName: e.name,
        marks,
        maxMarks: e.maxMarks,
        grade: pct != null ? gradeLetter(pct) : null,
      });
    }
    const averagePercent =
      counted > 0 ? Math.round((totalPct / counted) * 10) / 10 : null;
    res.json(
      GetReportCardResponse.parse({
        studentId: student.id,
        studentName: `${student.firstName} ${student.lastName}`,
        className,
        termName,
        items,
        averagePercent,
        overallGrade: averagePercent != null ? gradeLetter(averagePercent) : null,
      }),
    );
  },
);

// ── Grade Config ─────────────────────────────────────────────────────────────

router.get("/grade-config", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const items = await db.select().from(gradeConfigTable)
    .where(eq(gradeConfigTable.schoolId, ctx.schoolId!))
    .orderBy(gradeConfigTable.minPercent);
  res.json(items.map(i => ({
    id: i.id, label: i.label, minPercent: i.minPercent, maxPercent: i.maxPercent,
    gpa: i.gpa, colorHex: i.colorHex ?? null,
  })));
});

router.put("/grade-config", async (req, res): Promise<void> => {
  const schema = z.object({
    items: z.array(z.object({
      label: z.string().min(1),
      minPercent: z.number().min(0).max(100),
      maxPercent: z.number().min(0).max(100),
      gpa: z.number().min(0).max(4),
      colorHex: z.string().nullish(),
    })),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const ctx = getCtx(req);
  await db.delete(gradeConfigTable).where(eq(gradeConfigTable.schoolId, ctx.schoolId!));
  if (parsed.data.items.length > 0) {
    await db.insert(gradeConfigTable).values(
      parsed.data.items.map(i => ({
        schoolId: ctx.schoolId!,
        label: i.label,
        minPercent: i.minPercent,
        maxPercent: i.maxPercent,
        gpa: i.gpa,
        colorHex: i.colorHex ?? null,
      }))
    );
  }
  const updated = await db.select().from(gradeConfigTable)
    .where(eq(gradeConfigTable.schoolId, ctx.schoolId!))
    .orderBy(gradeConfigTable.minPercent);
  res.json(updated.map(i => ({
    id: i.id, label: i.label, minPercent: i.minPercent, maxPercent: i.maxPercent,
    gpa: i.gpa, colorHex: i.colorHex ?? null,
  })));
});

// ── Timetable helpers ────────────────────────────────────────────────────────

async function enrichTimetableRow(
  schoolId: string,
  r: typeof timetableTable.$inferSelect,
) {
  const [c] = await db.select({ id: classesTable.id, name: classesTable.name })
    .from(classesTable)
    .where(and(eq(classesTable.schoolId, schoolId), eq(classesTable.id, r.classId)));
  let subjectName: string | null = null;
  if (r.subjectId) {
    const [s] = await db.select({ name: subjectsTable.name }).from(subjectsTable)
      .where(and(eq(subjectsTable.schoolId, schoolId), eq(subjectsTable.id, r.subjectId)));
    subjectName = s?.name ?? null;
  }
  let roomName: string | null = null;
  if (r.roomId) {
    const [rm] = await db.select({ name: timetableRoomsTable.name }).from(timetableRoomsTable)
      .where(and(eq(timetableRoomsTable.schoolId, schoolId), eq(timetableRoomsTable.id, r.roomId)));
    roomName = rm?.name ?? null;
  }
  return {
    id: r.id,
    schoolId: r.schoolId,
    classId: r.classId,
    className: c?.name ?? "",
    subjectId: r.subjectId ?? null,
    subjectName,
    teacherId: r.teacherId ?? null,
    teacherName: await teacherName(schoolId, r.teacherId),
    dayOfWeek: r.dayOfWeek,
    startTime: r.startTime,
    endTime: r.endTime,
    room: r.room ?? null,
    periodId: r.periodId ?? null,
    roomId: r.roomId ?? null,
    roomName,
    subjectColor: r.subjectColor ?? null,
    notes: r.notes ?? null,
    sectionId: r.sectionId ?? null,
  };
}

const TimetableEntryInputSchema = z.object({
  classId: z.string(),
  subjectId: z.string().nullish(),
  teacherId: z.string().nullish(),
  dayOfWeek: z.number().int().min(1).max(7),
  startTime: z.string(),
  endTime: z.string(),
  room: z.string().nullish(),
  periodId: z.string().nullish(),
  roomId: z.string().nullish(),
  subjectColor: z.string().nullish(),
  notes: z.string().nullish(),
  sectionId: z.string().nullish(),
});

// ── GET /timetable ────────────────────────────────────────────────────────────

router.get("/timetable", async (req, res): Promise<void> => {
  const q = GetTimetableQueryParams.safeParse(req.query);
  if (!q.success) { res.status(400).json({ error: q.error.message }); return; }
  const ctx = getCtx(req);
  const conds = [eq(timetableTable.schoolId, ctx.schoolId!)];
  if (q.data.classId) conds.push(eq(timetableTable.classId, q.data.classId));
  if (ctx.role === "teacher") {
    if (!ctx.staffId) { res.status(403).json({ error: "Forbidden" }); return; }
    conds.push(eq(timetableTable.teacherId, ctx.staffId));
  } else if (q.data.teacherId) {
    conds.push(eq(timetableTable.teacherId, q.data.teacherId));
  }
  const rows = await db.select().from(timetableTable)
    .where(and(...conds))
    .orderBy(timetableTable.dayOfWeek, timetableTable.startTime);
  const data = await Promise.all(rows.map((r) => enrichTimetableRow(ctx.schoolId!, r)));
  res.json(data);
});

// ── POST /timetable ───────────────────────────────────────────────────────────

router.post("/timetable", async (req, res): Promise<void> => {
  const parsed = TimetableEntryInputSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const ctx = getCtx(req);
  const b = parsed.data;
  const [cls] = await db.select({ id: classesTable.id, name: classesTable.name })
    .from(classesTable).where(and(eq(classesTable.schoolId, ctx.schoolId!), eq(classesTable.id, b.classId)));
  if (!cls) { res.status(400).json({ error: "classId does not belong to this school" }); return; }
  const [r] = await db.insert(timetableTable).values({
    schoolId: ctx.schoolId!,
    classId: b.classId,
    subjectId: b.subjectId ?? null,
    teacherId: b.teacherId ?? null,
    dayOfWeek: b.dayOfWeek,
    startTime: b.startTime,
    endTime: b.endTime,
    room: b.room ?? null,
    periodId: b.periodId ?? null,
    roomId: b.roomId ?? null,
    subjectColor: b.subjectColor ?? null,
    notes: b.notes ?? null,
    sectionId: b.sectionId ?? null,
  }).returning();
  res.status(201).json(await enrichTimetableRow(ctx.schoolId!, r));
});

// ── GET /timetable/workload ───────────────────────────────────────────────────

router.get("/timetable/workload", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const rows = await db.select().from(timetableTable)
    .where(eq(timetableTable.schoolId, ctx.schoolId!));
  const byTeacher = new Map<string, { classIds: Set<string>; classNames: Map<string, string>; subjectNames: Set<string>; count: number }>();
  for (const r of rows) {
    if (!r.teacherId) continue;
    if (!byTeacher.has(r.teacherId)) {
      byTeacher.set(r.teacherId, { classIds: new Set(), classNames: new Map(), subjectNames: new Set(), count: 0 });
    }
    const entry = byTeacher.get(r.teacherId)!;
    entry.classIds.add(r.classId);
    entry.count += 1;
  }
  const allClasses = await db.select({ id: classesTable.id, name: classesTable.name })
    .from(classesTable).where(eq(classesTable.schoolId, ctx.schoolId!));
  const classMap = new Map(allClasses.map((c) => [c.id, c.name]));
  const allSubjects = await db.select({ id: subjectsTable.id, name: subjectsTable.name })
    .from(subjectsTable).where(eq(subjectsTable.schoolId, ctx.schoolId!));
  const subjectMap = new Map(allSubjects.map((s) => [s.id, s.name]));
  for (const r of rows) {
    if (!r.teacherId || !r.subjectId) continue;
    const entry = byTeacher.get(r.teacherId);
    if (!entry) continue;
    const subjectName = subjectMap.get(r.subjectId);
    if (subjectName) entry.subjectNames.add(subjectName);
    const className = classMap.get(r.classId);
    if (className) entry.classNames.set(r.classId, className);
  }
  const result = await Promise.all(
    Array.from(byTeacher.entries()).map(async ([tid, d]) => ({
      teacherId: tid,
      teacherName: (await teacherName(ctx.schoolId!, tid)) ?? tid,
      periodsPerWeek: d.count,
      classNames: Array.from(d.classNames.values()),
      subjectNames: Array.from(d.subjectNames),
    })),
  );
  result.sort((a, b) => b.periodsPerWeek - a.periodsPerWeek);
  res.json(result);
});

// ── GET/POST /timetable/periods ───────────────────────────────────────────────

router.get("/timetable/periods", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const periods = await db.select().from(timetablePeriodsTable)
    .where(eq(timetablePeriodsTable.schoolId, ctx.schoolId!))
    .orderBy(timetablePeriodsTable.sequence, timetablePeriodsTable.startTime);
  res.json(periods);
});

router.post("/timetable/periods", async (req, res): Promise<void> => {
  const schema = z.object({
    name: z.string(),
    startTime: z.string(),
    endTime: z.string(),
    isBreak: z.boolean().optional().default(false),
    sequence: z.number().int().optional().default(1),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const ctx = getCtx(req);
  const [r] = await db.insert(timetablePeriodsTable).values({
    schoolId: ctx.schoolId!,
    name: parsed.data.name,
    startTime: parsed.data.startTime,
    endTime: parsed.data.endTime,
    isBreak: parsed.data.isBreak,
    sequence: parsed.data.sequence,
  }).returning();
  res.status(201).json(r);
});

router.put("/timetable/periods/:periodId", async (req, res): Promise<void> => {
  const schema = z.object({
    name: z.string().optional(),
    startTime: z.string().optional(),
    endTime: z.string().optional(),
    isBreak: z.boolean().optional(),
    sequence: z.number().int().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const ctx = getCtx(req);
  const { periodId } = req.params as { periodId: string };
  const [r] = await db.update(timetablePeriodsTable)
    .set(parsed.data)
    .where(and(eq(timetablePeriodsTable.schoolId, ctx.schoolId!), eq(timetablePeriodsTable.id, periodId)))
    .returning();
  if (!r) { res.status(404).json({ error: "Not found" }); return; }
  res.json(r);
});

router.delete("/timetable/periods/:periodId", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { periodId } = req.params as { periodId: string };
  await db.delete(timetablePeriodsTable)
    .where(and(eq(timetablePeriodsTable.schoolId, ctx.schoolId!), eq(timetablePeriodsTable.id, periodId)));
  res.sendStatus(204);
});

// ── GET/POST/DELETE /timetable/rooms ─────────────────────────────────────────

router.get("/timetable/rooms", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const rooms = await db.select().from(timetableRoomsTable)
    .where(eq(timetableRoomsTable.schoolId, ctx.schoolId!))
    .orderBy(timetableRoomsTable.name);
  res.json(rooms);
});

router.post("/timetable/rooms", async (req, res): Promise<void> => {
  const schema = z.object({
    name: z.string(),
    type: z.string().optional().default("classroom"),
    capacity: z.number().int().nullish(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const ctx = getCtx(req);
  const [r] = await db.insert(timetableRoomsTable).values({
    schoolId: ctx.schoolId!,
    name: parsed.data.name,
    type: parsed.data.type,
    capacity: parsed.data.capacity ?? null,
  }).returning();
  res.status(201).json(r);
});

router.delete("/timetable/rooms/:roomId", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { roomId } = req.params as { roomId: string };
  await db.delete(timetableRoomsTable)
    .where(and(eq(timetableRoomsTable.schoolId, ctx.schoolId!), eq(timetableRoomsTable.id, roomId)));
  res.sendStatus(204);
});

// ── POST /timetable/bulk ──────────────────────────────────────────────────────

router.post("/timetable/bulk", async (req, res): Promise<void> => {
  const schema = z.object({
    classId: z.string(),
    clearExisting: z.boolean().optional().default(false),
    entries: z.array(TimetableEntryInputSchema),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const ctx = getCtx(req);
  const { classId, clearExisting, entries } = parsed.data;
  let cleared = 0;
  if (clearExisting) {
    const del = await db.delete(timetableTable)
      .where(and(eq(timetableTable.schoolId, ctx.schoolId!), eq(timetableTable.classId, classId)));
    cleared = del.rowCount ?? 0;
  }
  if (entries.length > 0) {
    await db.insert(timetableTable).values(
      entries.map((e) => ({
        schoolId: ctx.schoolId!,
        classId,
        subjectId: e.subjectId ?? null,
        teacherId: e.teacherId ?? null,
        dayOfWeek: e.dayOfWeek,
        startTime: e.startTime,
        endTime: e.endTime,
        room: e.room ?? null,
        periodId: e.periodId ?? null,
        roomId: e.roomId ?? null,
        subjectColor: e.subjectColor ?? null,
        notes: e.notes ?? null,
        sectionId: e.sectionId ?? null,
      })),
    );
  }
  res.json({ created: entries.length, cleared });
});

// ── PUT /timetable/:entryId ───────────────────────────────────────────────────

router.put("/timetable/:entryId", async (req, res): Promise<void> => {
  const parsed = TimetableEntryInputSchema.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const ctx = getCtx(req);
  const { entryId } = req.params as { entryId: string };
  const update: Record<string, unknown> = {};
  const b = parsed.data;
  if (b.subjectId !== undefined) update.subjectId = b.subjectId ?? null;
  if (b.teacherId !== undefined) update.teacherId = b.teacherId ?? null;
  if (b.dayOfWeek !== undefined) update.dayOfWeek = b.dayOfWeek;
  if (b.startTime !== undefined) update.startTime = b.startTime;
  if (b.endTime !== undefined) update.endTime = b.endTime;
  if (b.room !== undefined) update.room = b.room ?? null;
  if (b.periodId !== undefined) update.periodId = b.periodId ?? null;
  if (b.roomId !== undefined) update.roomId = b.roomId ?? null;
  if (b.subjectColor !== undefined) update.subjectColor = b.subjectColor ?? null;
  if (b.notes !== undefined) update.notes = b.notes ?? null;
  if (b.sectionId !== undefined) update.sectionId = b.sectionId ?? null;
  const [r] = await db.update(timetableTable)
    .set(update)
    .where(and(eq(timetableTable.schoolId, ctx.schoolId!), eq(timetableTable.id, entryId)))
    .returning();
  if (!r) { res.status(404).json({ error: "Not found" }); return; }
  res.json(await enrichTimetableRow(ctx.schoolId!, r));
});

// ── DELETE /timetable/:entryId ────────────────────────────────────────────────

router.delete("/timetable/:entryId", async (req, res): Promise<void> => {
  const params = DeleteTimetableEntryParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const ctx = getCtx(req);
  await db.delete(timetableTable)
    .where(and(eq(timetableTable.schoolId, ctx.schoolId!), eq(timetableTable.id, params.data.entryId)));
  res.sendStatus(204);
});

export default router;
