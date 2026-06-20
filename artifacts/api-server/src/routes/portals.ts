import { Router, type IRouter } from "express";
import { eq, and, inArray, desc, sql } from "drizzle-orm";
import {
  db,
  staffTable,
  staffAttendanceTable,
  staffAssessmentsTable,
  studentsTable,
  classesTable,
  subjectsTable,
  timetableTable,
  attendanceTable,
  examsTable,
  gradesTable,
  feeInvoicesTable,
  guardianStudentsTable,
  guardiansTable,
  announcementsTable,
  announcementReadsTable,
  notificationLogsTable,
  notificationLogReadsTable,
  payrollRecordsTable,
  salaryStructuresTable,
  schoolsTable,
  hrSettingsTable,
  sectionsTable,
} from "@workspace/db";
import {
  GetTeacherSummaryResponse,
  GetTeacherClassesResponse,
  GetStudentSummaryResponse,
  GetStudentTimetableResponse,
  GetStudentAttendanceResponse,
  GetStudentGradesResponse,
  GetParentSummaryResponse,
  GetParentChildrenResponse,
} from "@workspace/api-zod";
import {
  requireSchool,
  requireActiveSchool,
  requireRole,
  getCtx,
  gradeLetter,
  type AppCtx,
} from "../lib/auth";

const router: IRouter = Router();

router.use(requireSchool);
router.use(requireActiveSchool);
router.use((req, res, next) => {
  if (req.path.startsWith("/teacher/")) {
    return requireRole("teacher")(req, res, next);
  }
  if (req.path.startsWith("/student/")) {
    return requireRole("student")(req, res, next);
  }
  if (req.path.startsWith("/parent/")) {
    return requireRole("parent")(req, res, next);
  }
  next();
});

async function staffFullName(staffId: string): Promise<string> {
  const [s] = await db.select().from(staffTable).where(eq(staffTable.id, staffId));
  return s ? `${s.firstName} ${s.lastName}` : "Teacher";
}

async function staffPhotoUrl(staffId: string): Promise<string | null> {
  const [s] = await db.select({ photoUrl: staffTable.photoUrl }).from(staffTable).where(eq(staffTable.id, staffId));
  return s?.photoUrl ?? null;
}

async function staffAssessmentScore(staffId: string): Promise<{ score: number | null; grade: string | null }> {
  const [latest] = await db
    .select({
      overallPercent: staffAssessmentsTable.overallPercent,
      overallGrade: staffAssessmentsTable.overallGrade,
    })
    .from(staffAssessmentsTable)
    .where(and(eq(staffAssessmentsTable.staffId, staffId), eq(staffAssessmentsTable.status, "completed")))
    .orderBy(desc(staffAssessmentsTable.updatedAt))
    .limit(1);
  if (!latest || latest.overallPercent == null) return { score: null, grade: null };
  return {
    score: parseFloat(latest.overallPercent.toFixed(2)),
    grade: latest.overallGrade ?? null,
  };
}

async function serializeTimetableRows(
  rows: (typeof timetableTable.$inferSelect)[],
) {
  return Promise.all(
    rows.map(async (r) => {
      const [c] = await db
        .select()
        .from(classesTable)
        .where(eq(classesTable.id, r.classId));
      let subjectName: string | null = null;
      if (r.subjectId) {
        const [s] = await db
          .select()
          .from(subjectsTable)
          .where(eq(subjectsTable.id, r.subjectId));
        subjectName = s?.name ?? null;
      }
      let teacherName: string | null = null;
      if (r.teacherId) teacherName = await staffFullName(r.teacherId);
      return {
        id: r.id,
        schoolId: r.schoolId,
        classId: r.classId,
        className: c?.name ?? "",
        subjectId: r.subjectId,
        subjectName,
        teacherId: r.teacherId,
        teacherName,
        dayOfWeek: r.dayOfWeek,
        startTime: r.startTime,
        endTime: r.endTime,
        room: r.room,
      };
    }),
  );
}

