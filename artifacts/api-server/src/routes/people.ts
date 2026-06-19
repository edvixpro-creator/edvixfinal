import { Router, type IRouter } from "express";
import { eq, and, ilike, or, sql, inArray, max } from "drizzle-orm";
import {
  db,
  studentsTable,
  staffTable,
  guardiansTable,
  guardianStudentsTable,
  extraCoachingTable,
  classesTable,
  timetableTable,
  membershipsTable,
  studentHistoryTable,
  campusSettingsTable,
  activityLogsTable,
} from "@workspace/db";
import {
  ListStudentsQueryParams,
  ListStudentsResponse,
  CreateStudentBody,
  GetStudentParams,
  GetStudentResponse,
  UpdateStudentParams,
  UpdateStudentBody,
  UpdateStudentResponse,
  DeleteStudentParams,
  ListExtraCoachingResponse,
  CreateExtraCoachingBody,
  UpdateExtraCoachingParams,
  UpdateExtraCoachingBody,
  DeleteExtraCoachingParams,
  ListStaffResponse,
  CreateStaffBody,
  UpdateStaffParams,
  UpdateStaffBody,
  UpdateStaffResponse,
  DeleteStaffParams,
  ListGuardiansResponse,
  CreateGuardianBody,
  ListGuardiansResponseItem,
} from "@workspace/api-zod";
import {
  requireSchool,
  requireRole,
  requireActiveSchool,
  getCtx,
} from "../lib/auth";

const router: IRouter = Router();

router.use(requireSchool);
router.use(requireActiveSchool);
router.use((req, res, next) => {
  // Teachers may only read students (scoped to their classes on the route level)
  if (req.method === "GET" && req.path.startsWith("/students")) {
    return requireRole("school_admin", "teacher")(req, res, next);
  }
  return requireRole("school_admin")(req, res, next);
});

async function nextAdmissionNo(schoolId: string): Promise<string> {
  const [settings] = await db
    .select({ admissionPrefix: campusSettingsTable.admissionPrefix })
    .from(campusSettingsTable)
    .where(eq(campusSettingsTable.schoolId, schoolId));
  const prefix = (settings?.admissionPrefix ?? "ADM").toUpperCase();

  const [maxRow] = await db
    .select({ maxNo: max(studentsTable.admissionNo) })
    .from(studentsTable)
    .where(eq(studentsTable.schoolId, schoolId));

  // Extract the numeric part from the highest existing admission number
  const raw = maxRow?.maxNo ?? "";
  const parsed = parseInt(raw.includes("-") ? raw.split("-").pop()! : raw, 10);
  const nextNo = (isNaN(parsed) ? 0 : parsed) + 1;

  return `${prefix}-${String(nextNo).padStart(4, "0")}`;
}

async function linkStudentToFamily(
  schoolId: string,
  studentId: string,
  cnic: string,
  guardianName: string | null,
  guardianPhone: string | null,
) {
  const [existing] = await db
    .select({ id: guardiansTable.id })
    .from(guardiansTable)
    .where(and(eq(guardiansTable.schoolId, schoolId), eq(guardiansTable.cnic, cnic)));

  let guardianId: string;
  if (existing) {
    guardianId = existing.id;
  } else {
    const [maxRow] = await db
      .select({ maxNo: max(guardiansTable.familyNumber) })
      .from(guardiansTable)
      .where(eq(guardiansTable.schoolId, schoolId));
    const nextNo = (maxRow?.maxNo ?? 0) + 1;
    const parts = (guardianName ?? "").trim().split(/\s+/);
    const firstName = parts[0] || "Unknown";
    const lastName = parts.slice(1).join(" ") || "";
    const [newGuardian] = await db
      .insert(guardiansTable)
      .values({
        schoolId, firstName, lastName, phone: guardianPhone ?? null, cnic, familyNumber: nextNo,
        loginUsername: cnic.trim(),
        loginPassword: "parent123",
      })
      .returning({ id: guardiansTable.id });
    guardianId = newGuardian.id;
  }

  await db.delete(guardianStudentsTable).where(and(
    eq(guardianStudentsTable.schoolId, schoolId),
    eq(guardianStudentsTable.studentId, studentId),
  ));
  await db.insert(guardianStudentsTable).values({ schoolId, guardianId, studentId });
}

async function serializeStudent(schoolId: string, id: string) {
  const [row] = await db
    .select({
      id: studentsTable.id,
      schoolId: studentsTable.schoolId,
      firstName: studentsTable.firstName,
      lastName: studentsTable.lastName,
      email: studentsTable.email,
      admissionNo: studentsTable.admissionNo,
      classRollNo: studentsTable.classRollNo,
      classId: studentsTable.classId,
      className: classesTable.name,
      sectionId: studentsTable.sectionId,
      gender: studentsTable.gender,
      dateOfBirth: studentsTable.dateOfBirth,
      guardianName: studentsTable.guardianName,
      guardianPhone: studentsTable.guardianPhone,
      guardianEmail: studentsTable.guardianEmail,
      fatherCnic: studentsTable.fatherCnic,
      status: studentsTable.status,
      photoUrl: studentsTable.photoUrl,
      enrolledAt: studentsTable.enrolledAt,
      withdrawnAt: studentsTable.withdrawnAt,
    })
    .from(studentsTable)
    .leftJoin(classesTable, eq(classesTable.id, studentsTable.classId))
    .where(and(eq(studentsTable.schoolId, schoolId), eq(studentsTable.id, id)));
  if (!row) return null;
  return {
    ...row,
    dateOfBirth: row.dateOfBirth ? new Date(row.dateOfBirth) : null,
  };
}

