import { Router, type IRouter } from "express";
import jwt from "jsonwebtoken";
import { eq, and } from "drizzle-orm";
import { db, staffTable, guardiansTable, studentsTable, membershipsTable, usersTable } from "@workspace/db";

const router: IRouter = Router();

const JWT_SECRET = process.env.JWT_SECRET || "edvixpro-custom-auth-dev-secret-2024";
const COOKIE_NAME = "edvix_token";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

export { JWT_SECRET, COOKIE_NAME };

router.post("/auth/custom-login", async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: "Username and password are required" });
    }

    const u = username.trim();
    const p = password.trim();

    // Try staff first
    const [staff] = await db
      .select()
      .from(staffTable)
      .where(and(eq(staffTable.loginUsername, u), eq(staffTable.loginPassword, p)));

    if (staff) {
      const membership = await db
        .select()
        .from(membershipsTable)
        .where(and(eq(membershipsTable.schoolId, staff.schoolId), eq(membershipsTable.linkedStaffId, staff.id)))
        .then((r) => r[0] ?? null);

      // Find or create a usersTable entry
      let user = staff.email
        ? await db.select().from(usersTable).where(eq(usersTable.email, staff.email)).then((r) => r[0] ?? null)
        : null;

      if (!user) {
        const syntheticEmail = `staff-${staff.id}@edvixpro.local`;
        user = await db.select().from(usersTable).where(eq(usersTable.email, syntheticEmail)).then((r) => r[0] ?? null);
        if (!user) {
          [user] = await db.insert(usersTable).values({
            email: staff.email || syntheticEmail,
            firstName: staff.firstName,
            lastName: staff.lastName,
            isPlatformOwner: false,
            activeSchoolId: staff.schoolId,
          }).returning();
        }
      }

      // Ensure activeSchoolId is set
      if (!user.activeSchoolId) {
        await db.update(usersTable).set({ activeSchoolId: staff.schoolId }).where(eq(usersTable.id, user.id));
      }

      const role = membership?.role ?? staff.role ?? "teacher";
      const payload = {
        type: "custom",
        userId: user.id,
        schoolId: staff.schoolId,
        membershipId: membership?.id ?? null,
        role,
        staffId: staff.id,
        guardianId: null as string | null,
        studentId: null as string | null,
      };

      const token = jwt.sign(payload, JWT_SECRET, { expiresIn: "30d" });

      res.cookie(COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        maxAge: COOKIE_MAX_AGE * 1000,
        path: "/",
      });

      return res.json({
        ok: true,
        role,
        firstName: staff.firstName,
        lastName: staff.lastName,
        schoolId: staff.schoolId,
      });
    }

    // Try guardian
    const [guardian] = await db
      .select()
      .from(guardiansTable)
      .where(and(eq(guardiansTable.loginUsername, u), eq(guardiansTable.loginPassword, p)));

    if (guardian) {
      const membership = await db
        .select()
        .from(membershipsTable)
        .where(and(eq(membershipsTable.schoolId, guardian.schoolId), eq(membershipsTable.linkedGuardianId, guardian.id)))
        .then((r) => r[0] ?? null);

      let user = guardian.email
        ? await db.select().from(usersTable).where(eq(usersTable.email, guardian.email)).then((r) => r[0] ?? null)
        : null;

      if (!user) {
        const syntheticEmail = `guardian-${guardian.id}@edvixpro.local`;
        user = await db.select().from(usersTable).where(eq(usersTable.email, syntheticEmail)).then((r) => r[0] ?? null);
        if (!user) {
          [user] = await db.insert(usersTable).values({
            email: guardian.email || syntheticEmail,
            firstName: guardian.firstName,
            lastName: guardian.lastName,
            isPlatformOwner: false,
            activeSchoolId: guardian.schoolId,
          }).returning();
        }
      }

      if (!user.activeSchoolId) {
        await db.update(usersTable).set({ activeSchoolId: guardian.schoolId }).where(eq(usersTable.id, user.id));
      }

      const role = membership?.role ?? "parent";
      const payload = {
        type: "custom",
        userId: user.id,
        schoolId: guardian.schoolId,
        membershipId: membership?.id ?? null,
        role,
        staffId: null as string | null,
        guardianId: guardian.id,
        studentId: null as string | null,
      };

      const token = jwt.sign(payload, JWT_SECRET, { expiresIn: "30d" });

      res.cookie(COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        maxAge: COOKIE_MAX_AGE * 1000,
        path: "/",
      });

      return res.json({
        ok: true,
        role,
        firstName: guardian.firstName,
        lastName: guardian.lastName,
        schoolId: guardian.schoolId,
      });
    }

    return res.status(401).json({ error: "Invalid username or password" });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Mobile login — returns token in body instead of cookie (for native apps)