async function teacherClasses(ctx: AppCtx) {
  if (!ctx.staffId) return [];

  // Homeroom classes where this teacher is the class teacher
  const homeroomClasses = await db
    .select()
    .from(classesTable)
    .where(
      and(
        eq(classesTable.schoolId, ctx.schoolId!),
        eq(classesTable.classTeacherId, ctx.staffId),
      ),
    );
  const homeroomIds = new Set(homeroomClasses.map((c) => c.id));

  // Classes where this teacher is the incharge
  const inchargeClasses = await db
    .select()
    .from(classesTable)
    .where(
      and(
        eq(classesTable.schoolId, ctx.schoolId!),
        eq(classesTable.inchargeId, ctx.staffId),
      ),
    );
  const inchargeIds = new Set(inchargeClasses.map((c) => c.id));

  // Classes assigned via timetable entries (subject teacher)
  const timetableRows = await db
    .select({ classId: timetableTable.classId, subjectId: timetableTable.subjectId })
    .from(timetableTable)
    .where(
      and(
        eq(timetableTable.schoolId, ctx.schoolId!),
        eq(timetableTable.teacherId, ctx.staffId),
      ),
    );
  const timetableClassIds = [...new Set(timetableRows.map((r) => r.classId).filter(Boolean))] as string[];

  // Build a map: classId -> Set of subjectIds from timetable
  const classSubjectIds = new Map<string, Set<string>>();
  for (const row of timetableRows) {
    if (!row.classId) continue;
    if (!classSubjectIds.has(row.classId)) classSubjectIds.set(row.classId, new Set());
    if (row.subjectId) classSubjectIds.get(row.classId)!.add(row.subjectId);
  }

  // Merge all sources, de-duplicate by id
  const seenIds = new Set<string>();
  const mergedBase = [...homeroomClasses, ...inchargeClasses].filter((c) => {
    if (seenIds.has(c.id)) return false;
    seenIds.add(c.id);
    return true;
  });

  const timetableOnlyIds = timetableClassIds.filter((id) => !seenIds.has(id));
  const timetableClasses = timetableOnlyIds.length
    ? await db
        .select()
        .from(classesTable)
        .where(
          and(
            eq(classesTable.schoolId, ctx.schoolId!),
            inArray(classesTable.id, timetableOnlyIds),
          ),
        )
    : [];

  // Fetch all subject names in one query
  const allSubjectIds = [...new Set([...classSubjectIds.values()].flatMap((s) => [...s]))];
  const subjectRows = allSubjectIds.length
    ? await db.select({ id: subjectsTable.id, name: subjectsTable.name }).from(subjectsTable).where(inArray(subjectsTable.id, allSubjectIds))
    : [];
  const subjectMap = new Map(subjectRows.map((s) => [s.id, s.name]));

  const allClasses = [...mergedBase, ...timetableClasses];
  const teacherName = await staffFullName(ctx.staffId!);

  // Fetch all sections for these classes in one query
  const allClassIds = allClasses.map((c) => c.id);
  const allSectionsRows = allClassIds.length
    ? await db.select({ classId: sectionsTable.classId, name: sectionsTable.name, displayOrder: sectionsTable.displayOrder })
        .from(sectionsTable)
        .where(and(eq(sectionsTable.schoolId, ctx.schoolId!), inArray(sectionsTable.classId, allClassIds)))
        .orderBy(sectionsTable.displayOrder)
    : [];
  const classSectionsMap = new Map<string, string[]>();
  for (const row of allSectionsRows) {
    if (!classSectionsMap.has(row.classId)) classSectionsMap.set(row.classId, []);
    classSectionsMap.get(row.classId)!.push(row.name);
  }

  return Promise.all(
    allClasses.map(async (c) => {
      const students = await db
        .select()
        .from(studentsTable)
        .where(eq(studentsTable.classId, c.id));
      const fee = c.fee ?? 0;
      const studentCount = students.length;
      let inchargeName: string | null = null;
      if (c.inchargeId) {
        const [inc] = await db.select().from(staffTable).where(eq(staffTable.id, c.inchargeId));
        if (inc) inchargeName = `${inc.firstName} ${inc.lastName}`;
      }

      // Roles this teacher has in this class
      const roles: string[] = [];
      if (homeroomIds.has(c.id)) roles.push("class_teacher");
      if (inchargeIds.has(c.id) && !roles.includes("class_teacher")) roles.push("incharge");
      if (classSubjectIds.has(c.id)) roles.push("subject_teacher");
      if (roles.length === 0) roles.push("subject_teacher");

      // Subjects this teacher teaches in this class
      const subjectIdSet = classSubjectIds.get(c.id) ?? new Set<string>();
      const subjects = [...subjectIdSet].map((id) => subjectMap.get(id) ?? "").filter(Boolean);

      // Sections assigned to this class
      const classSections = classSectionsMap.get(c.id) ?? [];

      return {
        id: c.id,
        schoolId: c.schoolId,
        name: c.name,
        gradeLevel: c.gradeLevel,
        section: c.section,
        classSections,
        classTeacherId: c.classTeacherId,
        classTeacherName: teacherName,
        inchargeId: c.inchargeId ?? null,
        inchargeName,
        academicYear: c.academicYear,
        examMarkingSystem: c.examMarkingSystem ?? null,
        sequence: c.sequence ?? null,
        fee,
        totalFee: fee * studentCount,
        budget: 0,
        studentCount,
        roles,
        subjects,
      };
    }),
  );
}