router.get("/students", requireRole("school_admin", "teacher"), async (req, res): Promise<void> => {
  const q = ListStudentsQueryParams.safeParse(req.query);
  if (!q.success) {
    res.status(400).json({ error: q.error.message });
    return;
  }
  const ctx = getCtx(req);
  const conds = [eq(studentsTable.schoolId, ctx.schoolId!)];

  // Teachers may only see students in their assigned classes
  if (ctx.role === "teacher" && ctx.staffId) {
    const classRows = await db
      .select({ id: classesTable.id })
      .from(classesTable)
      .where(
        and(
          eq(classesTable.schoolId, ctx.schoolId!),
          or(
            eq(classesTable.classTeacherId, ctx.staffId),
            eq(classesTable.inchargeId, ctx.staffId),
          ),
        ),
      );
    const timetableRows = await db
      .select({ classId: timetableTable.classId })
      .from(timetableTable)
      .where(
        and(
          eq(timetableTable.schoolId, ctx.schoolId!),
          eq(timetableTable.teacherId, ctx.staffId),
        ),
      );
    const teacherClassIds = [
      ...new Set([
        ...classRows.map((r) => r.id),
        ...(timetableRows.map((r) => r.classId).filter(Boolean) as string[]),
      ]),
    ];
    if (teacherClassIds.length === 0) {
      res.json(ListStudentsResponse.parse([]));
      return;
    }
    conds.push(inArray(studentsTable.classId, teacherClassIds));
  }

  if (q.data.classId) conds.push(eq(studentsTable.classId, q.data.classId));
  if (q.data.search) {
    const term = `%${q.data.search}%`;
    conds.push(
      or(
        ilike(studentsTable.firstName, term),
        ilike(studentsTable.lastName, term),
        ilike(studentsTable.admissionNo, term),
      )!,
    );
  }
  const rows = await db
    .select({
      id: studentsTable.id,
      schoolId: studentsTable.schoolId,
      firstName: studentsTable.firstName,
      lastName: studentsTable.lastName,
      email: studentsTable.email,
      admissionNo: studentsTable.admissionNo,
      classRollNo: studentsTable.classRollNo,
      classId: studentsTable.classId,
      className: classesTable.name,
      sectionId: studentsTable.sectionId,
      gender: studentsTable.gender,
      dateOfBirth: studentsTable.dateOfBirth,
      guardianName: studentsTable.guardianName,
      guardianPhone: studentsTable.guardianPhone,
      guardianEmail: studentsTable.guardianEmail,
      fatherCnic: studentsTable.fatherCnic,
      status: studentsTable.status,
      photoUrl: studentsTable.photoUrl,
      enrolledAt: studentsTable.enrolledAt,
      withdrawnAt: studentsTable.withdrawnAt,
    })
    .from(studentsTable)
    .leftJoin(classesTable, eq(classesTable.id, studentsTable.classId))
    .where(and(...conds))
    .orderBy(sql`${studentsTable.classRollNo} ASC NULLS LAST`, studentsTable.lastName);

  res.json(
    ListStudentsResponse.parse(
      rows.map((r) => ({
        ...r,
        dateOfBirth: r.dateOfBirth ? new Date(r.dateOfBirth) : null,
      })),
    ),
  );
});

router.post("/students", async (req, res): Promise<void> => {
  const parsed = CreateStudentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const ctx = getCtx(req);
  const b = parsed.data;
  if (b.classId) {
    const [cls] = await db
      .select({ id: classesTable.id })
      .from(classesTable)
      .where(and(eq(classesTable.schoolId, ctx.schoolId!), eq(classesTable.id, b.classId)));
    if (!cls) {
      res.status(400).json({ error: "classId does not belong to this school" });
      return;
    }
  }
  const [student] = await db
    .insert(studentsTable)
    .values({
      schoolId: ctx.schoolId!,
      firstName: b.firstName,
      lastName: b.lastName,
      email: b.email ?? null,
      admissionNo: b.admissionNo || await nextAdmissionNo(ctx.schoolId!),
      classRollNo: (b as any).classRollNo ?? null,
      classId: b.classId ?? null,
      sectionId: b.sectionId ?? null,
      gender: b.gender ?? null,
      dateOfBirth: b.dateOfBirth
        ? b.dateOfBirth.toISOString().slice(0, 10)
        : null,
      guardianName: b.guardianName ?? null,
      guardianPhone: b.guardianPhone ?? null,
      guardianEmail: b.guardianEmail ?? null,
      fatherCnic: b.fatherCnic ?? null,
      status: b.status ?? "active",
      photoUrl: b.photoUrl ?? null,
    })
    .returning();

  if (b.email) {
    await db.insert(membershipsTable).values({
      schoolId: ctx.schoolId!,
      email: b.email.toLowerCase(),
      role: "student",
      status: "active",
      linkedStudentId: student.id,
    });
  }

  if (b.fatherCnic) {
    await linkStudentToFamily(ctx.schoolId!, student.id, b.fatherCnic, b.guardianName ?? null, b.guardianPhone ?? null);
  }

  res
    .status(201)
    .json(GetStudentResponse.parse(await serializeStudent(ctx.schoolId!, student.id)));
});

router.patch("/students/:studentId/photo", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { studentId } = req.params;
  const { photoUrl } = req.body as { photoUrl?: string | null };
  const [updated] = await db
    .update(studentsTable)
    .set({ photoUrl: photoUrl ?? null })
    .where(and(eq(studentsTable.schoolId, ctx.schoolId!), eq(studentsTable.id, studentId)))
    .returning({ id: studentsTable.id });
  if (!updated) {
    res.status(404).json({ error: "Student not found" });
    return;
  }
  res.json({ ok: true });
});

// ── Student Login Credentials ────────────────────────────────────────────────

function generateUsername(firstName: string, admissionNo: string): string {
  const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  return `${clean(firstName)}.${clean(admissionNo)}`;
}

function generatePassword(len = 8): string {
  const chars = "abcdefghijkmnpqrstuvwxyz23456789";
  let out = "";
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

router.get("/students/:studentId/login", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { studentId } = req.params;
  const rows = await db.select().from(studentsTable)
    .where(and(eq(studentsTable.id, studentId), eq(studentsTable.schoolId, ctx.schoolId!)));
  if (!rows.length) { res.status(404).json({ error: "Student not found" }); return; }
  const s = rows[0];
  if (s.loginUsername && s.loginPassword) {
    res.json({ username: s.loginUsername, password: s.loginPassword, generated: false });
    return;
  }
  // Auto-generate on first view
  const username = generateUsername(s.firstName, s.admissionNo);
  const password = "student123";
  await db.update(studentsTable)
    .set({ loginUsername: username, loginPassword: password })
    .where(eq(studentsTable.id, studentId));
  res.json({ username, password, generated: true });
});