router.post("/auth/mobile-login", async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: "Username and password are required" });
    }

    const u = username.trim();
    const p = password.trim();

    // Try staff first
    const [staff] = await db
      .select()
      .from(staffTable)
      .where(and(eq(staffTable.loginUsername, u), eq(staffTable.loginPassword, p)));

    if (staff) {
      const membership = await db
        .select()
        .from(membershipsTable)
        .where(and(eq(membershipsTable.schoolId, staff.schoolId), eq(membershipsTable.linkedStaffId, staff.id)))
        .then((r) => r[0] ?? null);

      let user = staff.email
        ? await db.select().from(usersTable).where(eq(usersTable.email, staff.email)).then((r) => r[0] ?? null)
        : null;

      if (!user) {
        const syntheticEmail = `staff-${staff.id}@edvixpro.local`;
        user = await db.select().from(usersTable).where(eq(usersTable.email, syntheticEmail)).then((r) => r[0] ?? null);
        if (!user) {
          [user] = await db.insert(usersTable).values({
            email: staff.email || syntheticEmail,
            firstName: staff.firstName,
            lastName: staff.lastName,
            isPlatformOwner: false,
            activeSchoolId: staff.schoolId,
          }).returning();
        }
      }

      if (!user.activeSchoolId) {
        await db.update(usersTable).set({ activeSchoolId: staff.schoolId }).where(eq(usersTable.id, user.id));
      }

      const role = membership?.role ?? staff.role ?? "teacher";
      const payload = {
        type: "custom",
        userId: user.id,
        schoolId: staff.schoolId,
        membershipId: membership?.id ?? null,
        role,
        staffId: staff.id,
        guardianId: null as string | null,
        studentId: null as string | null,
      };

      const token = jwt.sign(payload, JWT_SECRET, { expiresIn: "30d" });

      return res.json({
        ok: true,
        token,
        role,
        firstName: staff.firstName,
        lastName: staff.lastName,
        schoolId: staff.schoolId,
        staffId: staff.id,
        guardianId: null,
        studentId: null,
      });
    }

    // Try guardian
    const [guardian] = await db
      .select()
      .from(guardiansTable)
      .where(and(eq(guardiansTable.loginUsername, u), eq(guardiansTable.loginPassword, p)));

    if (guardian) {
      let membership = await db
        .select()
        .from(membershipsTable)
        .where(and(eq(membershipsTable.schoolId, guardian.schoolId), eq(membershipsTable.linkedGuardianId, guardian.id)))
        .then((r) => r[0] ?? null);

      const syntheticGuardianEmail = guardian.email || `guardian-${guardian.id}@edvixpro.local`;

      let user = guardian.email
        ? await db.select().from(usersTable).where(eq(usersTable.email, guardian.email)).then((r) => r[0] ?? null)
        : null;

      if (!user) {
        user = await db.select().from(usersTable).where(eq(usersTable.email, syntheticGuardianEmail)).then((r) => r[0] ?? null);
        if (!user) {
          [user] = await db.insert(usersTable).values({
            email: syntheticGuardianEmail,
            firstName: guardian.firstName,
            lastName: guardian.lastName,
            isPlatformOwner: false,
            activeSchoolId: guardian.schoolId,
          }).returning();
        }
      }

      if (!user.activeSchoolId) {
        await db.update(usersTable).set({ activeSchoolId: guardian.schoolId }).where(eq(usersTable.id, user.id));
      }

      // Ensure membership exists so resolveCtx works (Clerk fallback path)
      if (!membership) {
        [membership] = await db.insert(membershipsTable).values({
          schoolId: guardian.schoolId,
          userId: user.id,
          email: syntheticGuardianEmail,
          role: "parent",
          status: "active",
          linkedGuardianId: guardian.id,
        }).returning();
      } else if (!membership.userId) {
        await db.update(membershipsTable).set({ userId: user.id }).where(eq(membershipsTable.id, membership.id));
      }

      const role = membership.role ?? "parent";
      const payload = {
        type: "custom",
        userId: user.id,
        schoolId: guardian.schoolId,
        membershipId: membership.id,
        role,
        staffId: null as string | null,
        guardianId: guardian.id,
        studentId: null as string | null,
      };

      const token = jwt.sign(payload, JWT_SECRET, { expiresIn: "30d" });

      return res.json({
        ok: true,
        token,
        role,
        firstName: guardian.firstName,
        lastName: guardian.lastName,
        schoolId: guardian.schoolId,
        staffId: null,
        guardianId: guardian.id,
        studentId: null,
      });
    }

    // Try student
    const [student] = await db
      .select()
      .from(studentsTable)
      .where(and(eq(studentsTable.loginUsername, u), eq(studentsTable.loginPassword, p)));

    if (student) {
      let membership = await db
        .select()
        .from(membershipsTable)
        .where(and(eq(membershipsTable.schoolId, student.schoolId), eq(membershipsTable.linkedStudentId, student.id)))
        .then((r) => r[0] ?? null);

      const syntheticStudentEmail = student.email || `student-${student.id}@edvixpro.local`;

      let user = student.email
        ? await db.select().from(usersTable).where(eq(usersTable.email, student.email)).then((r) => r[0] ?? null)
        : null;

      if (!user) {
        user = await db.select().from(usersTable).where(eq(usersTable.email, syntheticStudentEmail)).then((r) => r[0] ?? null);
        if (!user) {
          [user] = await db.insert(usersTable).values({
            email: syntheticStudentEmail,
            firstName: student.firstName,
            lastName: student.lastName,
            isPlatformOwner: false,
            activeSchoolId: student.schoolId,
          }).returning();
        }
      }

      if (!user.activeSchoolId) {
        await db.update(usersTable).set({ activeSchoolId: student.schoolId }).where(eq(usersTable.id, user.id));
      }

      // Ensure membership exists
      if (!membership) {
        [membership] = await db.insert(membershipsTable).values({
          schoolId: student.schoolId,
          userId: user.id,
          email: syntheticStudentEmail,
          role: "student",
          status: "active",
          linkedStudentId: student.id,
        }).returning();
      } else if (!membership.userId) {
        await db.update(membershipsTable).set({ userId: user.id }).where(eq(membershipsTable.id, membership.id));
      }

      const role = membership.role ?? "student";
      const payload = {
        type: "custom",
        userId: user.id,
        schoolId: student.schoolId,
        membershipId: membership.id,
        role,
        staffId: null as string | null,
        guardianId: null as string | null,
        studentId: student.id,
      };

      const token = jwt.sign(payload, JWT_SECRET, { expiresIn: "30d" });

      return res.json({
        ok: true,
        token,
        role,
        firstName: student.firstName,
        lastName: student.lastName,
        schoolId: student.schoolId,
        staffId: null,
        guardianId: null,
        studentId: student.id,
      });
    }

    return res.status(401).json({ error: "Invalid username or password" });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/auth/custom-logout", (req, res) => {
  res.clearCookie(COOKIE_NAME, { path: "/" });
  res.json({ ok: true });
});

export default router;