router.get("/teacher/summary", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const classes = await teacherClasses(ctx);
  const studentCount = classes.reduce((sum, c) => sum + c.studentCount, 0);
  const today = new Date().getDay();
  const ttRows = ctx.staffId
    ? await db
        .select()
        .from(timetableTable)
        .where(
          and(
            eq(timetableTable.schoolId, ctx.schoolId!),
            eq(timetableTable.teacherId, ctx.staffId),
            eq(timetableTable.dayOfWeek, today),
          ),
        )
        .orderBy(timetableTable.startTime)
    : [];
  const assessment = ctx.staffId ? await staffAssessmentScore(ctx.staffId) : { score: 100, grade: "A+" };
  res.json(
    GetTeacherSummaryResponse.parse({
      teacherName: ctx.staffId ? await staffFullName(ctx.staffId) : "Teacher",
      photoUrl: ctx.staffId ? await staffPhotoUrl(ctx.staffId) : null,
      assessmentScore: assessment.score,
      assessmentGrade: assessment.grade,
      classCount: classes.length,
      studentCount,
      todayTimetable: await serializeTimetableRows(ttRows),
      classes,
    }),
  );
});

router.get("/teacher/classes", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  res.json(GetTeacherClassesResponse.parse(await teacherClasses(ctx)));
});

router.post("/teacher/leave-apply", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  if (!ctx.schoolId || !ctx.staffId) { res.status(403).json({ error: "Forbidden" }); return; }
  const { leaveType, fromDate, toDate, reason } = req.body ?? {};
  if (!leaveType || !fromDate || !toDate) { res.status(400).json({ error: "leaveType, fromDate, toDate required" }); return; }
  await db.execute(
    sql`INSERT INTO staff_leave_applications (school_id, staff_id, leave_type, from_date, to_date, reason)
        VALUES (${ctx.schoolId}, ${ctx.staffId}, ${leaveType}, ${fromDate}, ${toDate}, ${reason ?? null})`
  );
  res.json({ ok: true });
});

router.get("/teacher/leave-quota", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  if (!ctx.schoolId) { res.status(403).json({ error: "Forbidden" }); return; }

  // Fetch configured leave types
  const [row] = await db.select().from(hrSettingsTable)
    .where(and(eq(hrSettingsTable.schoolId, ctx.schoolId), eq(hrSettingsTable.section, "leave")));
  let types: any[] = [];
  if (row) { try { const d = JSON.parse(row.data); types = d.types ?? []; } catch {} }

  // Count approved days used this calendar year per type for this staff member
  const usedRows = ctx.staffId ? (await db.execute(
    sql`SELECT leave_type, SUM(to_date - from_date + 1)::int AS used_days
        FROM staff_leave_applications
        WHERE staff_id = ${ctx.staffId}
          AND school_id = ${ctx.schoolId}
          AND status = 'approved'
          AND EXTRACT(YEAR FROM from_date) = EXTRACT(YEAR FROM CURRENT_DATE)
        GROUP BY leave_type`
  ) as any) : { rows: [] };
  const usedMap: Record<string, number> = {};
  for (const r of (usedRows.rows ?? usedRows)) usedMap[r.leave_type] = Number(r.used_days) || 0;

  const enabledTypes = types.filter((t: any) => t.enabled);
  const typesWithRemaining = enabledTypes.map((t: any) => ({
    key: t.key, label: t.label, quota: Number(t.quota) || 0,
    used: usedMap[t.key] ?? 0,
    remaining: Math.max(0, (Number(t.quota) || 0) - (usedMap[t.key] ?? 0)),
  }));
  const totalQuota = enabledTypes.reduce((s: number, t: any) => s + (Number(t.quota) || 0), 0);
  const totalUsed  = typesWithRemaining.reduce((s: number, t: any) => s + t.used, 0);
  const totalRemaining = Math.max(0, totalQuota - totalUsed);

  res.json({ types: typesWithRemaining, totalQuota: totalQuota || null, totalUsed, totalRemaining });
});