router.post("/students/:studentId/login/regenerate", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { studentId } = req.params;
  const rows = await db.select({ id: studentsTable.id, firstName: studentsTable.firstName, admissionNo: studentsTable.admissionNo })
    .from(studentsTable)
    .where(and(eq(studentsTable.id, studentId), eq(studentsTable.schoolId, ctx.schoolId!)));
  if (!rows.length) { res.status(404).json({ error: "Student not found" }); return; }
  const s = rows[0];
  const username = generateUsername(s.firstName, s.admissionNo);
  const password = generatePassword();
  await db.update(studentsTable)
    .set({ loginUsername: username, loginPassword: password })
    .where(eq(studentsTable.id, studentId));
  res.json({ username, password, generated: true });
});

router.get("/students/:studentId/history", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { studentId } = req.params;
  const rows = await db
    .select()
    .from(studentHistoryTable)
    .where(
      and(
        eq(studentHistoryTable.schoolId, ctx.schoolId!),
        eq(studentHistoryTable.studentId, studentId),
      ),
    )
    .orderBy(studentHistoryTable.createdAt);
  res.json(rows);
});

router.get("/students/:studentId", async (req, res): Promise<void> => {
  const params = GetStudentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const ctx = getCtx(req);
  const student = await serializeStudent(ctx.schoolId!, params.data.studentId);
  if (!student) {
    res.status(404).json({ error: "Student not found" });
    return;
  }

  // Teachers may only view students in their own assigned classes
  if (ctx.role === "teacher" && ctx.staffId) {
    if (!student.classId) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    const homeroomRows = await db
      .select({ id: classesTable.id })
      .from(classesTable)
      .where(
        and(
          eq(classesTable.schoolId, ctx.schoolId!),
          eq(classesTable.classTeacherId, ctx.staffId),
        ),
      );
    const timetableRows = await db
      .select({ classId: timetableTable.classId })
      .from(timetableTable)
      .where(
        and(
          eq(timetableTable.schoolId, ctx.schoolId!),
          eq(timetableTable.teacherId, ctx.staffId),
        ),
      );
    const allowedClassIds = new Set([
      ...homeroomRows.map((r) => r.id),
      ...(timetableRows.map((r) => r.classId).filter(Boolean) as string[]),
    ]);
    if (!allowedClassIds.has(student.classId)) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
  }

  res.json(GetStudentResponse.parse(student));
});

router.patch("/students/:studentId", async (req, res): Promise<void> => {
  const params = UpdateStudentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateStudentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const ctx = getCtx(req);
  const b = parsed.data;
  if (b.classId !== undefined && b.classId !== null) {
    const [cls] = await db
      .select({ id: classesTable.id })
      .from(classesTable)
      .where(and(eq(classesTable.schoolId, ctx.schoolId!), eq(classesTable.id, b.classId)));
    if (!cls) {
      res.status(400).json({ error: "classId does not belong to this school" });
      return;
    }
  }
  const [updated] = await db
    .update(studentsTable)
    .set({
      firstName: b.firstName,
      lastName: b.lastName,
      email: b.email ?? null,
      admissionNo: b.admissionNo || undefined,
      classRollNo: (b as any).classRollNo ?? null,
      classId: b.classId ?? null,
      sectionId: b.sectionId ?? null,
      gender: b.gender ?? null,
      dateOfBirth: b.dateOfBirth
        ? b.dateOfBirth.toISOString().slice(0, 10)
        : null,
      guardianName: b.guardianName ?? null,
      guardianPhone: b.guardianPhone ?? null,
      guardianEmail: b.guardianEmail ?? null,
      fatherCnic: b.fatherCnic ?? null,
      status: b.status ?? "active",
      withdrawnAt: b.status === "withdrawn" ? new Date() : b.status === "active" ? null : undefined,
      photoUrl: b.photoUrl ?? null,
    })
    .where(
      and(
        eq(studentsTable.schoolId, ctx.schoolId!),
        eq(studentsTable.id, params.data.studentId),
      ),
    )
    .returning();
  if (!updated) {
    res.status(404).json({ error: "Student not found" });
    return;
  }
  if (b.fatherCnic) {
    await linkStudentToFamily(ctx.schoolId!, updated.id, b.fatherCnic, b.guardianName ?? null, b.guardianPhone ?? null);
  }
  res.json(
    UpdateStudentResponse.parse(
      await serializeStudent(ctx.schoolId!, updated.id),
    ),
  );
});

router.delete("/students/:studentId", async (req, res): Promise<void> => {
  const params = DeleteStudentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const ctx = getCtx(req);
  await db
    .delete(studentsTable)
    .where(
      and(
        eq(studentsTable.schoolId, ctx.schoolId!),
        eq(studentsTable.id, params.data.studentId),
      ),
    );
  res.sendStatus(204);
});

router.get("/extra-coaching", requireRole("school_admin"), async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const rows = await db
    .select({
      id: extraCoachingTable.id,
      schoolId: extraCoachingTable.schoolId,
      studentId: extraCoachingTable.studentId,
      studentFirst: studentsTable.firstName,
      studentLast: studentsTable.lastName,
      subject: extraCoachingTable.subject,
      tutorName: extraCoachingTable.tutorName,
      schedule: extraCoachingTable.schedule,
      notes: extraCoachingTable.notes,
      fee: extraCoachingTable.fee,
      createdAt: extraCoachingTable.createdAt,
    })
    .from(extraCoachingTable)
    .leftJoin(studentsTable, eq(studentsTable.id, extraCoachingTable.studentId))
    .where(eq(extraCoachingTable.schoolId, ctx.schoolId!))
    .orderBy(extraCoachingTable.createdAt);
  res.json(
    rows.map((r) => ({
      id: r.id,
      schoolId: r.schoolId,
      studentId: r.studentId,
      studentName:
        r.studentFirst || r.studentLast
          ? `${r.studentFirst ?? ""} ${r.studentLast ?? ""}`.trim()
          : null,
      subject: r.subject,
      tutorName: r.tutorName,
      schedule: r.schedule,
      notes: r.notes,
      fee: r.fee ? parseFloat(r.fee) : null,
      createdAt: r.createdAt,
    })),
  );
});