router.get("/teacher/my-leaves", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  if (!ctx.schoolId || !ctx.staffId) { res.status(403).json({ error: "Forbidden" }); return; }
  const rows = await db.execute(
    sql`SELECT id, leave_type, from_date, to_date, reason, status, admin_note, created_at
        FROM staff_leave_applications
        WHERE staff_id = ${ctx.staffId} AND school_id = ${ctx.schoolId}
        ORDER BY created_at DESC`
  ) as any;
  res.json((rows.rows ?? rows).map((r: any) => ({
    id: r.id,
    leaveType: r.leave_type,
    fromDate: r.from_date?.toISOString?.()?.slice(0, 10) ?? String(r.from_date).slice(0, 10),
    toDate:   r.to_date?.toISOString?.()?.slice(0, 10)   ?? String(r.to_date).slice(0, 10),
    reason: r.reason ?? "",
    status: r.status,
    adminNote: r.admin_note ?? "",
    appliedAt: r.created_at?.toISOString?.()?.slice(0, 10) ?? String(r.created_at).slice(0, 10),
  })));
});

router.get("/teacher/payslips", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  if (!ctx.schoolId) { res.status(403).json({ error: "Forbidden" }); return; }

  // Resolve staffId — may be null if membership.linkedStaffId wasn't set
  let staffId = ctx.staffId;
  if (!staffId && ctx.user?.email) {
    const [s] = await db
      .select({ id: staffTable.id })
      .from(staffTable)
      .where(and(eq(staffTable.schoolId, ctx.schoolId), eq(staffTable.email, ctx.user.email)))
      .limit(1);
    staffId = s?.id ?? null;
  }
  if (!staffId) { res.status(403).json({ error: "No linked staff record" }); return; }

  const [school] = await db
    .select({ name: schoolsTable.name, logoUrl: schoolsTable.logoUrl, address: schoolsTable.address })
    .from(schoolsTable)
    .where(eq(schoolsTable.id, ctx.schoolId));

  const [staffRow] = await db
    .select({
      firstName: staffTable.firstName,
      lastName: staffTable.lastName,
      jobTitle: staffTable.designation,
      department: staffTable.department,
      employeeId: staffTable.employeeId,
    })
    .from(staffTable)
    .where(eq(staffTable.id, staffId));

  const [salaryStructure] = await db
    .select()
    .from(salaryStructuresTable)
    .where(and(eq(salaryStructuresTable.staffId, staffId), eq(salaryStructuresTable.isActive, true)))
    .orderBy(desc(salaryStructuresTable.createdAt))
    .limit(1);

  const payslips = await db
    .select()
    .from(payrollRecordsTable)
    .where(and(eq(payrollRecordsTable.staffId, staffId), eq(payrollRecordsTable.schoolId, ctx.schoolId)))
    .orderBy(desc(payrollRecordsTable.month));

  res.json({ school, staff: staffRow, salaryStructure: salaryStructure ?? null, payslips });
});

async function studentMetrics(schoolId: string, studentId: string) {
  const attendance = await db
    .select()
    .from(attendanceTable)
    .where(
      and(
        eq(attendanceTable.schoolId, schoolId),
        eq(attendanceTable.studentId, studentId),
      ),
    );
  const present = attendance.filter(
    (a) => a.status === "present" || a.status === "late",
  ).length;
  const attendanceRate =
    attendance.length > 0
      ? Math.round((present / attendance.length) * 100)
      : 100;

  const grades = await db
    .select()
    .from(gradesTable)
    .where(
      and(
        eq(gradesTable.schoolId, schoolId),
        eq(gradesTable.studentId, studentId),
      ),
    );
  let totalPct = 0;
  let counted = 0;
  for (const g of grades) {
    if (g.marks == null) continue;
    const [exam] = await db
      .select()
      .from(examsTable)
      .where(eq(examsTable.id, g.examId));
    if (!exam) continue;
    totalPct += (g.marks / exam.maxMarks) * 100;
    counted += 1;
  }
  const averagePercent =
    counted > 0 ? Math.round((totalPct / counted) * 10) / 10 : null;

  const invoices = await db
    .select()
    .from(feeInvoicesTable)
    .where(
      and(
        eq(feeInvoicesTable.schoolId, schoolId),
        eq(feeInvoicesTable.studentId, studentId),
      ),
    );
  const feesDue = invoices.reduce(
    (sum, i) => sum + (i.amount - i.amountPaid),
    0,
  );
  return { attendanceRate, averagePercent, feesDue };
}

router.get("/student/summary", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  if (!ctx.studentId) {
    res.status(404).json({ error: "No student linked" });
    return;
  }
  const [student] = await db
    .select()
    .from(studentsTable)
    .where(eq(studentsTable.id, ctx.studentId));
  let className: string | null = null;
  if (student?.classId) {
    const [c] = await db
      .select()
      .from(classesTable)
      .where(eq(classesTable.id, student.classId));
    className = c?.name ?? null;
  }
  const metrics = await studentMetrics(ctx.schoolId!, ctx.studentId);
  const today = new Date().getDay();
  const ttRows =
    student?.classId != null
      ? await db
          .select()
          .from(timetableTable)
          .where(
            and(
              eq(timetableTable.schoolId, ctx.schoolId!),
              eq(timetableTable.classId, student.classId),
              eq(timetableTable.dayOfWeek, today),
            ),
          )
          .orderBy(timetableTable.startTime)
      : [];

  const grades = await db
    .select()
    .from(gradesTable)
    .where(eq(gradesTable.studentId, ctx.studentId));
  const recentGrades = [];
  for (const g of grades.slice(0, 8)) {
    const [exam] = await db
      .select()
      .from(examsTable)
      .where(eq(examsTable.id, g.examId));
    if (!exam) continue;
    let subjectName = "General";
    if (exam.subjectId) {
      const [s] = await db
        .select()
        .from(subjectsTable)
        .where(eq(subjectsTable.id, exam.subjectId));
      subjectName = s?.name ?? "General";
    }
    recentGrades.push({
      subjectName,
      examName: exam.name,
      marks: g.marks,
      maxMarks: exam.maxMarks,
      grade:
        g.marks != null
          ? gradeLetter((g.marks / exam.maxMarks) * 100)
          : null,
    });
  }

  res.json(
    GetStudentSummaryResponse.parse({
      studentName: student
        ? `${student.firstName} ${student.lastName}`
        : "Student",
      className,
      attendanceRate: metrics.attendanceRate,
      averagePercent: metrics.averagePercent,
      feesDue: metrics.feesDue,
      todayTimetable: await serializeTimetableRows(ttRows),
      recentGrades,
    }),
  );
});

router.get("/student/timetable", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  if (!ctx.studentId) {
    res.status(404).json({ error: "No student linked" });
    return;
  }
  const [student] = await db
    .select()
    .from(studentsTable)
    .where(eq(studentsTable.id, ctx.studentId));
  const rows =
    student?.classId != null
      ? await db
          .select()
          .from(timetableTable)
          .where(
            and(
              eq(timetableTable.schoolId, ctx.schoolId!),
              eq(timetableTable.classId, student.classId),
            ),
          )
          .orderBy(timetableTable.dayOfWeek, timetableTable.startTime)
      : [];
  res.json(
    GetStudentTimetableResponse.parse(await serializeTimetableRows(rows)),
  );
});

router.get("/student/attendance", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  if (!ctx.studentId) {
    res.status(404).json({ error: "No student linked" });
    return;
  }
  const rows = await db
    .select()
    .from(attendanceTable)
    .where(
      and(
        eq(attendanceTable.schoolId, ctx.schoolId!),
        eq(attendanceTable.studentId, ctx.studentId),
      ),
    )
    .orderBy(attendanceTable.date);
  const classNames = new Map<string, string | null>();
  const items = await Promise.all(
    rows.map(async (r) => {
      if (!classNames.has(r.classId)) {
        const [c] = await db
          .select()
          .from(classesTable)
          .where(eq(classesTable.id, r.classId));
        classNames.set(r.classId, c?.name ?? null);
      }
      return {
        date: r.date,
        status: r.status,
        className: classNames.get(r.classId) ?? null,
      };
    }),
  );
  res.json(GetStudentAttendanceResponse.parse(items));
});

router.get("/student/grades", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  if (!ctx.studentId) {
    res.status(404).json({ error: "No student linked" });
    return;
  }
  const grades = await db
    .select()
    .from(gradesTable)
    .where(
      and(
        eq(gradesTable.schoolId, ctx.schoolId!),
        eq(gradesTable.studentId, ctx.studentId),
      ),
    );
  const items = [];
  for (const g of grades) {
    const [exam] = await db
      .select()
      .from(examsTable)
      .where(eq(examsTable.id, g.examId));
    if (!exam) continue;
    let subjectName = "General";
    if (exam.subjectId) {
      const [s] = await db
        .select()
        .from(subjectsTable)
        .where(eq(subjectsTable.id, exam.subjectId));
      subjectName = s?.name ?? "General";
    }
    items.push({
      subjectName,
      examName: exam.name,
      marks: g.marks,
      maxMarks: exam.maxMarks,
      grade:
        g.marks != null ? gradeLetter((g.marks / exam.maxMarks) * 100) : null,
    });
  }
  res.json(GetStudentGradesResponse.parse(items));
});

async function parentChildren(ctx: AppCtx) {
  if (!ctx.guardianId || !ctx.schoolId) return [];
  const links = await db
    .select()
    .from(guardianStudentsTable)
    .where(eq(guardianStudentsTable.guardianId, ctx.guardianId));
  const ids = links.map((l) => l.studentId);
  if (ids.length === 0) return [];
  return db
    .select()
    .from(studentsTable)
    .where(
      and(
        eq(studentsTable.schoolId, ctx.schoolId),
        inArray(studentsTable.id, ids),
      ),
    );
}