router.post("/extra-coaching", async (req, res): Promise<void> => {
  const parsed = CreateExtraCoachingBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const ctx = getCtx(req);
  const b = parsed.data;
  const [student] = await db
    .select({ id: studentsTable.id })
    .from(studentsTable)
    .where(
      and(
        eq(studentsTable.schoolId, ctx.schoolId!),
        eq(studentsTable.id, b.studentId),
      ),
    );
  if (!student) {
    res.status(404).json({ error: "Student not found" });
    return;
  }
  const [created] = await db
    .insert(extraCoachingTable)
    .values({
      schoolId: ctx.schoolId!,
      studentId: b.studentId,
      subject: b.subject,
      tutorName: b.tutorName ?? null,
      schedule: b.schedule ?? null,
      notes: b.notes ?? null,
      fee: b.fee != null ? String(b.fee) : null,
    })
    .returning();
  res.status(201).json({
    id: created.id,
    schoolId: created.schoolId,
    studentId: created.studentId,
    studentName: null,
    subject: created.subject,
    tutorName: created.tutorName,
    schedule: created.schedule,
    notes: created.notes,
    fee: created.fee ? parseFloat(created.fee) : null,
    createdAt: created.createdAt,
  });
});

router.patch("/extra-coaching/:coachingId", async (req, res): Promise<void> => {
  const params = UpdateExtraCoachingParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateExtraCoachingBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const ctx = getCtx(req);
  const b = parsed.data;
  const [student] = await db
    .select({ id: studentsTable.id })
    .from(studentsTable)
    .where(
      and(
        eq(studentsTable.schoolId, ctx.schoolId!),
        eq(studentsTable.id, b.studentId),
      ),
    );
  if (!student) {
    res.status(404).json({ error: "Student not found" });
    return;
  }
  const [updated] = await db
    .update(extraCoachingTable)
    .set({
      studentId: b.studentId,
      subject: b.subject,
      tutorName: b.tutorName ?? null,
      schedule: b.schedule ?? null,
      notes: b.notes ?? null,
      fee: b.fee != null ? String(b.fee) : null,
    })
    .where(
      and(
        eq(extraCoachingTable.schoolId, ctx.schoolId!),
        eq(extraCoachingTable.id, params.data.coachingId),
      ),
    )
    .returning();
  if (!updated) {
    res.status(404).json({ error: "Coaching record not found" });
    return;
  }
  const [withStudent] = await db
    .select({
      first: studentsTable.firstName,
      last: studentsTable.lastName,
    })
    .from(studentsTable)
    .where(eq(studentsTable.id, updated.studentId));
  res.json({
    id: updated.id,
    schoolId: updated.schoolId,
    studentId: updated.studentId,
    studentName: withStudent
      ? `${withStudent.first ?? ""} ${withStudent.last ?? ""}`.trim() || null
      : null,
    subject: updated.subject,
    tutorName: updated.tutorName,
    schedule: updated.schedule,
    notes: updated.notes,
    fee: updated.fee ? parseFloat(updated.fee) : null,
    createdAt: updated.createdAt,
  });
});

router.delete("/extra-coaching/:coachingId", async (req, res): Promise<void> => {
  const params = DeleteExtraCoachingParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const ctx = getCtx(req);
  await db
    .delete(extraCoachingTable)
    .where(
      and(
        eq(extraCoachingTable.schoolId, ctx.schoolId!),
        eq(extraCoachingTable.id, params.data.coachingId),
      ),
    );
  res.sendStatus(204);
});

router.get("/staff", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const rows = await db
    .select()
    .from(staffTable)
    .where(eq(staffTable.schoolId, ctx.schoolId!))
    .orderBy(staffTable.lastName);
  res.json(
    ListStaffResponse.parse(
      rows.map((r) => ({
        id: r.id,
        schoolId: r.schoolId,
        firstName: r.firstName,
        lastName: r.lastName,
        email: r.email,
        phone: r.phone,
        title: r.title,
        department: r.department,
        employeeId: r.employeeId,
        designation: r.designation,
        salary: r.salary,
        status: r.status,
        photoUrl: r.photoUrl,
        role: (r.role === "teacher" ? "teacher" : "school_admin") as "school_admin" | "teacher",
        joinedAt: r.joinedAt,
        cnicNumber: r.cnicNumber,
        cnicExpiry: r.cnicExpiry,
        fatherName: r.fatherName,
        motherName: r.motherName,
        maritalStatus: r.maritalStatus,
        nationality: r.nationality,
        birthPlace: r.birthPlace,
        religion: r.religion,
        gender: r.gender,
        bloodGroup: r.bloodGroup,
        qualification: r.qualification,
        dateOfBirth: r.dateOfBirth,
        writingHand: r.writingHand,
        caste: r.caste,
        disability: r.disability,
        tags: r.tags,
        landlinePhone: r.landlinePhone,
        mobileNumber: r.mobileNumber,
        whatsappNumber: r.whatsappNumber,
        currentAddress: r.currentAddress,
        permanentAddress: r.permanentAddress,
        postalCode: r.postalCode,
        emergencyContactName: r.emergencyContactName,
        emergencyContactPhone: r.emergencyContactPhone,
        emergencyContactMobile: r.emergencyContactMobile,
        emergencyContactRelation: r.emergencyContactRelation,
        emergencyContactAddress: r.emergencyContactAddress,
        employmentType: r.employmentType,
        paymentMethod: r.paymentMethod,
        bankName: r.bankName,
        bankBranch: r.bankBranch,
        bankAccountNumber: r.bankAccountNumber,
        socialSecurityNo: r.socialSecurityNo,
        eobiNo: r.eobiNo,
        taxNumber: r.taxNumber,
        activeTaxPayer: r.activeTaxPayer,
      })),
    ),
  );
});