router.get("/parent/summary", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const children = await parentChildren(ctx);
  const data = await Promise.all(
    children.map(async (s) => {
      let className: string | null = null;
      if (s.classId) {
        const [c] = await db
          .select()
          .from(classesTable)
          .where(eq(classesTable.id, s.classId));
        className = c?.name ?? null;
      }
      const metrics = await studentMetrics(ctx.schoolId!, s.id);
      return {
        studentId: s.id,
        name: `${s.firstName} ${s.lastName}`,
        className,
        attendanceRate: metrics.attendanceRate,
        averagePercent: metrics.averagePercent,
        feesDue: metrics.feesDue,
      };
    }),
  );
  res.json(
    GetParentSummaryResponse.parse({
      parentName:
        `${ctx.user.firstName ?? ""} ${ctx.user.lastName ?? ""}`.trim() ||
        ctx.user.email,
      children: data,
    }),
  );
});

router.get("/parent/children", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const children = await parentChildren(ctx);
  const data = await Promise.all(
    children.map(async (s) => {
      let className: string | null = null;
      if (s.classId) {
        const [c] = await db
          .select()
          .from(classesTable)
          .where(eq(classesTable.id, s.classId));
        className = c?.name ?? null;
      }
      const metrics = await studentMetrics(ctx.schoolId!, s.id);
      return {
        studentId: s.id,
        name: `${s.firstName} ${s.lastName}`,
        className,
        attendanceRate: metrics.attendanceRate,
        averagePercent: metrics.averagePercent,
        feesDue: metrics.feesDue,
      };
    }),
  );
  res.json(GetParentChildrenResponse.parse(data));
});

// ── Helpers for per-user notification log scoping ─────────────────────────

/**
 * Returns the contact values (email/phone) stored in the school DB for the
 * current portal user.  Notification logs are stored with recipientContact =
 * one of these values, so we can filter to only that user's entries.
 */
async function getUserContacts(ctx: AppCtx): Promise<string[]> {
  const contacts: string[] = [];

  // Always include the Clerk email — it usually matches what's in the school DB
  if (ctx.user.email) contacts.push(ctx.user.email);

  if (ctx.role === "teacher" && ctx.staffId) {
    const [staff] = await db
      .select({ email: staffTable.email, mobile: staffTable.mobileNumber, phone: staffTable.phone })
      .from(staffTable)
      .where(eq(staffTable.id, ctx.staffId));
    if (staff?.email && !contacts.includes(staff.email)) contacts.push(staff.email);
    if (staff?.mobile) contacts.push(staff.mobile);
    if (staff?.phone) contacts.push(staff.phone);
  } else if (ctx.role === "parent" && ctx.guardianId) {
    const [g] = await db
      .select({ email: guardiansTable.email, phone: guardiansTable.phone })
      .from(guardiansTable)
      .where(eq(guardiansTable.id, ctx.guardianId));
    if (g?.email && !contacts.includes(g.email)) contacts.push(g.email);
    if (g?.phone) contacts.push(g.phone);
  } else if (ctx.role === "student" && ctx.studentId) {
    const [student] = await db
      .select({ email: studentsTable.email })
      .from(studentsTable)
      .where(eq(studentsTable.id, ctx.studentId));
    if (student?.email && !contacts.includes(student.email)) contacts.push(student.email);
  }

  return contacts.filter(Boolean);
}

// ── Notification count (unread announcements) ─────────────────────────────