router.post("/staff", async (req, res): Promise<void> => {
  const parsed = CreateStaffBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const ctx = getCtx(req);
  const b = parsed.data;
  const role = b.role ?? "teacher";
  const [staff] = await db
    .insert(staffTable)
    .values({
      schoolId: ctx.schoolId!,
      firstName: b.firstName,
      lastName: b.lastName,
      email: b.email ?? null,
      phone: b.phone ?? null,
      title: b.title ?? null,
      department: b.department ?? null,
      employeeId: b.employeeId ?? null,
      designation: b.designation ?? null,
      salary: b.salary ?? null,
      status: b.status ?? "active",
      photoUrl: b.photoUrl ?? null,
      role,
      cnicNumber: b.cnicNumber ?? null,
      cnicExpiry: b.cnicExpiry ?? null,
      fatherName: b.fatherName ?? null,
      motherName: b.motherName ?? null,
      maritalStatus: b.maritalStatus ?? null,
      nationality: b.nationality ?? null,
      birthPlace: b.birthPlace ?? null,
      religion: b.religion ?? null,
      gender: b.gender ?? null,
      bloodGroup: b.bloodGroup ?? null,
      qualification: b.qualification ?? null,
      dateOfBirth: b.dateOfBirth ?? null,
      writingHand: b.writingHand ?? null,
      caste: b.caste ?? null,
      disability: b.disability ?? null,
      tags: b.tags ?? null,
      landlinePhone: b.landlinePhone ?? null,
      mobileNumber: b.mobileNumber ?? null,
      whatsappNumber: b.whatsappNumber ?? null,
      currentAddress: b.currentAddress ?? null,
      permanentAddress: b.permanentAddress ?? null,
      postalCode: b.postalCode ?? null,
      emergencyContactName: b.emergencyContactName ?? null,
      emergencyContactPhone: b.emergencyContactPhone ?? null,
      emergencyContactMobile: b.emergencyContactMobile ?? null,
      emergencyContactRelation: b.emergencyContactRelation ?? null,
      emergencyContactAddress: b.emergencyContactAddress ?? null,
      employmentType: b.employmentType ?? null,
      paymentMethod: b.paymentMethod ?? null,
      bankName: b.bankName ?? null,
      bankBranch: b.bankBranch ?? null,
      bankAccountNumber: b.bankAccountNumber ?? null,
      socialSecurityNo: b.socialSecurityNo ?? null,
      eobiNo: b.eobiNo ?? null,
      taxNumber: b.taxNumber ?? null,
      activeTaxPayer: b.activeTaxPayer ?? null,
    })
    .returning();

  if (b.email) {
    await db.insert(membershipsTable).values({
      schoolId: ctx.schoolId!,
      email: b.email.toLowerCase(),
      role,
      status: "active",
      linkedStaffId: staff.id,
    });
  }

  const safeRole = (staff.role === "school_admin" || staff.role === "teacher") ? staff.role : "school_admin";
  res.status(201).json(
    UpdateStaffResponse.parse({
      ...staff,
      role: safeRole,
    }),
  );
});

router.patch("/staff/:staffId", async (req, res): Promise<void> => {
  const params = UpdateStaffParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateStaffBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const ctx = getCtx(req);
  const b = parsed.data;
  const updateFields = Object.fromEntries(
    Object.entries({
      firstName: b.firstName,
      lastName: b.lastName,
      email: b.email,
      phone: b.phone,
      title: b.title,
      department: b.department,
      employeeId: b.employeeId,
      designation: b.designation,
      salary: b.salary,
      status: b.status,
      photoUrl: b.photoUrl,
      role: b.role,
      joinedAt: b.joiningDate ? new Date(b.joiningDate) : undefined,
      cnicNumber: b.cnicNumber,
      cnicExpiry: b.cnicExpiry,
      fatherName: b.fatherName,
      motherName: b.motherName,
      maritalStatus: b.maritalStatus,
      nationality: b.nationality,
      birthPlace: b.birthPlace,
      religion: b.religion,
      gender: b.gender,
      bloodGroup: b.bloodGroup,
      qualification: b.qualification,
      dateOfBirth: b.dateOfBirth,
      writingHand: b.writingHand,
      caste: b.caste,
      disability: b.disability,
      tags: b.tags,
      landlinePhone: b.landlinePhone,
      mobileNumber: b.mobileNumber,
      whatsappNumber: b.whatsappNumber,
      currentAddress: b.currentAddress,
      permanentAddress: b.permanentAddress,
      postalCode: b.postalCode,
      emergencyContactName: b.emergencyContactName,
      emergencyContactPhone: b.emergencyContactPhone,
      emergencyContactMobile: b.emergencyContactMobile,
      emergencyContactRelation: b.emergencyContactRelation,
      emergencyContactAddress: b.emergencyContactAddress,
      employmentType: b.employmentType,
      paymentMethod: b.paymentMethod,
      bankName: b.bankName,
      bankBranch: b.bankBranch,
      bankAccountNumber: b.bankAccountNumber,
      socialSecurityNo: b.socialSecurityNo,
      eobiNo: b.eobiNo,
      taxNumber: b.taxNumber,
      activeTaxPayer: b.activeTaxPayer,
    }).filter(([, v]) => v !== undefined),
  );
  const [staff] = await db
    .update(staffTable)
    .set(updateFields)
    .where(
      and(
        eq(staffTable.schoolId, ctx.schoolId!),
        eq(staffTable.id, params.data.staffId),
      ),
    )
    .returning();
  if (!staff) {
    res.status(404).json({ error: "Staff not found" });
    return;
  }

  // ── Audit log ──────────────────────────────────────────────────────────────
  const FIELD_LABELS: Record<string, string> = {
    firstName: "First Name", lastName: "Last Name", email: "Email", phone: "Phone",
    title: "Title", department: "Department", designation: "Designation",
    employeeId: "Employee ID", salary: "Salary", status: "Status", role: "Role",
    gender: "Gender", dateOfBirth: "Date of Birth", bloodGroup: "Blood Group",
    nationality: "Nationality", religion: "Religion", cnicNumber: "CNIC #",
    cnicExpiry: "CNIC Expiry", fatherName: "Father Name", motherName: "Mother Name",
    maritalStatus: "Marital Status", birthPlace: "Birth Place", qualification: "Qualification",
    mobileNumber: "Mobile", landlinePhone: "Landline", whatsappNumber: "WhatsApp",
    currentAddress: "Current Address", permanentAddress: "Permanent Address",
    emergencyContactName: "Emergency Contact", bankName: "Bank Name",
    bankAccountNumber: "Bank Account", paymentMethod: "Payment Method",
    joiningDate: "Joining Date", disability: "Disability", tags: "Tags",
    photoUrl: "Profile Photo",
  };
  const changedFields = Object.keys(updateFields).map(k => FIELD_LABELS[k] ?? k);
  if (changedFields.length > 0) {
    try {
      await db.insert(activityLogsTable).values({
        schoolId: ctx.schoolId!,
        userId: ctx.user.id,
        userName: [ctx.user.firstName, ctx.user.lastName].filter(Boolean).join(" ") || null,
        userEmail: ctx.user.email ?? null,
        action: "staff_profile_updated",
        module: "staff",
        details: JSON.stringify({
          staffId: params.data.staffId,
          event: "profile_updated",
          summary: `Updated: ${changedFields.join(", ")}`,
          fields: changedFields,
        }),
      });
    } catch (_) {}
  }

  const safeRolePatch = (staff.role === "school_admin" || staff.role === "teacher") ? staff.role : "school_admin";
  res.json(
    UpdateStaffResponse.parse({
      ...staff,
      role: safeRolePatch,
    }),
  );
});

router.delete("/staff/:staffId", async (req, res): Promise<void> => {
  const params = DeleteStaffParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const ctx = getCtx(req);
  const [deleted] = await db.select({ firstName: staffTable.firstName, lastName: staffTable.lastName, designation: staffTable.designation })
    .from(staffTable).where(and(eq(staffTable.schoolId, ctx.schoolId!), eq(staffTable.id, params.data.staffId))).limit(1);
  await db
    .delete(staffTable)
    .where(
      and(
        eq(staffTable.schoolId, ctx.schoolId!),
        eq(staffTable.id, params.data.staffId),
      ),
    );
  if (deleted) {
    try {
      await db.insert(activityLogsTable).values({
        schoolId: ctx.schoolId!,
        userId: ctx.user.id,
        userName: [ctx.user.firstName, ctx.user.lastName].filter(Boolean).join(" ") || null,
        userEmail: ctx.user.email ?? null,
        action: "staff_deleted",
        module: "staff",
        details: JSON.stringify({
          staffId: params.data.staffId,
          event: "staff_deleted",
          summary: `Staff record deleted: ${deleted.firstName} ${deleted.lastName}`.trim(),
        }),
      });
    } catch (_) {}
  }
  res.sendStatus(204);
});

router.get("/guardians", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const rows = await db
    .select()
    .from(guardiansTable)
    .where(eq(guardiansTable.schoolId, ctx.schoolId!))
    .orderBy(guardiansTable.lastName);
  const data = await Promise.all(
    rows.map(async (g) => {
      const [{ count }] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(guardianStudentsTable)
        .where(eq(guardianStudentsTable.guardianId, g.id));
      return ListGuardiansResponseItem.parse({
        id: g.id,
        schoolId: g.schoolId,
        firstName: g.firstName,
        lastName: g.lastName,
        email: g.email,
        phone: g.phone,
        relation: g.relation,
        cnic: g.cnic,
        address: g.address,
        familyNumber: g.familyNumber,
        childrenCount: Number(count),
        loginUsername: g.loginUsername ?? null,
        loginPassword: g.loginPassword ?? null,
      });
    }),
  );
  res.json(ListGuardiansResponse.parse(data));
});

router.patch("/guardians/:guardianId", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { guardianId } = req.params;
  const b = req.body as {
    firstName?: string;
    lastName?: string;
    email?: string | null;
    phone?: string | null;
    relation?: string | null;
    cnic?: string | null;
    address?: string | null;
  };
  const [before] = await db
    .select({ loginUsername: guardiansTable.loginUsername, loginPassword: guardiansTable.loginPassword })
    .from(guardiansTable)
    .where(and(eq(guardiansTable.schoolId, ctx.schoolId!), eq(guardiansTable.id, guardianId)));
  const autoCredentials =
    b.cnic && before && !before.loginUsername
      ? { loginUsername: b.cnic.trim(), loginPassword: "parent123" }
      : {};
  const [updated] = await db
    .update(guardiansTable)
    .set({
      ...(b.firstName !== undefined && { firstName: b.firstName }),
      ...(b.lastName !== undefined && { lastName: b.lastName }),
      ...(b.email !== undefined && { email: b.email }),
      ...(b.phone !== undefined && { phone: b.phone }),
      ...(b.relation !== undefined && { relation: b.relation }),
      ...(b.cnic !== undefined && { cnic: b.cnic }),
      ...(b.address !== undefined && { address: b.address }),
      ...autoCredentials,
    })
    .where(and(eq(guardiansTable.schoolId, ctx.schoolId!), eq(guardiansTable.id, guardianId)))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "Guardian not found" });
    return;
  }
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(guardianStudentsTable)
    .where(eq(guardianStudentsTable.guardianId, updated.id));
  res.json(
    ListGuardiansResponseItem.parse({
      id: updated.id,
      schoolId: updated.schoolId,
      firstName: updated.firstName,
      lastName: updated.lastName,
      email: updated.email,
      phone: updated.phone,
      relation: updated.relation,
      cnic: updated.cnic,
      familyNumber: updated.familyNumber,
      childrenCount: Number(count),
      loginUsername: updated.loginUsername ?? null,
      loginPassword: updated.loginPassword ?? null,
    }),
  );
});