async function visibleAnnouncementIds(ctx: AppCtx): Promise<string[]> {
  const isAdmin = ctx.role === "school_admin";
  const rows = await db
    .select({
      id: announcementsTable.id,
      audience: announcementsTable.audience,
      classId: announcementsTable.classId,
    })
    .from(announcementsTable)
    .where(eq(announcementsTable.schoolId, ctx.schoolId!));

  if (isAdmin) return rows.map((r) => r.id);

  // Build set of classes this user belongs to
  const classIds = new Set<string>();
  if (ctx.role === "student" && ctx.studentId) {
    const [s] = await db
      .select({ classId: studentsTable.classId })
      .from(studentsTable)
      .where(eq(studentsTable.id, ctx.studentId));
    if (s?.classId) classIds.add(s.classId);
  } else if (ctx.role === "parent" && ctx.guardianId) {
    const rows2 = await db
      .select({ classId: studentsTable.classId })
      .from(guardianStudentsTable)
      .innerJoin(studentsTable, eq(studentsTable.id, guardianStudentsTable.studentId))
      .where(eq(guardianStudentsTable.guardianId, ctx.guardianId));
    for (const r of rows2) if (r.classId) classIds.add(r.classId);
  } else if (ctx.role === "teacher" && ctx.staffId) {
    const rows2 = await db
      .select({ id: classesTable.id })
      .from(classesTable)
      .where(and(eq(classesTable.schoolId, ctx.schoolId!), eq(classesTable.classTeacherId, ctx.staffId)));
    for (const r of rows2) classIds.add(r.id);
  }

  return rows
    .filter((r) => {
      if (r.audience === "all") return true;
      if (r.audience === "class") return !!r.classId && classIds.has(r.classId);
      if (ctx.role === "teacher") return r.audience === "teachers";
      if (ctx.role === "student") return r.audience === "students";
      if (ctx.role === "parent") return r.audience === "parents";
      return false;
    })
    .map((r) => r.id);
}

router.get("/portal/notifications", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  if (!ctx.schoolId) { res.json({ items: [] }); return; }
  const visibleIds = await visibleAnnouncementIds(ctx);

  // ── Announcement items ─────────────────────────────────────────────────
  const annItems: {
    id: string; type: "announcement"; title: string; body: string;
    audience: string; channel: null; createdAt: Date; isRead: boolean;
  }[] = [];

  if (visibleIds.length > 0) {
    const reads = await db
      .select({ announcementId: announcementReadsTable.announcementId })
      .from(announcementReadsTable)
      .where(
        and(
          eq(announcementReadsTable.userId, ctx.user.id),
          inArray(announcementReadsTable.announcementId, visibleIds),
        ),
      );
    const readSet = new Set(reads.map((r) => r.announcementId));

    // Fetch newest 10 visible announcements (DB-side ordering + limit)
    const annRows = await db
      .select()
      .from(announcementsTable)
      .where(
        and(
          eq(announcementsTable.schoolId, ctx.schoolId),
          inArray(announcementsTable.id, visibleIds),
        ),
      )
      .orderBy(desc(announcementsTable.createdAt))
      .limit(10);

    for (const r of annRows) {
      annItems.push({
        id: r.id,
        type: "announcement",
        title: r.title,
        body: r.body,
        audience: r.audience,
        channel: null,
        createdAt: r.createdAt,
        isRead: readSet.has(r.id),
      });
    }
  }

  // ── Notification log activity (SMS / Email dispatches for this user) ────
  const logItems: {
    id: string; type: "activity"; title: string; body: string;
    audience: string; channel: string | null; createdAt: Date; isRead: boolean;
  }[] = [];

  if (ctx.role && ctx.role !== "school_admin") {
    // Scope to THIS user's contacts — not role-wide
    const userContacts = await getUserContacts(ctx);
    const logRows = userContacts.length === 0 ? [] : await db
      .select({
        id: notificationLogsTable.id,
        channel: notificationLogsTable.channel,
        status: notificationLogsTable.status,
        createdAt: notificationLogsTable.createdAt,
        announcementId: notificationLogsTable.announcementId,
      })
      .from(notificationLogsTable)
      .where(
        and(
          eq(notificationLogsTable.schoolId, ctx.schoolId),
          inArray(notificationLogsTable.recipientContact, userContacts),
        ),
      )
      .orderBy(desc(notificationLogsTable.createdAt))
      .limit(10);

    if (logRows.length > 0) {
      // Check which log entries this user has already dismissed
      const logIds = logRows.map((l) => l.id);
      const logReads = await db
        .select({ logId: notificationLogReadsTable.logId })
        .from(notificationLogReadsTable)
        .where(
          and(
            eq(notificationLogReadsTable.userId, ctx.user.id),
            inArray(notificationLogReadsTable.logId, logIds),
          ),
        );
      const logReadSet = new Set(logReads.map((r) => r.logId));

      // Resolve announcement titles in bulk
      const annIds = [...new Set(logRows.map((l) => l.announcementId))];
      const annTitleRows = await db
        .select({ id: announcementsTable.id, title: announcementsTable.title })
        .from(announcementsTable)
        .where(inArray(announcementsTable.id, annIds));
      const titleMap = new Map(annTitleRows.map((r) => [r.id, r.title]));

      for (const l of logRows) {
        const annTitle = titleMap.get(l.announcementId) ?? "Announcement";
        logItems.push({
          id: `log-${l.id}`,
          type: "activity",
          title: `${l.channel === "sms" ? "SMS" : "Email"} notification sent`,
          body: annTitle,
          audience: ctx.role,
          channel: l.channel,
          createdAt: l.createdAt,
          isRead: logReadSet.has(l.id),
        });
      }
    }
  }

  // ── Merge, sort newest-first, take top 15 ──────────────────────────────
  const merged = [...annItems, ...logItems].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  ).slice(0, 15);

  res.json({ items: merged });
});