router.post("/guardians", async (req, res): Promise<void> => {
  const parsed = CreateGuardianBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const ctx = getCtx(req);
  const b = parsed.data;
  const [maxRow] = await db
    .select({ maxNo: max(guardiansTable.familyNumber) })
    .from(guardiansTable)
    .where(eq(guardiansTable.schoolId, ctx.schoolId!));
  const nextFamilyNo = (maxRow?.maxNo ?? 0) + 1;
  const [guardian] = await db
    .insert(guardiansTable)
    .values({
      schoolId: ctx.schoolId!,
      firstName: b.firstName,
      lastName: b.lastName,
      email: b.email ?? null,
      phone: b.phone ?? null,
      relation: b.relation ?? null,
      cnic: b.cnic ?? null,
      familyNumber: nextFamilyNo,
      ...(b.cnic ? { loginUsername: b.cnic.trim(), loginPassword: "parent123" } : {}),
    })
    .returning();

  if (b.studentId) {
    const [linkedStudent] = await db
      .select({ id: studentsTable.id })
      .from(studentsTable)
      .where(
        and(
          eq(studentsTable.schoolId, ctx.schoolId!),
          eq(studentsTable.id, b.studentId),
        ),
      );
    if (linkedStudent) {
      await db.insert(guardianStudentsTable).values({
        schoolId: ctx.schoolId!,
        guardianId: guardian.id,
        studentId: b.studentId,
      });
    }
  }
  if (b.email) {
    await db.insert(membershipsTable).values({
      schoolId: ctx.schoolId!,
      email: b.email.toLowerCase(),
      role: "parent",
      status: "active",
      linkedGuardianId: guardian.id,
    });
  }

  const childrenCount = b.studentId ? 1 : 0;
  res.status(201).json(
    ListGuardiansResponseItem.parse({
      id: guardian.id,
      schoolId: guardian.schoolId,
      firstName: guardian.firstName,
      lastName: guardian.lastName,
      email: guardian.email,
      phone: guardian.phone,
      relation: guardian.relation,
      childrenCount,
    }),
  );
});

/* Bulk: auto-set credentials for all guardians that have a CNIC but no login yet */
router.post("/guardians/auto-set-credentials", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const rows = await db
    .select({ id: guardiansTable.id, cnic: guardiansTable.cnic, loginUsername: guardiansTable.loginUsername })
    .from(guardiansTable)
    .where(eq(guardiansTable.schoolId, ctx.schoolId!));

  const toUpdate = rows.filter((g) => g.cnic && !g.loginUsername);
  await Promise.all(
    toUpdate.map((g) =>
      db.update(guardiansTable)
        .set({ loginUsername: g.cnic!.trim(), loginPassword: "parent123" })
        .where(eq(guardiansTable.id, g.id))
    ),
  );
  res.json({ updated: toUpdate.length });
});

router.delete("/guardians/:guardianId", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { guardianId } = req.params;
  const [existing] = await db
    .select({ id: guardiansTable.id })
    .from(guardiansTable)
    .where(and(eq(guardiansTable.schoolId, ctx.schoolId!), eq(guardiansTable.id, guardianId)));
  if (!existing) {
    res.status(404).json({ error: "Guardian not found" });
    return;
  }
  await db.delete(guardianStudentsTable).where(
    and(eq(guardianStudentsTable.schoolId, ctx.schoolId!), eq(guardianStudentsTable.guardianId, guardianId)),
  );
  await db.delete(guardiansTable).where(
    and(eq(guardiansTable.schoolId, ctx.schoolId!), eq(guardiansTable.id, guardianId)),
  );
  res.status(204).end();
});

// ── Certificate Type Templates ───────────────────────────────────────────────

router.get("/certificate-types", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const rows = await db.execute(
    sql`SELECT * FROM certificate_type_templates WHERE school_id = ${ctx.schoolId} ORDER BY created_at ASC`
  );
  res.json(rows.rows);
});

router.post("/certificate-types", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { label, color } = req.body as { label: string; color?: string };
  if (!label?.trim()) { res.status(400).json({ error: "label is required" }); return; }
  const value = label.trim().toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, "");
  const [row] = await db.execute(
    sql`INSERT INTO certificate_type_templates (school_id, value, label, color)
        VALUES (${ctx.schoolId}, ${value + "_" + Date.now()}, ${label.trim()}, ${color ?? "bg-purple-100 text-purple-600"})
        ON CONFLICT DO NOTHING RETURNING *`
  ).then((r: any) => r.rows);
  res.status(201).json(row);
});

router.delete("/certificate-types/:typeId", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  await db.execute(
    sql`DELETE FROM certificate_type_templates WHERE id = ${req.params.typeId} AND school_id = ${ctx.schoolId}`
  );
  res.status(204).end();
});

// ── Student Certificates ─────────────────────────────────────────────────────

router.get("/certificates/next-number", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const year = new Date().getFullYear();
  const [{ count }] = await db.execute(
    sql`SELECT count(*)::int as count FROM student_certificates WHERE school_id = ${ctx.schoolId} AND cert_no LIKE ${"CERT-" + year + "-%"}`
  ).then((r: any) => r.rows);
  const seq = String(Number(count) + 1).padStart(4, "0");
  res.json({ certNo: `CERT-${year}-${seq}` });
});

router.get("/certificates", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const rows = await db.execute(
    sql`SELECT sc.*, s.first_name, s.last_name, s.admission_no
        FROM student_certificates sc
        JOIN students s ON s.id = sc.student_id
        WHERE sc.school_id = ${ctx.schoolId}
        ORDER BY sc.created_at DESC`
  );
  res.json(rows.rows);
});

router.post("/certificates", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { studentId, type, bodyText, issuedBy } = req.body as {
    studentId: string;
    type: string;
    bodyText: string;
    issuedBy?: string;
  };
  if (!studentId || !type || !bodyText) {
    res.status(400).json({ error: "studentId, type and bodyText are required" });
    return;
  }
  const year = new Date().getFullYear();
  const [{ count }] = await db.execute(
    sql`SELECT count(*)::int as count FROM student_certificates WHERE school_id = ${ctx.schoolId} AND cert_no LIKE ${"CERT-" + year + "-%"}`
  ).then((r: any) => r.rows);
  const seq = String(Number(count) + 1).padStart(4, "0");
  const certNo = `CERT-${year}-${seq}`;
  const [row] = await db.execute(
    sql`INSERT INTO student_certificates (school_id, student_id, cert_no, type, body_text, issued_by)
        VALUES (${ctx.schoolId}, ${studentId}, ${certNo}, ${type}, ${bodyText}, ${issuedBy ?? null})
        RETURNING *`
  ).then((r: any) => r.rows);
  res.status(201).json(row);
});

router.delete("/certificates/:certId", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { certId } = req.params;
  await db.execute(
    sql`DELETE FROM student_certificates WHERE id = ${certId} AND school_id = ${ctx.schoolId}`
  );
  res.status(204).end();
});

// ── Staff Login ───────────────────────────────────────────────────────────────

router.get("/staff/:staffId/login", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { staffId } = req.params;
  const rows = await db.execute(
    sql`SELECT id, first_name, employee_id, login_username, login_password FROM staff WHERE id = ${staffId} AND school_id = ${ctx.schoolId}`
  ).then((r: any) => r.rows);
  if (!rows.length) { res.status(404).json({ error: "Staff not found" }); return; }
  const s = rows[0];
  if (s.login_username && s.login_password) {
    res.json({ username: s.login_username, password: s.login_password, generated: false });
    return;
  }
  const clean = (v: string) => (v ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const username = `${clean(s.first_name)}.${clean(s.employee_id ?? staffId.slice(0, 6))}`;
  const password = "teacher123";
  await db.execute(
    sql`UPDATE staff SET login_username = ${username}, login_password = ${password} WHERE id = ${staffId}`
  );
  res.json({ username, password, generated: true });
});

router.post("/staff/:staffId/login/regenerate", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { staffId } = req.params;
  const rows = await db.execute(
    sql`SELECT id, first_name, employee_id FROM staff WHERE id = ${staffId} AND school_id = ${ctx.schoolId}`
  ).then((r: any) => r.rows);
  if (!rows.length) { res.status(404).json({ error: "Staff not found" }); return; }
  const s = rows[0];
  const clean = (v: string) => (v ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const username = `${clean(s.first_name)}.${clean(s.employee_id ?? staffId.slice(0, 6))}`;
  const password = generatePassword();
  await db.execute(
    sql`UPDATE staff SET login_username = ${username}, login_password = ${password} WHERE id = ${staffId}`
  );
  res.json({ username, password, generated: true });
});

// ── Staff Certificates ────────────────────────────────────────────────────────

router.get("/staff-certificate-types", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const rows = await db.execute(
    sql`SELECT * FROM certificate_type_templates WHERE school_id = ${ctx.schoolId} AND entity_type = 'staff' ORDER BY created_at ASC`
  ).then((r: any) => r.rows);
  res.json(rows);
});

router.post("/staff-certificate-types", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { label, color } = req.body as { label: string; color: string };
  if (!label) { res.status(400).json({ error: "label required" }); return; }
  const value = label.toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, "");
  const [row] = await db.execute(
    sql`INSERT INTO certificate_type_templates (school_id, value, label, color, entity_type)
        VALUES (${ctx.schoolId}, ${value + "_staff_" + Date.now()}, ${label}, ${color}, 'staff')
        RETURNING *`
  ).then((r: any) => r.rows);
  res.status(201).json(row);
});

router.delete("/staff-certificate-types/:typeId", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  await db.execute(
    sql`DELETE FROM certificate_type_templates WHERE id = ${req.params.typeId} AND school_id = ${ctx.schoolId}`
  );
  res.status(204).end();
});

router.get("/staff-certificates/next-number", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const year = new Date().getFullYear();
  const [{ count }] = await db.execute(
    sql`SELECT count(*)::int as count FROM staff_certificates WHERE school_id = ${ctx.schoolId} AND cert_no LIKE ${"STFC-" + year + "-%"}`
  ).then((r: any) => r.rows);
  const seq = String(Number(count) + 1).padStart(4, "0");
  res.json({ certNo: `STFC-${year}-${seq}` });
});

router.get("/staff-certificates", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const rows = await db.execute(
    sql`SELECT sc.*, s.first_name, s.last_name, s.employee_id, s.designation, s.department
        FROM staff_certificates sc
        JOIN staff s ON s.id = sc.staff_id
        WHERE sc.school_id = ${ctx.schoolId}
        ORDER BY sc.created_at DESC`
  ).then((r: any) => r.rows);
  res.json(rows);
});

router.post("/staff-certificates", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  const { staffId, type, bodyText, issuedBy } = req.body as {
    staffId: string; type: string; bodyText: string; issuedBy?: string;
  };
  if (!staffId || !type || !bodyText) {
    res.status(400).json({ error: "staffId, type and bodyText are required" }); return;
  }
  const year = new Date().getFullYear();
  const [{ count }] = await db.execute(
    sql`SELECT count(*)::int as count FROM staff_certificates WHERE school_id = ${ctx.schoolId} AND cert_no LIKE ${"STFC-" + year + "-%"}`
  ).then((r: any) => r.rows);
  const seq = String(Number(count) + 1).padStart(4, "0");
  const certNo = `STFC-${year}-${seq}`;
  const [row] = await db.execute(
    sql`INSERT INTO staff_certificates (school_id, staff_id, cert_no, type, body_text, issued_by)
        VALUES (${ctx.schoolId}, ${staffId}, ${certNo}, ${type}, ${bodyText}, ${issuedBy ?? null})
        RETURNING *`
  ).then((r: any) => r.rows);
  res.status(201).json(row);
});

router.delete("/staff-certificates/:certId", async (req, res): Promise<void> => {
  const ctx = getCtx(req);
  await db.execute(
    sql`DELETE FROM staff_certificates WHERE id = ${req.params.certId} AND school_id = ${ctx.schoolId}`
  );
  res.status(204).end();
});

export default router;