router.get("/portal/notification-count", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  if (!ctx.schoolId) { res.json({ unread: 0 }); return; }

  // ── Unread announcements ───────────────────────────────────────────────
  let annUnread = 0;
  const visibleIds = await visibleAnnouncementIds(ctx);
  if (visibleIds.length > 0) {
    const reads = await db
      .select({ announcementId: announcementReadsTable.announcementId })
      .from(announcementReadsTable)
      .where(
        and(
          eq(announcementReadsTable.userId, ctx.user.id),
          inArray(announcementReadsTable.announcementId, visibleIds),
        ),
      );
    const readIds = new Set(reads.map((r) => r.announcementId));
    annUnread = visibleIds.filter((id) => !readIds.has(id)).length;
  }

  // ── Unread notification log activity (SMS/Email dispatches for this user) ─
  let activityUnread = 0;
  if (ctx.role && ctx.role !== "school_admin") {
    // Scope to THIS user's contacts — not role-wide
    const userContacts = await getUserContacts(ctx);
    const logRows = userContacts.length === 0 ? [] : await db
      .select({ id: notificationLogsTable.id })
      .from(notificationLogsTable)
      .where(
        and(
          eq(notificationLogsTable.schoolId, ctx.schoolId),
          inArray(notificationLogsTable.recipientContact, userContacts),
        ),
      );
    if (logRows.length > 0) {
      const logIds = logRows.map((l) => l.id);
      const logReads = await db
        .select({ logId: notificationLogReadsTable.logId })
        .from(notificationLogReadsTable)
        .where(
          and(
            eq(notificationLogReadsTable.userId, ctx.user.id),
            inArray(notificationLogReadsTable.logId, logIds),
          ),
        );
      const logReadSet = new Set(logReads.map((r) => r.logId));
      activityUnread = logIds.filter((id) => !logReadSet.has(id)).length;
    }
  }

  res.json({ unread: annUnread + activityUnread });
});

router.get("/portal/notifications/read-ids", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  if (!ctx.schoolId) { res.json({ readIds: [] }); return; }
  const visibleIds = await visibleAnnouncementIds(ctx);
  if (visibleIds.length === 0) { res.json({ readIds: [] }); return; }
  const reads = await db
    .select({ announcementId: announcementReadsTable.announcementId })
    .from(announcementReadsTable)
    .where(
      and(
        eq(announcementReadsTable.userId, ctx.user.id),
        inArray(announcementReadsTable.announcementId, visibleIds),
      ),
    );
  res.json({ readIds: reads.map((r) => r.announcementId) });
});

router.post(
  "/portal/notifications/activity/:logId/read",
  async (req, res): Promise<void> => {
    const ctx = getCtx(req);
    const logId = String(req.params.logId);
    if (!logId || !ctx.schoolId || !ctx.role) {
      res.status(400).json({ error: "Missing logId or school" });
      return;
    }
    // Validate the log entry belongs to this school and role
    const [logRow] = await db
      .select({ id: notificationLogsTable.id })
      .from(notificationLogsTable)
      .where(
        and(
          eq(notificationLogsTable.id, logId),
          eq(notificationLogsTable.schoolId, ctx.schoolId),
          eq(notificationLogsTable.recipientRole, ctx.role),
        ),
      );
    if (!logRow) {
      res.status(404).json({ error: "Notification log not found" });
      return;
    }
    await db
      .insert(notificationLogReadsTable)
      .values({ logId, userId: ctx.user.id })
      .onConflictDoNothing();
    res.sendStatus(204);
  },
);

router.post(
  "/portal/notifications/:announcementId/read",
  async (req, res): Promise<void> => {
    const ctx = getCtx(req);
    const announcementId = String(req.params.announcementId);
    if (!announcementId || !ctx.schoolId) {
      res.status(400).json({ error: "Missing announcementId or school" });
      return;
    }
    // Validate the announcement exists in the active school AND is visible to this user
    const visibleIds = await visibleAnnouncementIds(ctx);
    if (!visibleIds.includes(announcementId)) {
      res.status(404).json({ error: "Announcement not found or not visible" });
      return;
    }
    await db
      .insert(announcementReadsTable)
      .values({ announcementId, userId: ctx.user.id })
      .onConflictDoNothing();
    res.sendStatus(204);
  },
);

export default router;
