import {
  db,
  pool,
  plansTable,
  schoolsTable,
  subscriptionInvoicesTable,
  membershipsTable,
  usersTable,
  staffTable,
  studentsTable,
  guardiansTable,
  guardianStudentsTable,
  classesTable,
  subjectsTable,
  termsTable,
  attendanceTable,
  examsTable,
  gradesTable,
  feeHeadsTable,
  feeStructuresTable,
  feeInvoicesTable,
  feePaymentsTable,
  feeConcessionsTable,
  feeReceiptsTable,
  feeRefundsTable,
  feeAdvancePaymentsTable,
  feeAuditLogsTable,
  announcementsTable,
  // Accounting
  coaTable,
  bankAccountsTable,
  vouchersTable,
  voucherLinesTable,
  budgetsTable,
  // Curriculum
  academicSessionsTable,
  sessionVacationsTable,
  curriculumMapsTable,
  curriculumChaptersTable,
  curriculumTopicsTable,
  lessonPlansTable,
  curriculumResourcesTable,
  topicProgressTable,
  curriculumSubjectTeachersTable,
  // Front Desk
  frontDeskVisitorsTable,
  frontDeskInquiriesTable,
  frontDeskComplaintsTable,
  frontDeskComplaintHistoryTable,
  // Staff Records
  staffAcademicRecordsTable,
  staffWorkExperienceTable,
  staffAttendanceTable,
  // Staff Assessment
  staffAssessmentCyclesTable,
  staffAssessmentCriteriaTable,
  staffAssessmentsTable,
  staffAssessmentScoresTable,
  // Recruitment
  jobPostingsTable,
  applicationsTable,
  interviewsTable,
  // PTM
  ptmSessionsTable,
  ptmSlotsTable,
  ptmMeetingsTable,
  ptmAttendeesTable,
  // Payroll
  salaryStructuresTable,
  payrollRecordsTable,
  loansTable,
  securityHoldsTable,
  holdLedgerTable,
  salaryIncrementsTable,
  payrollAuditTable,
  // Comms
  messageThreadsTable,
  threadParticipantsTable,
  messagesTable,
  // Circulars
  circularsTable,
  circularAuditLogsTable,
  // Settings
  campusSettingsTable,
  performanceRemarkConfigsTable,
  dateSheetEntriesTable,
} from "@workspace/db";
import { ne } from "drizzle-orm";

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}

function daysFromNow(n: number) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
}

async function main() {
  console.log("Clearing existing demo data...");
  // Circulars
  await db.delete(circularAuditLogsTable);
  await db.delete(circularsTable);
  // Comms
  await db.delete(messagesTable);
  await db.delete(threadParticipantsTable);
  await db.delete(messageThreadsTable);
  // PTM
  await db.delete(ptmAttendeesTable);
  await db.delete(ptmMeetingsTable);
  await db.delete(ptmSlotsTable);
  await db.delete(ptmSessionsTable);
  // Recruitment
  await db.delete(interviewsTable);
  await db.delete(applicationsTable);
  await db.delete(jobPostingsTable);
  // Staff Assessment
  await db.delete(staffAssessmentScoresTable);
  await db.delete(staffAssessmentsTable);
  await db.delete(staffAssessmentCriteriaTable);
  await db.delete(staffAssessmentCyclesTable);
  // Staff Records
  await db.delete(staffAttendanceTable);
  await db.delete(staffWorkExperienceTable);
  await db.delete(staffAcademicRecordsTable);
  // Curriculum
  await db.delete(topicProgressTable);
  await db.delete(curriculumResourcesTable);
  await db.delete(lessonPlansTable);
  await db.delete(curriculumTopicsTable);
  await db.delete(curriculumChaptersTable);
  await db.delete(curriculumSubjectTeachersTable);
  await db.delete(curriculumMapsTable);
  await db.delete(sessionVacationsTable);
  await db.delete(academicSessionsTable);
  // Front Desk
  await db.delete(frontDeskComplaintHistoryTable);
  await db.delete(frontDeskComplaintsTable);
  await db.delete(frontDeskInquiriesTable);
  await db.delete(frontDeskVisitorsTable);
  // Payroll
  await db.delete(holdLedgerTable);
  await db.delete(securityHoldsTable);
  await db.delete(loansTable);
  await db.delete(salaryIncrementsTable);
  await db.delete(payrollAuditTable);
  await db.delete(payrollRecordsTable);
  await db.delete(salaryStructuresTable);
  // Accounting
  await db.delete(budgetsTable);
  await db.delete(voucherLinesTable);
  await db.delete(vouchersTable);
  await db.delete(bankAccountsTable);
  await db.delete(coaTable);
  // Settings
  await db.delete(dateSheetEntriesTable);
  await db.delete(performanceRemarkConfigsTable);
  await db.delete(campusSettingsTable);
  // Fees
  await db.delete(feeAuditLogsTable);
  await db.delete(feeAdvancePaymentsTable);
  await db.delete(feeRefundsTable);
  await db.delete(feeReceiptsTable);
  await db.delete(feeConcessionsTable);
  await db.delete(feePaymentsTable);
  await db.delete(feeInvoicesTable);
  await db.delete(feeStructuresTable);
  await db.delete(feeHeadsTable);
  await db.delete(gradesTable);
  await db.delete(examsTable);
  await db.delete(attendanceTable);
  await db.delete(announcementsTable);
  await db.delete(guardianStudentsTable);
  await db.delete(guardiansTable);
  await db.delete(studentsTable);
  await db.delete(staffTable);
  await db.delete(subjectsTable);
  await db.delete(termsTable);
  await db.delete(subscriptionInvoicesTable);
  await db.delete(membershipsTable);
  await db.delete(schoolsTable);
  await db.delete(plansTable);

  // ─── Plans ─────────────────────────────────────────────────────────────────
  console.log("Seeding plans...");
  const [starter, growth] = await db
    .insert(plansTable)
    .values([
      { name: "Starter",  monthlyPrice: 49,  maxStudents: 200,  maxStaff: 25,  features: ["Student management", "Attendance", "Announcements"], active: true },
      { name: "Growth",   monthlyPrice: 149, maxStudents: 1000, maxStaff: 120, features: ["Everything in Starter", "Grades & report cards", "Fees & invoicing", "Parent portal"], active: true },
    ])
    .returning();

  // ─── School ─────────────────────────────────────────────────────────────────
  console.log("Seeding school...");
  const periodEnd = new Date();
  periodEnd.setMonth(periodEnd.getMonth() + 1);
  const [school] = await db
    .insert(schoolsTable)
    .values({
      name: "Greenwood High",
      slug: "greenwood-high",
      address: "120 Maple Avenue, Springfield",
      phone: "+92 21 555 0100",
      email: "office@greenwood.edu",
      adminEmail: "admin@greenwood.edu",
      planId: growth.id,
      subscriptionStatus: "active",
      selfPayEnabled: true,
      monthlyPrice: 149,
      maxStudents: 1000,
      maxStaff: 120,
      currentPeriodEnd: isoDate(periodEnd),
    })
    .returning();
  const schoolId = school.id;

  // ─── Campus Settings ─────────────────────────────────────────────────────────
  console.log("Seeding campus settings...");
  await db.insert(campusSettingsTable).values({
    schoolId,
    academicYear: "2025-2026",
    timezone: "Asia/Karachi",
    currency: "PKR",
    motto: "Excellence Through Knowledge",
    principalName: "Dr. Khalid Mehmood",
    workingDays: 5,
    sessionStartMonth: 9,
    admissionPrefix: "ADM",
  });

  // ─── Performance Remark Configs ──────────────────────────────────────────────
  console.log("Seeding performance remark configs...");
  await db.insert(performanceRemarkConfigsTable).values([
    { schoolId, grade: "A+", markFrom: 90, markUpto: 100, icon: "🌟", remarksComment: "Outstanding performance – a remarkable achievement!", sortOrder: 1 },
    { schoolId, grade: "A",  markFrom: 80, markUpto: 89,  icon: "⭐", remarksComment: "Excellent work – keep up the great effort!",            sortOrder: 2 },
    { schoolId, grade: "B",  markFrom: 70, markUpto: 79,  icon: "👍", remarksComment: "Good performance – with a little more effort you can excel!", sortOrder: 3 },
    { schoolId, grade: "C",  markFrom: 60, markUpto: 69,  icon: "📘", remarksComment: "Satisfactory – focus more on weak areas.",              sortOrder: 4 },
    { schoolId, grade: "D",  markFrom: 50, markUpto: 59,  icon: "⚠️", remarksComment: "Needs improvement – regular study and practice required.", sortOrder: 5 },
    { schoolId, grade: "F",  markFrom: 0,  markUpto: 49,  icon: "❌", remarksComment: "Fail – requires immediate attention and remedial work.", sortOrder: 6 },
  ]);

  // ─── Terms ──────────────────────────────────────────────────────────────────
  console.log("Seeding terms...");
  const [term1, term2] = await db
    .insert(termsTable)
    .values([
      { schoolId, name: "Term 1", academicYear: "2025-2026", startDate: isoDate(new Date(2025, 8, 1)),  endDate: isoDate(new Date(2025, 11, 20)), isCurrent: true },
      { schoolId, name: "Term 2", academicYear: "2025-2026", startDate: isoDate(new Date(2026, 0, 5)),  endDate: isoDate(new Date(2026, 3, 30)),  isCurrent: false },
    ])
    .returning();

  const subjects = await db
    .insert(subjectsTable)
    .values([
      { schoolId, name: "Mathematics",    code: "MATH" },
      { schoolId, name: "English",        code: "ENG" },
      { schoolId, name: "Science",        code: "SCI" },
      { schoolId, name: "Social Studies", code: "SS" },
      { schoolId, name: "Urdu",           code: "URD" },
      { schoolId, name: "Islamiat",       code: "ISL" },
      { schoolId, name: "Computer",       code: "COMP" },
    ])
    .returning();

  // ─── Staff ──────────────────────────────────────────────────────────────────
  console.log("Seeding staff...");
  const staff = await db
    .insert(staffTable)
    .values([
      { schoolId, firstName: "Sarah",   lastName: "Mitchell", email: "sarah.mitchell@greenwood.edu",  phone: "+92 21 555 0111", title: "Senior Teacher",    department: "Mathematics",    employeeId: "EMP001", role: "teacher", joiningDate: "2020-09-01", basicSalary: 55000 },
      { schoolId, firstName: "David",   lastName: "Owens",    email: "david.owens@greenwood.edu",     phone: "+92 21 555 0112", title: "Head of English",   department: "English",        employeeId: "EMP002", role: "teacher", joiningDate: "2019-01-15", basicSalary: 60000 },
      { schoolId, firstName: "Priya",   lastName: "Sharma",   email: "priya.sharma@greenwood.edu",    phone: "+92 21 555 0113", title: "Science Teacher",   department: "Science",        employeeId: "EMP003", role: "teacher", joiningDate: "2021-03-10", basicSalary: 52000 },
      { schoolId, firstName: "Ahmed",   lastName: "Khan",     email: "ahmed.khan@greenwood.edu",      phone: "+92 21 555 0114", title: "Accounts Officer",  department: "Administration", employeeId: "EMP004", role: "admin",   joiningDate: "2018-07-01", basicSalary: 65000 },
      { schoolId, firstName: "Fatima",  lastName: "Siddiqui", email: "fatima.siddiqui@greenwood.edu", phone: "+92 21 555 0115", title: "Class Teacher",     department: "Arts",           employeeId: "EMP005", role: "teacher", joiningDate: "2022-04-01", basicSalary: 48000 },
    ])
    .returning();

  for (const s of staff) {
    await db.insert(membershipsTable).values({
      schoolId, email: s.email!.toLowerCase(),
      role: s.role === "admin" ? "admin" : "teacher",
      status: "active", linkedStaffId: s.id,
    });
  }

  // ─── Classes ────────────────────────────────────────────────────────────────
  console.log("Seeding classes...");
  const classes = await db
    .insert(classesTable)
    .values([
      { schoolId, name: "Grade 5A", gradeLevel: "5", section: "A", classTeacherId: staff[0].id, academicYear: "2025-2026" },
      { schoolId, name: "Grade 6B", gradeLevel: "6", section: "B", classTeacherId: staff[1].id, academicYear: "2025-2026" },
      { schoolId, name: "Grade 7A", gradeLevel: "7", section: "A", classTeacherId: staff[2].id, academicYear: "2025-2026" },
      { schoolId, name: "Grade 8C", gradeLevel: "8", section: "C", classTeacherId: staff[4].id, academicYear: "2025-2026" },
    ])
    .returning();

  // ─── Students (20 students across 4 classes) ────────────────────────────────
  console.log("Seeding students...");
  const students = await db
    .insert(studentsTable)
    .values([
      // Grade 5A (5 students)
      { schoolId, firstName: "Emma",     lastName: "Johnson",   email: "emma.j@student.greenwood.edu",      admissionNo: "ADM0001", classId: classes[0].id, gender: "female", dateOfBirth: isoDate(new Date(2015, 3, 12)),  guardianName: "Michael Johnson",   guardianPhone: "+92 300 2010001", guardianEmail: "michael.johnson@example.com", status: "active" },
      { schoolId, firstName: "Liam",     lastName: "Brown",     admissionNo: "ADM0002", classId: classes[0].id, gender: "male",   dateOfBirth: isoDate(new Date(2015, 7,  3)),  guardianName: "Anna Brown",        guardianPhone: "+92 300 2020002", status: "active" },
      { schoolId, firstName: "Mia",      lastName: "Garcia",    admissionNo: "ADM0003", classId: classes[0].id, gender: "female", dateOfBirth: isoDate(new Date(2015, 0, 20)),  guardianName: "Maria Garcia",      guardianPhone: "+92 300 2020003", status: "active" },
      { schoolId, firstName: "Omar",     lastName: "Farooq",    admissionNo: "ADM0004", classId: classes[0].id, gender: "male",   dateOfBirth: isoDate(new Date(2015, 5, 14)),  guardianName: "Tariq Farooq",      guardianPhone: "+92 300 2020004", status: "active" },
      { schoolId, firstName: "Zara",     lastName: "Sheikh",    admissionNo: "ADM0005", classId: classes[0].id, gender: "female", dateOfBirth: isoDate(new Date(2015, 9, 22)),  guardianName: "Bilal Sheikh",      guardianPhone: "+92 300 2020005", status: "active" },
      // Grade 6B (5 students)
      { schoolId, firstName: "Olivia",   lastName: "Davis",     admissionNo: "ADM0006", classId: classes[1].id, gender: "female", dateOfBirth: isoDate(new Date(2014, 1, 22)),  guardianName: "Michael Johnson",   guardianPhone: "+92 300 2010001", guardianEmail: "michael.johnson@example.com", status: "active" },
      { schoolId, firstName: "Noah",     lastName: "Wilson",    admissionNo: "ADM0007", classId: classes[1].id, gender: "male",   dateOfBirth: isoDate(new Date(2014, 5, 15)),  guardianName: "James Wilson",      guardianPhone: "+92 300 2020006", status: "active" },
      { schoolId, firstName: "Sara",     lastName: "Ahmed",     admissionNo: "ADM0008", classId: classes[1].id, gender: "female", dateOfBirth: isoDate(new Date(2014, 3,  8)),  guardianName: "Imran Ahmed",       guardianPhone: "+92 300 2020007", status: "active" },
      { schoolId, firstName: "Hamza",    lastName: "Malik",     admissionNo: "ADM0009", classId: classes[1].id, gender: "male",   dateOfBirth: isoDate(new Date(2014, 10, 1)),  guardianName: "Asif Malik",        guardianPhone: "+92 300 2020008", status: "active" },
      { schoolId, firstName: "Isha",     lastName: "Rehman",    admissionNo: "ADM0010", classId: classes[1].id, gender: "female", dateOfBirth: isoDate(new Date(2014, 7, 17)),  guardianName: "Khalid Rehman",     guardianPhone: "+92 300 2020009", status: "active" },
      // Grade 7A (5 students)
      { schoolId, firstName: "Sophia",   lastName: "Martinez",  admissionNo: "ADM0011", classId: classes[2].id, gender: "female", dateOfBirth: isoDate(new Date(2013, 8, 30)),  guardianName: "Carlos Martinez",   guardianPhone: "+92 300 2020010", status: "active" },
      { schoolId, firstName: "James",    lastName: "Anderson",  admissionNo: "ADM0012", classId: classes[2].id, gender: "male",   dateOfBirth: isoDate(new Date(2013, 2, 18)),  guardianName: "Linda Anderson",    guardianPhone: "+92 300 2020011", status: "active" },
      { schoolId, firstName: "Lucas",    lastName: "Robinson",  admissionNo: "ADM0013", classId: classes[2].id, gender: "male",   dateOfBirth: isoDate(new Date(2013, 11, 8)),  guardianName: "Robert Robinson",   guardianPhone: "+92 300 2020012", status: "active" },
      { schoolId, firstName: "Ali",      lastName: "Hassan",    admissionNo: "ADM0014", classId: classes[2].id, gender: "male",   dateOfBirth: isoDate(new Date(2013, 4, 25)),  guardianName: "Amjad Hassan",      guardianPhone: "+92 300 2020013", status: "active" },
      { schoolId, firstName: "Nadia",    lastName: "Qureshi",   admissionNo: "ADM0015", classId: classes[2].id, gender: "female", dateOfBirth: isoDate(new Date(2013, 6, 12)),  guardianName: "Pervaiz Qureshi",   guardianPhone: "+92 300 2020014", status: "active" },
      // Grade 8C (5 students)
      { schoolId, firstName: "Aisha",    lastName: "Patel",     admissionNo: "ADM0016", classId: classes[3].id, gender: "female", dateOfBirth: isoDate(new Date(2012, 6, 25)),  guardianName: "Raj Patel",         guardianPhone: "+92 300 2020015", status: "active" },
      { schoolId, firstName: "Ethan",    lastName: "Thomas",    admissionNo: "ADM0017", classId: classes[3].id, gender: "male",   dateOfBirth: isoDate(new Date(2012, 10, 5)),  guardianName: "Susan Thomas",      guardianPhone: "+92 300 2020016", status: "active" },
      { schoolId, firstName: "Rania",    lastName: "Baig",      admissionNo: "ADM0018", classId: classes[3].id, gender: "female", dateOfBirth: isoDate(new Date(2012, 1, 19)),  guardianName: "Nadeem Baig",       guardianPhone: "+92 300 2020017", status: "active" },
      { schoolId, firstName: "Faisal",   lastName: "Chaudhry",  admissionNo: "ADM0019", classId: classes[3].id, gender: "male",   dateOfBirth: isoDate(new Date(2012, 8,  3)),  guardianName: "Usman Chaudhry",    guardianPhone: "+92 300 2020018", status: "active" },
      { schoolId, firstName: "Layla",    lastName: "Hussain",   admissionNo: "ADM0020", classId: classes[3].id, gender: "female", dateOfBirth: isoDate(new Date(2012, 3, 28)),  guardianName: "Sajid Hussain",     guardianPhone: "+92 300 2020019", status: "active" },
    ])
    .returning();

  await db.insert(membershipsTable).values({
    schoolId, email: "emma.j@student.greenwood.edu",
    role: "student", status: "active", linkedStudentId: students[0].id,
  });

  // ─── Guardians ──────────────────────────────────────────────────────────────
  console.log("Seeding guardians...");
  const [guardian] = await db
    .insert(guardiansTable)
    .values({
      schoolId, firstName: "Michael", lastName: "Johnson",
      email: "michael.johnson@example.com", phone: "+92 300 2010001", relation: "Father",
    })
    .returning();
  await db.insert(membershipsTable).values({
    schoolId, email: "michael.johnson@example.com",
    role: "parent", status: "active", linkedGuardianId: guardian.id,
  });
  await db.insert(guardianStudentsTable).values([
    { schoolId, guardianId: guardian.id, studentId: students[0].id },
    { schoolId, guardianId: guardian.id, studentId: students[5].id },
  ]);

  // ─── Attendance ─────────────────────────────────────────────────────────────
  console.log("Seeding attendance...");
  const today = isoDate(new Date());
  const yesterday = isoDate(daysAgo(1));
  await db.insert(attendanceTable).values([
    { schoolId, classId: classes[0].id, studentId: students[0].id, date: today,     status: "present" },
    { schoolId, classId: classes[0].id, studentId: students[1].id, date: today,     status: "late" },
    { schoolId, classId: classes[0].id, studentId: students[2].id, date: today,     status: "present" },
    { schoolId, classId: classes[0].id, studentId: students[3].id, date: today,     status: "absent" },
    { schoolId, classId: classes[0].id, studentId: students[4].id, date: today,     status: "present" },
    { schoolId, classId: classes[1].id, studentId: students[5].id, date: today,     status: "present" },
    { schoolId, classId: classes[1].id, studentId: students[6].id, date: today,     status: "absent" },
    { schoolId, classId: classes[1].id, studentId: students[7].id, date: today,     status: "present" },
    { schoolId, classId: classes[1].id, studentId: students[8].id, date: today,     status: "late" },
    { schoolId, classId: classes[1].id, studentId: students[9].id, date: today,     status: "present" },
    { schoolId, classId: classes[0].id, studentId: students[0].id, date: yesterday, status: "present" },
    { schoolId, classId: classes[0].id, studentId: students[1].id, date: yesterday, status: "present" },
    { schoolId, classId: classes[1].id, studentId: students[5].id, date: yesterday, status: "absent" },
    { schoolId, classId: classes[1].id, studentId: students[6].id, date: yesterday, status: "absent" },
    { schoolId, classId: classes[2].id, studentId: students[10].id, date: isoDate(daysAgo(2)), status: "present" },
    { schoolId, classId: classes[2].id, studentId: students[11].id, date: isoDate(daysAgo(2)), status: "late" },
    { schoolId, classId: classes[2].id, studentId: students[12].id, date: isoDate(daysAgo(2)), status: "present" },
    { schoolId, classId: classes[3].id, studentId: students[15].id, date: isoDate(daysAgo(2)), status: "present" },
    { schoolId, classId: classes[3].id, studentId: students[16].id, date: isoDate(daysAgo(2)), status: "absent" },
  ]);

  // ─── Exams & Grades ─────────────────────────────────────────────────────────
  console.log("Seeding exams & grades...");
  const exams = await db
    .insert(examsTable)
    .values([
      { schoolId, name: "Mid-Term Math",        termId: term1.id, subjectId: subjects[0].id, classId: classes[0].id, maxMarks: 100, date: isoDate(new Date(2025, 9, 15)), status: "result_declared" },
      { schoolId, name: "Mid-Term English",     termId: term1.id, subjectId: subjects[1].id, classId: classes[0].id, maxMarks: 100, date: isoDate(new Date(2025, 9, 17)), status: "result_declared" },
      { schoolId, name: "Mid-Term Science",     termId: term1.id, subjectId: subjects[2].id, classId: classes[1].id, maxMarks: 100, date: isoDate(new Date(2025, 9, 19)), status: "completed" },
      { schoolId, name: "Mid-Term Urdu",        termId: term1.id, subjectId: subjects[4].id, classId: classes[2].id, maxMarks: 100, date: isoDate(new Date(2025, 9, 20)), status: "result_declared" },
      { schoolId, name: "Final Exam – Math",    termId: term1.id, subjectId: subjects[0].id, classId: classes[0].id, maxMarks: 100, date: isoDate(daysFromNow(12)) },
      { schoolId, name: "Final Exam – Science", termId: term1.id, subjectId: subjects[2].id, classId: classes[1].id, maxMarks: 100, date: isoDate(daysFromNow(15)) },
      { schoolId, name: "Final Exam – English", termId: term1.id, subjectId: subjects[1].id, classId: classes[2].id, maxMarks: 100, date: isoDate(daysFromNow(18)) },
    ])
    .returning();

  await db.insert(gradesTable).values([
    { schoolId, examId: exams[0].id, studentId: students[0].id, marks: 88 },
    { schoolId, examId: exams[0].id, studentId: students[1].id, marks: 72 },
    { schoolId, examId: exams[0].id, studentId: students[2].id, marks: 95 },
    { schoolId, examId: exams[0].id, studentId: students[3].id, marks: 58 },
    { schoolId, examId: exams[0].id, studentId: students[4].id, marks: 81 },
    { schoolId, examId: exams[1].id, studentId: students[0].id, marks: 91 },
    { schoolId, examId: exams[1].id, studentId: students[1].id, marks: 65 },
    { schoolId, examId: exams[1].id, studentId: students[2].id, marks: 78 },
    { schoolId, examId: exams[2].id, studentId: students[5].id, marks: 78 },
    { schoolId, examId: exams[2].id, studentId: students[6].id, marks: 84 },
    { schoolId, examId: exams[2].id, studentId: students[7].id, marks: 92 },
    { schoolId, examId: exams[3].id, studentId: students[10].id, marks: 74 },
    { schoolId, examId: exams[3].id, studentId: students[11].id, marks: 88 },
    { schoolId, examId: exams[3].id, studentId: students[12].id, marks: 61 },
  ]);

  // ─── Fee Heads ──────────────────────────────────────────────────────────────
  console.log("Seeding fee heads...");
  const feeHeads = await db
    .insert(feeHeadsTable)
    .values([
      { schoolId, name: "Tuition Fee",      category: "tuition",   description: "Monthly tuition charges",        isActive: true },
      { schoolId, name: "Transport Fee",    category: "transport", description: "School bus / van charges",        isActive: true },
      { schoolId, name: "Exam Fee",         category: "exam",      description: "Per-term examination fee",        isActive: true },
      { schoolId, name: "Library Fee",      category: "other",     description: "Annual library subscription",     isActive: true },
      { schoolId, name: "Lab Fee",          category: "other",     description: "Science lab usage charges",       isActive: true },
      { schoolId, name: "Sports Fee",       category: "other",     description: "Sports & extracurricular",        isActive: true },
      { schoolId, name: "Development Fund", category: "other",     description: "Annual school development levy",  isActive: true },
    ])
    .returning();
  const [hTuition, hTransport, hExam, hLibrary, hLab, hSports, hDev] = feeHeads;

  // ─── Fee Structures ──────────────────────────────────────────────────────────
  console.log("Seeding fee structures...");
  const feeStructures = await db
    .insert(feeStructuresTable)
    .values([
      { schoolId, name: "Grade 5 Tuition – Sep 2025",  classId: classes[0].id, termId: term1.id, feeHeadId: hTuition.id,   amount: 1200, month: "2025-09", dueDate: "2025-09-30", lateFineType: "fixed",   lateFineAmount: 50,  lateFineAfterDays: 7 },
      { schoolId, name: "Grade 5 Tuition – Oct 2025",  classId: classes[0].id, termId: term1.id, feeHeadId: hTuition.id,   amount: 1200, month: "2025-10", dueDate: "2025-10-31", lateFineType: "fixed",   lateFineAmount: 50,  lateFineAfterDays: 7 },
      { schoolId, name: "Grade 5 Tuition – Nov 2025",  classId: classes[0].id, termId: term1.id, feeHeadId: hTuition.id,   amount: 1200, month: "2025-11", dueDate: "2025-11-30", lateFineType: "fixed",   lateFineAmount: 50,  lateFineAfterDays: 7 },
      { schoolId, name: "Grade 6 Tuition – Sep 2025",  classId: classes[1].id, termId: term1.id, feeHeadId: hTuition.id,   amount: 1350, month: "2025-09", dueDate: "2025-09-30", lateFineType: "fixed",   lateFineAmount: 50,  lateFineAfterDays: 7 },
      { schoolId, name: "Grade 6 Tuition – Oct 2025",  classId: classes[1].id, termId: term1.id, feeHeadId: hTuition.id,   amount: 1350, month: "2025-10", dueDate: "2025-10-31", lateFineType: "fixed",   lateFineAmount: 50,  lateFineAfterDays: 7 },
      { schoolId, name: "Grade 6 Tuition – Nov 2025",  classId: classes[1].id, termId: term1.id, feeHeadId: hTuition.id,   amount: 1350, month: "2025-11", dueDate: "2025-11-30", lateFineType: "fixed",   lateFineAmount: 50,  lateFineAfterDays: 7 },
      { schoolId, name: "Grade 7 Tuition – Sep 2025",  classId: classes[2].id, termId: term1.id, feeHeadId: hTuition.id,   amount: 1500, month: "2025-09", dueDate: "2025-09-30", lateFineType: "percent", lateFineAmount: 5,   lateFineAfterDays: 10 },
      { schoolId, name: "Grade 7 Tuition – Oct 2025",  classId: classes[2].id, termId: term1.id, feeHeadId: hTuition.id,   amount: 1500, month: "2025-10", dueDate: "2025-10-31", lateFineType: "percent", lateFineAmount: 5,   lateFineAfterDays: 10 },
      { schoolId, name: "Grade 7 Tuition – Nov 2025",  classId: classes[2].id, termId: term1.id, feeHeadId: hTuition.id,   amount: 1500, month: "2025-11", dueDate: "2025-11-30", lateFineType: "percent", lateFineAmount: 5,   lateFineAfterDays: 10 },
      { schoolId, name: "Grade 8 Tuition – Sep 2025",  classId: classes[3].id, termId: term1.id, feeHeadId: hTuition.id,   amount: 1650, month: "2025-09", dueDate: "2025-09-30", lateFineType: "percent", lateFineAmount: 5,   lateFineAfterDays: 10 },
      { schoolId, name: "Grade 8 Tuition – Oct 2025",  classId: classes[3].id, termId: term1.id, feeHeadId: hTuition.id,   amount: 1650, month: "2025-10", dueDate: "2025-10-31", lateFineType: "percent", lateFineAmount: 5,   lateFineAfterDays: 10 },
      { schoolId, name: "Grade 8 Tuition – Nov 2025",  classId: classes[3].id, termId: term1.id, feeHeadId: hTuition.id,   amount: 1650, month: "2025-11", dueDate: "2025-11-30", lateFineType: "percent", lateFineAmount: 5,   lateFineAfterDays: 10 },
      { schoolId, name: "Transport Fee – Sep 2025",    termId: term1.id, feeHeadId: hTransport.id, amount: 450,  month: "2025-09", dueDate: "2025-09-30" },
      { schoolId, name: "Transport Fee – Oct 2025",    termId: term1.id, feeHeadId: hTransport.id, amount: 450,  month: "2025-10", dueDate: "2025-10-31" },
      { schoolId, name: "Transport Fee – Nov 2025",    termId: term1.id, feeHeadId: hTransport.id, amount: 450,  month: "2025-11", dueDate: "2025-11-30" },
      { schoolId, name: "Exam Fee – Term 1",           termId: term1.id, feeHeadId: hExam.id,      amount: 200,  dueDate: "2025-10-01" },
      { schoolId, name: "Annual Library Fee",          feeHeadId: hLibrary.id, amount: 150 },
      { schoolId, name: "Annual Lab Fee",              feeHeadId: hLab.id,     amount: 300 },
      { schoolId, name: "Annual Sports Fee",           feeHeadId: hSports.id,  amount: 250 },
      { schoolId, name: "Development Fund",            feeHeadId: hDev.id,     amount: 500 },
    ])
    .returning();

  const [
    fs5Sep, fs5Oct, fs5Nov,
    fs6Sep, fs6Oct, fs6Nov,
    fs7Sep, fs7Oct, fs7Nov,
    fs8Sep, fs8Oct, fs8Nov,
    fsTrnSep, fsTrnOct, fsTrnNov,
    fsExam, fsLib, fsLab, fsSports, fsDev,
  ] = feeStructures;

  // ─── Fee Invoices ─────────────────────────────────────────────────────────
  console.log("Seeding fee invoices...");
  const invoices = await db.insert(feeInvoicesTable).values([
    { schoolId, studentId: students[0].id, feeStructureId: fs5Sep.id,  feeHeadId: hTuition.id,   description: "Grade 5 Tuition – Sep 2025", amount: 1200, amountPaid: 1200, status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(62) },
    { schoolId, studentId: students[0].id, feeStructureId: fs5Oct.id,  feeHeadId: hTuition.id,   description: "Grade 5 Tuition – Oct 2025", amount: 1200, amountPaid: 1200, status: "paid",    dueDate: "2025-10-31", paidAt: daysAgo(32) },
    { schoolId, studentId: students[0].id, feeStructureId: fs5Nov.id,  feeHeadId: hTuition.id,   description: "Grade 5 Tuition – Nov 2025", amount: 1200, amountPaid: 1200, status: "paid",    dueDate: "2025-11-30", paidAt: daysAgo(8) },
    { schoolId, studentId: students[0].id, feeStructureId: fsTrnSep.id, feeHeadId: hTransport.id, description: "Transport Fee – Sep 2025",  amount: 450,  amountPaid: 450,  status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(62) },
    { schoolId, studentId: students[0].id, feeStructureId: fsLib.id,   feeHeadId: hLibrary.id,   description: "Annual Library Fee",         amount: 150,  amountPaid: 150,  status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(60) },
    { schoolId, studentId: students[1].id, feeStructureId: fs5Sep.id,  feeHeadId: hTuition.id,   description: "Grade 5 Tuition – Sep 2025", amount: 1200, amountPaid: 600,  status: "partial", dueDate: "2025-09-30", fineAmount: 50 },
    { schoolId, studentId: students[1].id, feeStructureId: fs5Oct.id,  feeHeadId: hTuition.id,   description: "Grade 5 Tuition – Oct 2025", amount: 1200, amountPaid: 0,    status: "unpaid",  dueDate: "2025-10-31", fineAmount: 100 },
    { schoolId, studentId: students[1].id, feeStructureId: fs5Nov.id,  feeHeadId: hTuition.id,   description: "Grade 5 Tuition – Nov 2025", amount: 1200, amountPaid: 0,    status: "unpaid",  dueDate: "2025-11-30" },
    { schoolId, studentId: students[1].id, feeStructureId: fsTrnOct.id, feeHeadId: hTransport.id, description: "Transport Fee – Oct 2025",  amount: 450,  amountPaid: 0,    status: "unpaid",  dueDate: "2025-10-31", fineAmount: 50 },
    { schoolId, studentId: students[2].id, feeStructureId: fs5Sep.id,  feeHeadId: hTuition.id,   description: "Grade 5 Tuition – Sep 2025", amount: 1200, amountPaid: 1200, status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(55) },
    { schoolId, studentId: students[2].id, feeStructureId: fs5Oct.id,  feeHeadId: hTuition.id,   description: "Grade 5 Tuition – Oct 2025", amount: 1200, amountPaid: 1200, status: "paid",    dueDate: "2025-10-31", paidAt: daysAgo(25) },
    { schoolId, studentId: students[2].id, feeStructureId: fs5Nov.id,  feeHeadId: hTuition.id,   description: "Grade 5 Tuition – Nov 2025", amount: 1200, amountPaid: 1200, status: "paid",    dueDate: "2025-11-30", paidAt: daysAgo(5) },
    { schoolId, studentId: students[2].id, feeStructureId: fsExam.id,  feeHeadId: hExam.id,      description: "Exam Fee – Term 1",          amount: 200,  amountPaid: 200,  status: "paid",    dueDate: "2025-10-01", paidAt: daysAgo(40) },
    { schoolId, studentId: students[3].id, feeStructureId: fs5Sep.id,  feeHeadId: hTuition.id,   description: "Grade 5 Tuition – Sep 2025", amount: 1200, amountPaid: 0,    status: "unpaid",  dueDate: "2025-09-30", fineAmount: 150 },
    { schoolId, studentId: students[3].id, feeStructureId: fs5Oct.id,  feeHeadId: hTuition.id,   description: "Grade 5 Tuition – Oct 2025", amount: 1200, amountPaid: 0,    status: "unpaid",  dueDate: "2025-10-31", fineAmount: 100 },
    { schoolId, studentId: students[3].id, feeStructureId: fs5Nov.id,  feeHeadId: hTuition.id,   description: "Grade 5 Tuition – Nov 2025", amount: 1200, amountPaid: 0,    status: "unpaid",  dueDate: "2025-11-30" },
    { schoolId, studentId: students[3].id, feeStructureId: fsSports.id, feeHeadId: hSports.id,   description: "Annual Sports Fee",          amount: 250,  amountPaid: 0,    status: "unpaid",  dueDate: "2025-09-30", fineAmount: 25 },
    { schoolId, studentId: students[4].id, feeStructureId: fs5Sep.id,  feeHeadId: hTuition.id,   description: "Grade 5 Tuition – Sep 2025", amount: 1200, amountPaid: 1200, status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(58) },
    { schoolId, studentId: students[4].id, feeStructureId: fs5Oct.id,  feeHeadId: hTuition.id,   description: "Grade 5 Tuition – Oct 2025", amount: 1200, amountPaid: 600,  status: "partial", dueDate: "2025-10-31" },
    { schoolId, studentId: students[4].id, feeStructureId: fs5Nov.id,  feeHeadId: hTuition.id,   description: "Grade 5 Tuition – Nov 2025", amount: 1200, amountPaid: 0,    status: "unpaid",  dueDate: "2025-11-30" },
    { schoolId, studentId: students[5].id, feeStructureId: fs6Sep.id,  feeHeadId: hTuition.id,   description: "Grade 6 Tuition – Sep 2025", amount: 1350, amountPaid: 1350, status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(58) },
    { schoolId, studentId: students[5].id, feeStructureId: fs6Oct.id,  feeHeadId: hTuition.id,   description: "Grade 6 Tuition – Oct 2025", amount: 1350, amountPaid: 1350, status: "paid",    dueDate: "2025-10-31", paidAt: daysAgo(28) },
    { schoolId, studentId: students[5].id, feeStructureId: fs6Nov.id,  feeHeadId: hTuition.id,   description: "Grade 6 Tuition – Nov 2025", amount: 1350, amountPaid: 800,  status: "partial", dueDate: "2025-11-30" },
    { schoolId, studentId: students[6].id, feeStructureId: fs6Sep.id,  feeHeadId: hTuition.id,   description: "Grade 6 Tuition – Sep 2025", amount: 1350, amountPaid: 0,    status: "unpaid",  dueDate: "2025-09-30", fineAmount: 200 },
    { schoolId, studentId: students[6].id, feeStructureId: fs6Oct.id,  feeHeadId: hTuition.id,   description: "Grade 6 Tuition – Oct 2025", amount: 1350, amountPaid: 0,    status: "unpaid",  dueDate: "2025-10-31", fineAmount: 150 },
    { schoolId, studentId: students[6].id, feeStructureId: fs6Nov.id,  feeHeadId: hTuition.id,   description: "Grade 6 Tuition – Nov 2025", amount: 1350, amountPaid: 0,    status: "unpaid",  dueDate: "2025-11-30" },
    { schoolId, studentId: students[6].id, feeStructureId: fsTrnSep.id, feeHeadId: hTransport.id, description: "Transport Fee – Sep 2025",  amount: 450,  amountPaid: 0,    status: "unpaid",  dueDate: "2025-09-30", fineAmount: 50 },
    { schoolId, studentId: students[7].id, feeStructureId: fs6Sep.id,  feeHeadId: hTuition.id,   description: "Grade 6 Tuition – Sep 2025", amount: 1350, amountPaid: 1350, status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(60) },
    { schoolId, studentId: students[7].id, feeStructureId: fs6Oct.id,  feeHeadId: hTuition.id,   description: "Grade 6 Tuition – Oct 2025", amount: 1350, amountPaid: 1350, status: "paid",    dueDate: "2025-10-31", paidAt: daysAgo(30) },
    { schoolId, studentId: students[7].id, feeStructureId: fs6Nov.id,  feeHeadId: hTuition.id,   description: "Grade 6 Tuition – Nov 2025", amount: 1350, amountPaid: 1350, status: "paid",    dueDate: "2025-11-30", paidAt: daysAgo(4) },
    { schoolId, studentId: students[7].id, feeStructureId: fsTrnSep.id, feeHeadId: hTransport.id, description: "Transport Fee – Sep 2025",  amount: 450,  amountPaid: 450,  status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(60) },
    { schoolId, studentId: students[8].id, feeStructureId: fs6Sep.id,  feeHeadId: hTuition.id,   description: "Grade 6 Tuition – Sep 2025", amount: 1350, amountPaid: 700,  status: "partial", dueDate: "2025-09-30" },
    { schoolId, studentId: students[8].id, feeStructureId: fs6Oct.id,  feeHeadId: hTuition.id,   description: "Grade 6 Tuition – Oct 2025", amount: 1350, amountPaid: 0,    status: "unpaid",  dueDate: "2025-10-31", fineAmount: 75 },
    { schoolId, studentId: students[8].id, feeStructureId: fs6Nov.id,  feeHeadId: hTuition.id,   description: "Grade 6 Tuition – Nov 2025", amount: 1350, amountPaid: 0,    status: "unpaid",  dueDate: "2025-11-30" },
    { schoolId, studentId: students[9].id, feeStructureId: fs6Sep.id,  feeHeadId: hTuition.id,   description: "Grade 6 Tuition – Sep 2025", amount: 1350, amountPaid: 1350, status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(59) },
    { schoolId, studentId: students[9].id, feeStructureId: fs6Oct.id,  feeHeadId: hTuition.id,   description: "Grade 6 Tuition – Oct 2025", amount: 1350, amountPaid: 1350, status: "paid",    dueDate: "2025-10-31", paidAt: daysAgo(29) },
    { schoolId, studentId: students[10].id, feeStructureId: fs7Sep.id, feeHeadId: hTuition.id,   description: "Grade 7 Tuition – Sep 2025", amount: 1500, amountPaid: 1500, status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(61) },
    { schoolId, studentId: students[10].id, feeStructureId: fs7Oct.id, feeHeadId: hTuition.id,   description: "Grade 7 Tuition – Oct 2025", amount: 1500, amountPaid: 1500, status: "paid",    dueDate: "2025-10-31", paidAt: daysAgo(31) },
    { schoolId, studentId: students[10].id, feeStructureId: fs7Nov.id, feeHeadId: hTuition.id,   description: "Grade 7 Tuition – Nov 2025", amount: 1500, amountPaid: 1500, status: "paid",    dueDate: "2025-11-30", paidAt: daysAgo(6) },
    { schoolId, studentId: students[10].id, feeStructureId: fsLab.id,  feeHeadId: hLab.id,       description: "Annual Lab Fee",             amount: 300,  amountPaid: 300,  status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(61) },
    { schoolId, studentId: students[10].id, feeStructureId: fsSports.id, feeHeadId: hSports.id,  description: "Annual Sports Fee",          amount: 250,  amountPaid: 250,  status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(61) },
    { schoolId, studentId: students[11].id, feeStructureId: fs7Sep.id, feeHeadId: hTuition.id,   description: "Grade 7 Tuition – Sep 2025", amount: 1500, amountPaid: 750,  status: "partial", dueDate: "2025-09-30" },
    { schoolId, studentId: students[11].id, feeStructureId: fs7Oct.id, feeHeadId: hTuition.id,   description: "Grade 7 Tuition – Oct 2025", amount: 1500, amountPaid: 0,    status: "unpaid",  dueDate: "2025-10-31", fineAmount: 75 },
    { schoolId, studentId: students[11].id, feeStructureId: fs7Nov.id, feeHeadId: hTuition.id,   description: "Grade 7 Tuition – Nov 2025", amount: 1500, amountPaid: 0,    status: "unpaid",  dueDate: "2025-11-30" },
    { schoolId, studentId: students[12].id, feeStructureId: fs7Sep.id, feeHeadId: hTuition.id,   description: "Grade 7 Tuition – Sep 2025", amount: 1500, amountPaid: 300,  status: "partial", dueDate: "2025-09-30" },
    { schoolId, studentId: students[12].id, feeStructureId: fs7Oct.id, feeHeadId: hTuition.id,   description: "Grade 7 Tuition – Oct 2025", amount: 1500, amountPaid: 0,    status: "unpaid",  dueDate: "2025-10-31", fineAmount: 75 },
    { schoolId, studentId: students[13].id, feeStructureId: fs7Sep.id, feeHeadId: hTuition.id,   description: "Grade 7 Tuition – Sep 2025", amount: 1500, amountPaid: 1500, status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(57) },
    { schoolId, studentId: students[13].id, feeStructureId: fs7Oct.id, feeHeadId: hTuition.id,   description: "Grade 7 Tuition – Oct 2025", amount: 1500, amountPaid: 1500, status: "paid",    dueDate: "2025-10-31", paidAt: daysAgo(27) },
    { schoolId, studentId: students[13].id, feeStructureId: fs7Nov.id, feeHeadId: hTuition.id,   description: "Grade 7 Tuition – Nov 2025", amount: 1500, amountPaid: 1500, status: "paid",    dueDate: "2025-11-30", paidAt: daysAgo(7) },
    { schoolId, studentId: students[14].id, feeStructureId: fs7Sep.id, feeHeadId: hTuition.id,   description: "Grade 7 Tuition – Sep 2025", amount: 1500, amountPaid: 1500, status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(56) },
    { schoolId, studentId: students[14].id, feeStructureId: fs7Nov.id, feeHeadId: hTuition.id,   description: "Grade 7 Tuition – Nov 2025", amount: 1500, amountPaid: 0,    status: "unpaid",  dueDate: "2025-11-30" },
    { schoolId, studentId: students[15].id, feeStructureId: fs8Sep.id, feeHeadId: hTuition.id,   description: "Grade 8 Tuition – Sep 2025", amount: 1650, amountPaid: 1650, status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(63) },
    { schoolId, studentId: students[15].id, feeStructureId: fs8Oct.id, feeHeadId: hTuition.id,   description: "Grade 8 Tuition – Oct 2025", amount: 1650, amountPaid: 1650, status: "paid",    dueDate: "2025-10-31", paidAt: daysAgo(33) },
    { schoolId, studentId: students[15].id, feeStructureId: fs8Nov.id, feeHeadId: hTuition.id,   description: "Grade 8 Tuition – Nov 2025", amount: 1650, amountPaid: 1650, status: "paid",    dueDate: "2025-11-30", paidAt: daysAgo(9) },
    { schoolId, studentId: students[15].id, feeStructureId: fsDev.id,  feeHeadId: hDev.id,       description: "Development Fund",           amount: 500,  amountPaid: 500,  status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(63) },
    { schoolId, studentId: students[16].id, feeStructureId: fs8Sep.id, feeHeadId: hTuition.id,   description: "Grade 8 Tuition – Sep 2025", amount: 1650, amountPaid: 0,    status: "unpaid",  dueDate: "2025-09-30", fineAmount: 200 },
    { schoolId, studentId: students[16].id, feeStructureId: fs8Oct.id, feeHeadId: hTuition.id,   description: "Grade 8 Tuition – Oct 2025", amount: 1650, amountPaid: 0,    status: "unpaid",  dueDate: "2025-10-31", fineAmount: 150 },
    { schoolId, studentId: students[16].id, feeStructureId: fs8Nov.id, feeHeadId: hTuition.id,   description: "Grade 8 Tuition – Nov 2025", amount: 1650, amountPaid: 0,    status: "unpaid",  dueDate: "2025-11-30" },
    { schoolId, studentId: students[16].id, feeStructureId: fsExam.id, feeHeadId: hExam.id,      description: "Exam Fee – Term 1",          amount: 200,  amountPaid: 0,    status: "unpaid",  dueDate: "2025-10-01", fineAmount: 20 },
    { schoolId, studentId: students[17].id, feeStructureId: fs8Sep.id, feeHeadId: hTuition.id,   description: "Grade 8 Tuition – Sep 2025", amount: 1650, amountPaid: 1650, status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(60) },
    { schoolId, studentId: students[17].id, feeStructureId: fs8Oct.id, feeHeadId: hTuition.id,   description: "Grade 8 Tuition – Oct 2025", amount: 1650, amountPaid: 1650, status: "paid",    dueDate: "2025-10-31", paidAt: daysAgo(30) },
    { schoolId, studentId: students[18].id, feeStructureId: fs8Sep.id, feeHeadId: hTuition.id,   description: "Grade 8 Tuition – Sep 2025", amount: 1650, amountPaid: 800,  status: "partial", dueDate: "2025-09-30", fineAmount: 82 },
    { schoolId, studentId: students[18].id, feeStructureId: fs8Oct.id, feeHeadId: hTuition.id,   description: "Grade 8 Tuition – Oct 2025", amount: 1650, amountPaid: 0,    status: "unpaid",  dueDate: "2025-10-31", fineAmount: 82 },
    { schoolId, studentId: students[19].id, feeStructureId: fs8Sep.id, feeHeadId: hTuition.id,   description: "Grade 8 Tuition – Sep 2025", amount: 1650, amountPaid: 1650, status: "paid",    dueDate: "2025-09-30", paidAt: daysAgo(64) },
    { schoolId, studentId: students[19].id, feeStructureId: fs8Oct.id, feeHeadId: hTuition.id,   description: "Grade 8 Tuition – Oct 2025", amount: 1650, amountPaid: 1650, status: "paid",    dueDate: "2025-10-31", paidAt: daysAgo(34) },
    { schoolId, studentId: students[19].id, feeStructureId: fs8Nov.id, feeHeadId: hTuition.id,   description: "Grade 8 Tuition – Nov 2025", amount: 1650, amountPaid: 1650, status: "paid",    dueDate: "2025-11-30", paidAt: daysAgo(10) },
    { schoolId, studentId: students[19].id, feeStructureId: fsExam.id, feeHeadId: hExam.id,      description: "Exam Fee – Term 1",          amount: 200,  amountPaid: 200,  status: "paid",    dueDate: "2025-10-01", paidAt: daysAgo(40) },
  ]).returning();

  // ─── Fee Payments ───────────────────────────────────────────────────────────
  console.log("Seeding fee payments...");
  await db.insert(feePaymentsTable).values([
    { schoolId, invoiceId: invoices[0].id,  studentId: students[0].id,  amount: 1200, method: "bank_transfer", reference: "TXN-20250910-001", receivedBy: "Ahmed Khan",     createdAt: daysAgo(62) },
    { schoolId, invoiceId: invoices[1].id,  studentId: students[0].id,  amount: 1200, method: "jazzcash",      reference: "JZ-20251101-002",  receivedBy: "System",         createdAt: daysAgo(32) },
    { schoolId, invoiceId: invoices[2].id,  studentId: students[0].id,  amount: 1200, method: "easypaisa",     reference: "EP-20251122-003",  receivedBy: "System",         createdAt: daysAgo(8) },
    { schoolId, invoiceId: invoices[3].id,  studentId: students[0].id,  amount: 450,  method: "bank_transfer", reference: "TXN-20250910-004", receivedBy: "Ahmed Khan",     createdAt: daysAgo(62) },
    { schoolId, invoiceId: invoices[4].id,  studentId: students[0].id,  amount: 150,  method: "cash",          reference: "RCP-SEP-001",      receivedBy: "Ahmed Khan",     createdAt: daysAgo(60) },
    { schoolId, invoiceId: invoices[5].id,  studentId: students[1].id,  amount: 600,  method: "cash",          reference: "RCP-SEP-002",      receivedBy: "Ahmed Khan",     createdAt: daysAgo(50) },
    { schoolId, invoiceId: invoices[9].id,  studentId: students[2].id,  amount: 1200, method: "cheque",        reference: "CHQ-44512",        receivedBy: "Sarah Mitchell", createdAt: daysAgo(55) },
    { schoolId, invoiceId: invoices[10].id, studentId: students[2].id,  amount: 1200, method: "bank_transfer", reference: "TXN-20251025-005", receivedBy: "Ahmed Khan",     createdAt: daysAgo(25) },
    { schoolId, invoiceId: invoices[11].id, studentId: students[2].id,  amount: 1200, method: "online",        reference: "ONLN-20251125-006",receivedBy: "System",         createdAt: daysAgo(5) },
    { schoolId, invoiceId: invoices[12].id, studentId: students[2].id,  amount: 200,  method: "cash",          reference: "RCP-OCT-003",      receivedBy: "Ahmed Khan",     createdAt: daysAgo(40) },
    { schoolId, invoiceId: invoices[17].id, studentId: students[4].id,  amount: 1200, method: "online",        reference: "ONLN-20250915-007",receivedBy: "System",         createdAt: daysAgo(58) },
    { schoolId, invoiceId: invoices[18].id, studentId: students[4].id,  amount: 600,  method: "cash",          reference: "RCP-OCT-004",      receivedBy: "Ahmed Khan",     createdAt: daysAgo(30) },
    { schoolId, invoiceId: invoices[20].id, studentId: students[5].id,  amount: 1350, method: "jazzcash",      reference: "JZ-20250912-008",  receivedBy: "System",         createdAt: daysAgo(58) },
    { schoolId, invoiceId: invoices[21].id, studentId: students[5].id,  amount: 1350, method: "jazzcash",      reference: "JZ-20251014-009",  receivedBy: "System",         createdAt: daysAgo(28) },
    { schoolId, invoiceId: invoices[22].id, studentId: students[5].id,  amount: 800,  method: "cash",          reference: "RCP-NOV-005",      receivedBy: "Ahmed Khan",     createdAt: daysAgo(7) },
    { schoolId, invoiceId: invoices[27].id, studentId: students[7].id,  amount: 1350, method: "cheque",        reference: "CHQ-44513",        receivedBy: "Ahmed Khan",     createdAt: daysAgo(60) },
    { schoolId, invoiceId: invoices[28].id, studentId: students[7].id,  amount: 1350, method: "bank_transfer", reference: "TXN-20251016-010", receivedBy: "Ahmed Khan",     createdAt: daysAgo(30) },
    { schoolId, invoiceId: invoices[29].id, studentId: students[7].id,  amount: 1350, method: "easypaisa",     reference: "EP-20251126-011",  receivedBy: "System",         createdAt: daysAgo(4) },
    { schoolId, invoiceId: invoices[30].id, studentId: students[7].id,  amount: 450,  method: "cheque",        reference: "CHQ-44514",        receivedBy: "Ahmed Khan",     createdAt: daysAgo(60) },
    { schoolId, invoiceId: invoices[31].id, studentId: students[8].id,  amount: 700,  method: "cash",          reference: "RCP-SEP-006",      receivedBy: "Ahmed Khan",     createdAt: daysAgo(45) },
    { schoolId, invoiceId: invoices[34].id, studentId: students[9].id,  amount: 1350, method: "online",        reference: "ONLN-20250918-012",receivedBy: "System",         createdAt: daysAgo(58) },
    { schoolId, invoiceId: invoices[35].id, studentId: students[9].id,  amount: 1350, method: "online",        reference: "ONLN-20251020-013",receivedBy: "System",         createdAt: daysAgo(29) },
    { schoolId, invoiceId: invoices[36].id, studentId: students[10].id, amount: 1500, method: "bank_transfer", reference: "TXN-20250908-014", receivedBy: "Ahmed Khan",     createdAt: daysAgo(61) },
    { schoolId, invoiceId: invoices[37].id, studentId: students[10].id, amount: 1500, method: "bank_transfer", reference: "TXN-20251010-015", receivedBy: "Ahmed Khan",     createdAt: daysAgo(31) },
    { schoolId, invoiceId: invoices[38].id, studentId: students[10].id, amount: 1500, method: "bank_transfer", reference: "TXN-20251124-016", receivedBy: "Ahmed Khan",     createdAt: daysAgo(6) },
    { schoolId, invoiceId: invoices[39].id, studentId: students[10].id, amount: 300,  method: "cash",          reference: "RCP-SEP-007",      receivedBy: "Ahmed Khan",     createdAt: daysAgo(61) },
    { schoolId, invoiceId: invoices[40].id, studentId: students[10].id, amount: 250,  method: "cash",          reference: "RCP-SEP-008",      receivedBy: "Ahmed Khan",     createdAt: daysAgo(61) },
    { schoolId, invoiceId: invoices[41].id, studentId: students[11].id, amount: 750,  method: "cash",          reference: "RCP-SEP-009",      receivedBy: "Ahmed Khan",     createdAt: daysAgo(55) },
    { schoolId, invoiceId: invoices[44].id, studentId: students[12].id, amount: 300,  method: "cash",          reference: "RCP-SEP-010",      receivedBy: "Ahmed Khan",     createdAt: daysAgo(58) },
    { schoolId, invoiceId: invoices[46].id, studentId: students[13].id, amount: 1500, method: "easypaisa",     reference: "EP-20250912-017",  receivedBy: "System",         createdAt: daysAgo(57) },
    { schoolId, invoiceId: invoices[47].id, studentId: students[13].id, amount: 1500, method: "bank_transfer", reference: "TXN-20251015-018", receivedBy: "Ahmed Khan",     createdAt: daysAgo(27) },
    { schoolId, invoiceId: invoices[48].id, studentId: students[13].id, amount: 1500, method: "online",        reference: "ONLN-20251126-019",receivedBy: "System",         createdAt: daysAgo(7) },
    { schoolId, invoiceId: invoices[49].id, studentId: students[14].id, amount: 1500, method: "bank_transfer", reference: "TXN-20250910-020", receivedBy: "Ahmed Khan",     createdAt: daysAgo(56) },
    { schoolId, invoiceId: invoices[51].id, studentId: students[15].id, amount: 1650, method: "bank_transfer", reference: "TXN-20250909-021", receivedBy: "Ahmed Khan",     createdAt: daysAgo(63) },
    { schoolId, invoiceId: invoices[52].id, studentId: students[15].id, amount: 1650, method: "bank_transfer", reference: "TXN-20251011-022", receivedBy: "Ahmed Khan",     createdAt: daysAgo(33) },
    { schoolId, invoiceId: invoices[53].id, studentId: students[15].id, amount: 1650, method: "bank_transfer", reference: "TXN-20251124-023", receivedBy: "Ahmed Khan",     createdAt: daysAgo(9) },
    { schoolId, invoiceId: invoices[54].id, studentId: students[15].id, amount: 500,  method: "bank_transfer", reference: "TXN-20250909-024", receivedBy: "Ahmed Khan",     createdAt: daysAgo(63) },
    { schoolId, invoiceId: invoices[59].id, studentId: students[17].id, amount: 1650, method: "online",        reference: "ONLN-20250913-025",receivedBy: "System",         createdAt: daysAgo(60) },
    { schoolId, invoiceId: invoices[60].id, studentId: students[17].id, amount: 1650, method: "bank_transfer", reference: "TXN-20251015-026", receivedBy: "Ahmed Khan",     createdAt: daysAgo(30) },
    { schoolId, invoiceId: invoices[61].id, studentId: students[18].id, amount: 800,  method: "cash",          reference: "RCP-SEP-011",      receivedBy: "Ahmed Khan",     createdAt: daysAgo(50) },
    { schoolId, invoiceId: invoices[63].id, studentId: students[19].id, amount: 1650, method: "cheque",        reference: "CHQ-44516",        receivedBy: "Ahmed Khan",     createdAt: daysAgo(64) },
    { schoolId, invoiceId: invoices[64].id, studentId: students[19].id, amount: 1650, method: "cheque",        reference: "CHQ-44517",        receivedBy: "Ahmed Khan",     createdAt: daysAgo(34) },
    { schoolId, invoiceId: invoices[65].id, studentId: students[19].id, amount: 1650, method: "bank_transfer", reference: "TXN-20251125-027", receivedBy: "Ahmed Khan",     createdAt: daysAgo(10) },
    { schoolId, invoiceId: invoices[66].id, studentId: students[19].id, amount: 200,  method: "cash",          reference: "RCP-OCT-012",      receivedBy: "Ahmed Khan",     createdAt: daysAgo(40) },
    { schoolId, invoiceId: invoices[29].id, studentId: students[7].id,  amount: 1350, method: "cash",          reference: "RCP-TODAY-001",    receivedBy: "Ahmed Khan",     createdAt: new Date() },
  ]);

  // ─── Fee Concessions ────────────────────────────────────────────────────────
  console.log("Seeding fee concessions...");
  await db.insert(feeConcessionsTable).values([
    { schoolId, studentId: students[1].id,  invoiceId: invoices[5].id,  type: "fixed",   amount: 200, reason: "Sibling discount (elder sibling enrolled)" },
    { schoolId, studentId: students[1].id,  invoiceId: invoices[6].id,  type: "fixed",   amount: 200, reason: "Sibling discount (elder sibling enrolled)" },
    { schoolId, studentId: students[12].id, invoiceId: invoices[44].id, type: "percent", amount: 20,  reason: "Need-based scholarship (approved by principal)" },
    { schoolId, studentId: students[11].id, invoiceId: invoices[41].id, type: "fixed",   amount: 150, reason: "Merit scholarship – Academic excellence" },
    { schoolId, studentId: students[3].id,  invoiceId: invoices[13].id, type: "fixed",   amount: 100, reason: "Orphan welfare concession" },
    { schoolId, studentId: students[8].id,  invoiceId: invoices[31].id, type: "percent", amount: 10,  reason: "Early payment discount" },
    { schoolId, studentId: students[14].id, invoiceId: invoices[49].id, type: "fixed",   amount: 200, reason: "Sports scholarship – District-level hockey player" },
  ]);

  // ─── Fee Receipts ───────────────────────────────────────────────────────────
  console.log("Seeding fee receipts...");
  const receipts = await db
    .insert(feeReceiptsTable)
    .values([
      { schoolId, studentId: students[0].id,  receiptNo: "RCT-2025-0001", invoiceIds: [invoices[0].id, invoices[3].id, invoices[4].id], totalAmount: 1800, method: "bank_transfer", receivedBy: "Ahmed Khan",     notes: "Sep tuition + transport + library", printCount: 2 },
      { schoolId, studentId: students[0].id,  receiptNo: "RCT-2025-0002", invoiceIds: [invoices[1].id], totalAmount: 1200, method: "jazzcash",      receivedBy: "System",         notes: "Oct tuition via JazzCash",          printCount: 1 },
      { schoolId, studentId: students[0].id,  receiptNo: "RCT-2025-0003", invoiceIds: [invoices[2].id], totalAmount: 1200, method: "easypaisa",     receivedBy: "System",         notes: "Nov tuition via EasyPaisa",         printCount: 1 },
      { schoolId, studentId: students[2].id,  receiptNo: "RCT-2025-0004", invoiceIds: [invoices[9].id, invoices[12].id], totalAmount: 1400, method: "cheque", receivedBy: "Sarah Mitchell", notes: "Cheque no. 44512 + exam fee",    printCount: 1 },
      { schoolId, studentId: students[2].id,  receiptNo: "RCT-2025-0005", invoiceIds: [invoices[10].id], totalAmount: 1200, method: "bank_transfer", receivedBy: "Ahmed Khan",     notes: "Oct tuition",                      printCount: 0 },
      { schoolId, studentId: students[2].id,  receiptNo: "RCT-2025-0006", invoiceIds: [invoices[11].id], totalAmount: 1200, method: "online",        receivedBy: "System",         notes: "Nov tuition online",                printCount: 1 },
      { schoolId, studentId: students[4].id,  receiptNo: "RCT-2025-0007", invoiceIds: [invoices[17].id], totalAmount: 1200, method: "online",        receivedBy: "System",         notes: "Sep tuition via portal",            printCount: 1 },
      { schoolId, studentId: students[5].id,  receiptNo: "RCT-2025-0008", invoiceIds: [invoices[20].id], totalAmount: 1350, method: "jazzcash",      receivedBy: "System",         notes: "Sep tuition – JazzCash",            printCount: 1 },
      { schoolId, studentId: students[5].id,  receiptNo: "RCT-2025-0009", invoiceIds: [invoices[21].id], totalAmount: 1350, method: "jazzcash",      receivedBy: "System",         notes: "Oct tuition – JazzCash",            printCount: 1 },
      { schoolId, studentId: students[7].id,  receiptNo: "RCT-2025-0010", invoiceIds: [invoices[27].id, invoices[30].id], totalAmount: 1800, method: "cheque", receivedBy: "Ahmed Khan", notes: "Sep tuition + transport CHQ-44513", printCount: 2 },
      { schoolId, studentId: students[9].id,  receiptNo: "RCT-2025-0011", invoiceIds: [invoices[34].id], totalAmount: 1350, method: "online",        receivedBy: "System",         notes: "Sep online payment",                printCount: 1 },
      { schoolId, studentId: students[9].id,  receiptNo: "RCT-2025-0012", invoiceIds: [invoices[35].id], totalAmount: 1350, method: "online",        receivedBy: "System",         notes: "Oct online payment",                printCount: 0 },
      { schoolId, studentId: students[10].id, receiptNo: "RCT-2025-0013", invoiceIds: [invoices[36].id, invoices[39].id, invoices[40].id], totalAmount: 2050, method: "bank_transfer", receivedBy: "Ahmed Khan", notes: "Sep tuition + lab + sports",  printCount: 1 },
      { schoolId, studentId: students[13].id, receiptNo: "RCT-2025-0014", invoiceIds: [invoices[46].id], totalAmount: 1500, method: "easypaisa",     receivedBy: "System",         notes: "Sep tuition – EasyPaisa",           printCount: 1 },
      { schoolId, studentId: students[15].id, receiptNo: "RCT-2025-0015", invoiceIds: [invoices[51].id, invoices[54].id], totalAmount: 2150, method: "bank_transfer", receivedBy: "Ahmed Khan", notes: "Sep tuition + development fund",  printCount: 1 },
      { schoolId, studentId: students[15].id, receiptNo: "RCT-2025-0016", invoiceIds: [invoices[52].id], totalAmount: 1650, method: "bank_transfer", receivedBy: "Ahmed Khan",     notes: "Oct tuition",                      printCount: 0 },
      { schoolId, studentId: students[17].id, receiptNo: "RCT-2025-0017", invoiceIds: [invoices[59].id], totalAmount: 1650, method: "online",        receivedBy: "System",         notes: "Sep online transfer",               printCount: 1 },
      { schoolId, studentId: students[19].id, receiptNo: "RCT-2025-0018", invoiceIds: [invoices[63].id, invoices[66].id], totalAmount: 1850, method: "cheque", receivedBy: "Ahmed Khan", notes: "Sep tuition + exam fee CHQ-44516",  printCount: 2 },
    ])
    .returning();

  // ─── Fee Refunds ─────────────────────────────────────────────────────────────
  console.log("Seeding fee refunds...");
  await db.insert(feeRefundsTable).values([
    { schoolId, studentId: students[5].id,  invoiceId: invoices[20].id, receiptId: receipts[7].id,  refundNo: "REF-2025-0001", amount: 200, reason: "Student withdrawn from transport",          status: "approved",  approvedBy: "Ahmed Khan",       approvedAt: daysAgo(50) },
    { schoolId, studentId: students[0].id,  invoiceId: invoices[3].id,  receiptId: receipts[0].id,  refundNo: "REF-2025-0002", amount: 150, reason: "Excess collection – credit forward to Oct", status: "approved",  approvedBy: "Ahmed Khan",       approvedAt: daysAgo(40) },
    { schoolId, studentId: students[2].id,  invoiceId: invoices[12].id, receiptId: receipts[3].id,  refundNo: "REF-2025-0003", amount: 100, reason: "Exam fee waived for scholarship student",   status: "pending",   notes: "Awaiting principal approval" },
    { schoolId, studentId: students[10].id, invoiceId: invoices[40].id, receiptId: receipts[12].id, refundNo: "REF-2025-0004", amount: 100, reason: "Student did not participate in sports",     status: "rejected",  approvedBy: "Ahmed Khan",       approvedAt: daysAgo(15) },
    { schoolId, studentId: students[17].id, invoiceId: invoices[59].id, receiptId: receipts[16].id, refundNo: "REF-2025-0005", amount: 300, reason: "Rania promoted early – partial refund",     status: "approved",  approvedBy: "Fatima Siddiqui",  approvedAt: daysAgo(5) },
  ]);

  // ─── Fee Advance Payments ────────────────────────────────────────────────────
  console.log("Seeding fee advance payments...");
  await db.insert(feeAdvancePaymentsTable).values([
    { schoolId, studentId: students[0].id,  referenceNo: "ADV-2025-0001", amount: 3600, adjustedAmount: 3600, method: "bank_transfer", description: "Annual advance – 3 months tuition", receivedBy: "Ahmed Khan", status: "fully_adjusted" },
    { schoolId, studentId: students[10].id, referenceNo: "ADV-2025-0002", amount: 2000, adjustedAmount: 1750, method: "cash",          description: "Advance deposit for remaining Term 1", receivedBy: "Ahmed Khan", status: "partial" },
    { schoolId, studentId: students[15].id, referenceNo: "ADV-2025-0003", amount: 1650, adjustedAmount: 0,    method: "bank_transfer", description: "Advance for Dec 2025 tuition",        receivedBy: "Ahmed Khan", status: "available" },
    { schoolId, studentId: students[19].id, referenceNo: "ADV-2025-0004", amount: 3300, adjustedAmount: 3300, method: "cheque",        description: "Full term advance – Oct, Nov, Dec",   receivedBy: "Ahmed Khan", status: "fully_adjusted" },
    { schoolId, studentId: students[7].id,  referenceNo: "ADV-2025-0005", amount: 500,  adjustedAmount: 0,    method: "cash",          description: "Partial advance for transport & exam", receivedBy: "Ahmed Khan", status: "available" },
  ]);

  // ─── Fee Audit Logs ──────────────────────────────────────────────────────────
  console.log("Seeding fee audit logs...");
  await db.insert(feeAuditLogsTable).values([
    { schoolId, action: "STRUCTURE_CREATED",  entityType: "structure",       entityId: feeStructures[0].id,  performedBy: "Ahmed Khan",   description: "Fee structure 'Grade 5 Tuition – Sep 2025' created (Rs 1,200)",   createdAt: daysAgo(70) },
    { schoolId, action: "PAYMENT_RECEIVED",   entityType: "payment",         entityId: invoices[0].id,       performedBy: "Ahmed Khan",   description: "Rs 1,200 received from Emma Johnson via bank transfer",           createdAt: daysAgo(62) },
    { schoolId, action: "RECEIPT_ISSUED",     entityType: "receipt",         entityId: receipts[0].id,       performedBy: "Ahmed Khan",   description: "Receipt RCT-2025-0001 issued to Emma Johnson for Rs 1,800",       createdAt: daysAgo(62) },
    { schoolId, action: "FINE_APPLIED",       entityType: "invoice",         entityId: invoices[6].id,       performedBy: "System",       description: "Late fine Rs 100 auto-applied: Liam Brown – Oct tuition overdue", createdAt: daysAgo(45) },
    { schoolId, action: "CONCESSION_APPLIED", entityType: "concession",      entityId: students[1].id,       performedBy: "Ahmed Khan",   description: "Sibling discount Rs 200 applied to Liam Brown",                  createdAt: daysAgo(60) },
    { schoolId, action: "ADVANCE_RECORDED",   entityType: "advance_payment", entityId: students[0].id,       performedBy: "Ahmed Khan",   description: "Advance ADV-2025-0001 of Rs 3,600 recorded for Emma Johnson",    createdAt: daysAgo(65) },
    { schoolId, action: "REFUND_APPROVED",    entityType: "refund",          entityId: receipts[7].id,       performedBy: "Ahmed Khan",   description: "Refund REF-2025-0001 approved – Rs 200 for Olivia Davis",        createdAt: daysAgo(50) },
    { schoolId, action: "REMINDER_SENT",      entityType: "invoice",         entityId: students[3].id,       performedBy: "System",       description: "Fee reminder sent to Omar Farooq (3 invoices overdue, Rs 3,600)", createdAt: daysAgo(25) },
  ]);

  // ─── Announcements ───────────────────────────────────────────────────────────
  console.log("Seeding announcements...");
  await db.insert(announcementsTable).values([
    { schoolId, title: "Welcome to Term 1!", body: "We are excited to kick off Term 1 of 2025-2026. Check the updated timetable.", audience: "all", authorName: "Greenwood Admin" },
    { schoolId, title: "Parent-Teacher Meeting", body: "PTM is scheduled for next Friday at 4 PM in the main hall. All parents are requested to attend.", audience: "parents", authorName: "Greenwood Admin" },
    { schoolId, title: "Fee Payment Deadline – November", body: "Kindly ensure all November fees are cleared before 30 Nov. Late fine Rs 50 applies after 7 days.", audience: "parents", authorName: "Ahmed Khan" },
    { schoolId, title: "Mid-Term Exams Schedule", body: "Mid-term exams commence 15 October. Timetable posted on the notice board.", audience: "all", authorName: "Sarah Mitchell" },
    { schoolId, title: "Defaulter Notice – Action Required", body: "Several students have outstanding fees exceeding 60 days. Accounts office will take action if dues are not cleared by Dec 10.", audience: "parents", authorName: "Ahmed Khan" },
    { schoolId, title: "Annual Sports Day", body: "Annual Sports Day will be held on 20 December. Students are encouraged to register for events.", audience: "all", authorName: "Fatima Siddiqui" },
  ]);

  // ─── Subscription Invoice ────────────────────────────────────────────────────
  console.log("Seeding subscription invoice...");
  const periodStart = new Date();
  await db.insert(subscriptionInvoicesTable).values({
    schoolId, periodStart: isoDate(periodStart), periodEnd: isoDate(periodEnd),
    amount: 149, status: "paid", method: "manual", paidAt: new Date(),
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // NEW MODULE SEEDS
  // ═══════════════════════════════════════════════════════════════════════════

  // ─── Accounting: Chart of Accounts ──────────────────────────────────────────
  console.log("Seeding chart of accounts...");
  const coa = await db.insert(coaTable).values([
    // Assets
    { schoolId, code: "1000", name: "Cash in Hand",         type: "ASSET",     subType: "current",    normalBalance: "debit",  openingBalance: 50000,  isSystem: true },
    { schoolId, code: "1100", name: "Bank – HBL",           type: "ASSET",     subType: "current",    normalBalance: "debit",  openingBalance: 380000, isSystem: true },
    { schoolId, code: "1200", name: "Accounts Receivable",  type: "ASSET",     subType: "current",    normalBalance: "debit",  openingBalance: 120000 },
    { schoolId, code: "1500", name: "Furniture & Fixtures", type: "ASSET",     subType: "fixed",      normalBalance: "debit",  openingBalance: 250000 },
    { schoolId, code: "1600", name: "Computer Equipment",   type: "ASSET",     subType: "fixed",      normalBalance: "debit",  openingBalance: 180000 },
    // Liabilities
    { schoolId, code: "2000", name: "Accounts Payable",     type: "LIABILITY", subType: "current",    normalBalance: "credit", openingBalance: 45000 },
    { schoolId, code: "2100", name: "Salaries Payable",     type: "LIABILITY", subType: "current",    normalBalance: "credit", openingBalance: 280000, isSystem: true },
    { schoolId, code: "2200", name: "Advance Fees",         type: "LIABILITY", subType: "current",    normalBalance: "credit", openingBalance: 35000 },
    // Equity
    { schoolId, code: "3000", name: "Retained Earnings",   type: "EQUITY",    subType: "retained",   normalBalance: "credit", openingBalance: 500000 },
    // Income
    { schoolId, code: "4000", name: "Tuition Income",       type: "INCOME",    subType: "operating",  normalBalance: "credit", openingBalance: 0, isSystem: true },
    { schoolId, code: "4100", name: "Transport Income",     type: "INCOME",    subType: "operating",  normalBalance: "credit", openingBalance: 0 },
    { schoolId, code: "4200", name: "Exam Fee Income",      type: "INCOME",    subType: "operating",  normalBalance: "credit", openingBalance: 0 },
    { schoolId, code: "4900", name: "Other Income",         type: "INCOME",    subType: "other",      normalBalance: "credit", openingBalance: 0 },
    // Expenses
    { schoolId, code: "5000", name: "Salaries Expense",     type: "EXPENSE",   subType: "operating",  normalBalance: "debit",  openingBalance: 0, isSystem: true },
    { schoolId, code: "5100", name: "Utilities Expense",    type: "EXPENSE",   subType: "operating",  normalBalance: "debit",  openingBalance: 0 },
    { schoolId, code: "5200", name: "Stationery & Supplies",type: "EXPENSE",   subType: "operating",  normalBalance: "debit",  openingBalance: 0 },
    { schoolId, code: "5300", name: "Maintenance Expense",  type: "EXPENSE",   subType: "operating",  normalBalance: "debit",  openingBalance: 0 },
    { schoolId, code: "5400", name: "Transport Expense",    type: "EXPENSE",   subType: "operating",  normalBalance: "debit",  openingBalance: 0 },
  ]).returning();

  const [cCash, cBank, cAR, , , cAP, cSalPayable, , , cTuitionInc, , , , cSalExp, cUtils, cStationery, cMaint] = coa;

  // ─── Bank Accounts ──────────────────────────────────────────────────────────
  console.log("Seeding bank accounts...");
  const [bankHBL] = await db.insert(bankAccountsTable).values([
    { schoolId, accountName: "Greenwood HBL Main", bankName: "HBL", accountNumber: "1234567890123456", branchCode: "0012", coaAccountId: cBank.id, openingBalance: 380000 },
    { schoolId, accountName: "Greenwood MCB Petty Cash", bankName: "MCB", accountNumber: "9876543210", branchCode: "0021", openingBalance: 50000 },
  ]).returning();

  // ─── Vouchers & Voucher Lines ────────────────────────────────────────────────
  console.log("Seeding vouchers...");
  const vouchers = await db.insert(vouchersTable).values([
    { schoolId, voucherNo: "JV-2025-001", voucherDate: "2025-09-05", type: "JV",  status: "posted", totalDebit: 280000, totalCredit: 280000, narration: "September salaries posted", isAutoGenerated: true, sourceModule: "payroll", postedAt: daysAgo(95) },
    { schoolId, voucherNo: "RV-2025-001", voucherDate: "2025-09-10", type: "RV",  status: "posted", totalDebit: 45000,  totalCredit: 45000,  narration: "Fee collections – week of Sep 10",              postedAt: daysAgo(90) },
    { schoolId, voucherNo: "PV-2025-001", voucherDate: "2025-09-15", type: "PV",  status: "posted", totalDebit: 12000,  totalCredit: 12000,  narration: "Stationery purchase – new term",                postedAt: daysAgo(85) },
    { schoolId, voucherNo: "BPV-2025-001",voucherDate: "2025-10-05", type: "BPV", status: "posted", totalDebit: 280000, totalCredit: 280000, narration: "October salaries – bank payment",                postedAt: daysAgo(65) },
    { schoolId, voucherNo: "JV-2025-002", voucherDate: "2025-10-20", type: "JV",  status: "posted", totalDebit: 8500,   totalCredit: 8500,   narration: "Utility bills – electricity & internet",         postedAt: daysAgo(50) },
    { schoolId, voucherNo: "RV-2025-002", voucherDate: "2025-11-12", type: "RV",  status: "posted", totalDebit: 38000,  totalCredit: 38000,  narration: "Fee collections – week of Nov 12",              postedAt: daysAgo(18) },
    { schoolId, voucherNo: "PV-2025-002", voucherDate: "2025-11-20", type: "PV",  status: "draft",  totalDebit: 15000,  totalCredit: 15000,  narration: "Maintenance – plumbing repair",                  postedAt: null },
  ]).returning();

  await db.insert(voucherLinesTable).values([
    // JV-2025-001: Salaries
    { voucherId: vouchers[0].id, schoolId, accountId: cSalExp.id,     debit: 280000, credit: 0,      narration: "Salary expense – Sep 2025", sortOrder: 1 },
    { voucherId: vouchers[0].id, schoolId, accountId: cSalPayable.id, debit: 0,      credit: 280000, narration: "Salaries payable – Sep 2025", sortOrder: 2 },
    // RV-2025-001: Fee income
    { voucherId: vouchers[1].id, schoolId, accountId: cCash.id,        debit: 45000,  credit: 0,      narration: "Cash received from fee collection", sortOrder: 1 },
    { voucherId: vouchers[1].id, schoolId, accountId: cTuitionInc.id,  debit: 0,      credit: 45000,  narration: "Tuition income – Sep fees", sortOrder: 2 },
    // PV-2025-001: Stationery
    { voucherId: vouchers[2].id, schoolId, accountId: cStationery.id,  debit: 12000,  credit: 0,      narration: "Stationery items purchased", sortOrder: 1 },
    { voucherId: vouchers[2].id, schoolId, accountId: cCash.id,        debit: 0,      credit: 12000,  narration: "Cash payment for stationery", sortOrder: 2 },
    // BPV-2025-001: Oct salaries via bank
    { voucherId: vouchers[3].id, schoolId, accountId: cSalPayable.id,  debit: 280000, credit: 0,      narration: "Salary payable cleared", sortOrder: 1 },
    { voucherId: vouchers[3].id, schoolId, accountId: cBank.id,        debit: 0,      credit: 280000, narration: "Bank transfer – Oct salaries", sortOrder: 2 },
    // JV-2025-002: Utilities
    { voucherId: vouchers[4].id, schoolId, accountId: cUtils.id,       debit: 8500,   credit: 0,      narration: "Electricity + internet bills", sortOrder: 1 },
    { voucherId: vouchers[4].id, schoolId, accountId: cBank.id,        debit: 0,      credit: 8500,   narration: "Bank payment for utilities", sortOrder: 2 },
    // RV-2025-002: Nov fee income
    { voucherId: vouchers[5].id, schoolId, accountId: cCash.id,        debit: 38000,  credit: 0,      narration: "Cash – Nov fee collections", sortOrder: 1 },
    { voucherId: vouchers[5].id, schoolId, accountId: cTuitionInc.id,  debit: 0,      credit: 38000,  narration: "Tuition income – Nov fees", sortOrder: 2 },
    // PV-2025-002: Maintenance (draft)
    { voucherId: vouchers[6].id, schoolId, accountId: cMaint.id,       debit: 15000,  credit: 0,      narration: "Plumbing repair – block B", sortOrder: 1 },
    { voucherId: vouchers[6].id, schoolId, accountId: cAP.id,          debit: 0,      credit: 15000,  narration: "Amount payable to contractor", sortOrder: 2 },
  ]);

  // ─── Budgets ─────────────────────────────────────────────────────────────────
  console.log("Seeding budgets...");
  await db.insert(budgetsTable).values([
    { schoolId, budgetYear: "2025-2026", accountId: cSalExp.id,    budgetAmount: 3500000, period: "annual", notes: "Staff salaries – 5 members × 12 months" },
    { schoolId, budgetYear: "2025-2026", accountId: cUtils.id,     budgetAmount: 120000,  period: "annual", notes: "Electricity, gas, internet" },
    { schoolId, budgetYear: "2025-2026", accountId: cStationery.id,budgetAmount: 80000,   period: "annual", notes: "Office and classroom stationery" },
    { schoolId, budgetYear: "2025-2026", accountId: cMaint.id,     budgetAmount: 200000,  period: "annual", notes: "Building and equipment maintenance" },
    { schoolId, budgetYear: "2025-2026", accountId: cTuitionInc.id,budgetAmount: 5000000, period: "annual", notes: "Projected tuition revenue" },
  ]);

  // ─── Academic Session & Vacations ───────────────────────────────────────────
  console.log("Seeding academic session...");
  const [session] = await db.insert(academicSessionsTable).values({
    schoolId, academicYear: "2025-2026", title: "Academic Session 2025-2026",
    sessionStart: "2025-09-01", sessionEnd: "2026-06-30",
    workingDaysPerWeek: 5, isActive: true, notes: "Main academic year",
  }).returning();

  await db.insert(sessionVacationsTable).values([
    { schoolId, sessionId: session.id, title: "Winter Break",    startDate: "2025-12-21", endDate: "2026-01-04" },
    { schoolId, sessionId: session.id, title: "Eid ul Fitr",     startDate: "2026-03-28", endDate: "2026-04-02" },
    { schoolId, sessionId: session.id, title: "Spring Break",    startDate: "2026-04-10", endDate: "2026-04-14" },
  ]);

  // ─── Curriculum Maps, Chapters, Topics ──────────────────────────────────────
  console.log("Seeding curriculum...");

  // Assign teachers to subjects (unique per school+subject+staff)
  await db.insert(curriculumSubjectTeachersTable).values([
    { schoolId, subjectId: subjects[0].id, staffId: staff[0].id, classId: classes[0].id, role: "subject_teacher" },
    { schoolId, subjectId: subjects[1].id, staffId: staff[1].id, classId: classes[0].id, role: "subject_teacher" },
    { schoolId, subjectId: subjects[2].id, staffId: staff[2].id, classId: classes[1].id, role: "subject_teacher" },
    { schoolId, subjectId: subjects[3].id, staffId: staff[3].id, classId: classes[1].id, role: "subject_teacher" },
    { schoolId, subjectId: subjects[4].id, staffId: staff[4].id, classId: classes[2].id, role: "subject_teacher" },
  ]);

  // Mathematics curriculum for Grade 5A
  const [mathMap] = await db.insert(curriculumMapsTable).values({
    schoolId, subjectId: subjects[0].id, classId: classes[0].id, termId: term1.id,
    academicYear: "2025-2026", title: "Mathematics – Grade 5 – Term 1",
    description: "Covers fractions, decimals, geometry and basic algebra",
    language: "english", totalPeriods: 60, completedPeriods: 38, status: "active",
  }).returning();

  const mathChapters = await db.insert(curriculumChaptersTable).values([
    { schoolId, curriculumId: mathMap.id, title: "Fractions & Decimals", sequence: 1, estimatedPeriods: 15, completedPeriods: 15, status: "completed" },
    { schoolId, curriculumId: mathMap.id, title: "Geometry & Shapes",    sequence: 2, estimatedPeriods: 18, completedPeriods: 14, status: "in_progress" },
    { schoolId, curriculumId: mathMap.id, title: "Basic Algebra",        sequence: 3, estimatedPeriods: 12, completedPeriods: 9,  status: "in_progress" },
    { schoolId, curriculumId: mathMap.id, title: "Data & Statistics",    sequence: 4, estimatedPeriods: 15, completedPeriods: 0,  status: "pending" },
  ]).returning();

  const mathTopics = await db.insert(curriculumTopicsTable).values([
    // Chapter 1 – Fractions
    { schoolId, curriculumId: mathMap.id, chapterId: mathChapters[0].id, title: "Introduction to Fractions", sequence: 1, estimatedPeriods: 3, type: "theory", status: "completed", learningOutcomes: JSON.stringify(["Understand numerator/denominator", "Compare fractions"]) },
    { schoolId, curriculumId: mathMap.id, chapterId: mathChapters[0].id, title: "Adding & Subtracting Fractions", sequence: 2, estimatedPeriods: 4, type: "theory", status: "completed", assessmentType: "quiz" },
    { schoolId, curriculumId: mathMap.id, chapterId: mathChapters[0].id, title: "Multiplying Fractions", sequence: 3, estimatedPeriods: 3, type: "theory", status: "completed" },
    { schoolId, curriculumId: mathMap.id, chapterId: mathChapters[0].id, title: "Decimals and Place Value", sequence: 4, estimatedPeriods: 5, type: "theory", status: "completed", assessmentType: "assignment" },
    // Chapter 2 – Geometry
    { schoolId, curriculumId: mathMap.id, chapterId: mathChapters[1].id, title: "Lines, Angles & Triangles", sequence: 1, estimatedPeriods: 5, type: "theory", status: "completed" },
    { schoolId, curriculumId: mathMap.id, chapterId: mathChapters[1].id, title: "Perimeter & Area", sequence: 2, estimatedPeriods: 6, type: "practical", status: "in_progress", assessmentType: "project" },
    { schoolId, curriculumId: mathMap.id, chapterId: mathChapters[1].id, title: "Volume & Surface Area", sequence: 3, estimatedPeriods: 7, type: "practical", status: "pending" },
    // Chapter 3 – Algebra
    { schoolId, curriculumId: mathMap.id, chapterId: mathChapters[2].id, title: "Variables & Expressions", sequence: 1, estimatedPeriods: 4, type: "theory", status: "completed" },
    { schoolId, curriculumId: mathMap.id, chapterId: mathChapters[2].id, title: "Solving Simple Equations", sequence: 2, estimatedPeriods: 4, type: "theory", status: "in_progress" },
    { schoolId, curriculumId: mathMap.id, chapterId: mathChapters[2].id, title: "Word Problems", sequence: 3, estimatedPeriods: 4, type: "activity", status: "pending", assessmentType: "assignment" },
  ]).returning();

  // Topic progress
  await db.insert(topicProgressTable).values([
    { schoolId, topicId: mathTopics[0].id, classId: classes[0].id, teacherId: staff[0].id, completedDate: "2025-09-15", periodsUsed: 3, remarks: "Students grasped concepts well" },
    { schoolId, topicId: mathTopics[1].id, classId: classes[0].id, teacherId: staff[0].id, completedDate: "2025-09-25", periodsUsed: 4, remarks: "Needs revision – some students struggled" },
    { schoolId, topicId: mathTopics[2].id, classId: classes[0].id, teacherId: staff[0].id, completedDate: "2025-10-05", periodsUsed: 3 },
    { schoolId, topicId: mathTopics[3].id, classId: classes[0].id, teacherId: staff[0].id, completedDate: "2025-10-20", periodsUsed: 5, remarks: "Decimals quiz average 78%" },
    { schoolId, topicId: mathTopics[4].id, classId: classes[0].id, teacherId: staff[0].id, completedDate: "2025-11-01", periodsUsed: 5 },
  ]);

  // Science curriculum for Grade 6B
  const [sciMap] = await db.insert(curriculumMapsTable).values({
    schoolId, subjectId: subjects[2].id, classId: classes[1].id, termId: term1.id,
    academicYear: "2025-2026", title: "Science – Grade 6 – Term 1",
    description: "Life sciences, matter, and energy",
    language: "english", totalPeriods: 55, completedPeriods: 30, status: "active",
  }).returning();

  const sciChapters = await db.insert(curriculumChaptersTable).values([
    { schoolId, curriculumId: sciMap.id, title: "Living Things & Classification", sequence: 1, estimatedPeriods: 14, completedPeriods: 14, status: "completed" },
    { schoolId, curriculumId: sciMap.id, title: "Matter: States & Changes",       sequence: 2, estimatedPeriods: 16, completedPeriods: 16, status: "completed" },
    { schoolId, curriculumId: sciMap.id, title: "Forces & Motion",                sequence: 3, estimatedPeriods: 13, completedPeriods: 0,  status: "pending" },
    { schoolId, curriculumId: sciMap.id, title: "Energy Sources",                 sequence: 4, estimatedPeriods: 12, completedPeriods: 0,  status: "pending" },
  ]).returning();

  await db.insert(curriculumTopicsTable).values([
    { schoolId, curriculumId: sciMap.id, chapterId: sciChapters[0].id, title: "Cells: The Building Block of Life", sequence: 1, estimatedPeriods: 4, status: "completed" },
    { schoolId, curriculumId: sciMap.id, chapterId: sciChapters[0].id, title: "Plant vs Animal Cells",              sequence: 2, estimatedPeriods: 5, status: "completed", assessmentType: "quiz" },
    { schoolId, curriculumId: sciMap.id, chapterId: sciChapters[0].id, title: "Classification of Living Things",    sequence: 3, estimatedPeriods: 5, status: "completed" },
    { schoolId, curriculumId: sciMap.id, chapterId: sciChapters[1].id, title: "Solids, Liquids and Gases",          sequence: 1, estimatedPeriods: 6, status: "completed", type: "practical" },
    { schoolId, curriculumId: sciMap.id, chapterId: sciChapters[1].id, title: "Physical & Chemical Changes",        sequence: 2, estimatedPeriods: 5, status: "completed", assessmentType: "assignment" },
    { schoolId, curriculumId: sciMap.id, chapterId: sciChapters[1].id, title: "Mixtures & Solutions",               sequence: 3, estimatedPeriods: 5, status: "completed", type: "practical" },
    { schoolId, curriculumId: sciMap.id, chapterId: sciChapters[2].id, title: "Newton's Laws of Motion",            sequence: 1, estimatedPeriods: 6, status: "pending", type: "theory" },
    { schoolId, curriculumId: sciMap.id, chapterId: sciChapters[2].id, title: "Speed, Velocity & Acceleration",     sequence: 2, estimatedPeriods: 7, status: "pending", assessmentType: "project" },
  ]);

  // Lesson Plans
  console.log("Seeding lesson plans...");
  await db.insert(lessonPlansTable).values([
    {
      schoolId, curriculumId: mathMap.id, topicId: mathTopics[0].id,
      classId: classes[0].id, subjectId: subjects[0].id, teacherId: staff[0].id,
      title: "Introduction to Fractions – Day 1", date: "2025-09-10",
      startTime: "08:00", endTime: "08:45", duration: 45,
      objectives: "Students will understand what fractions represent and identify numerator/denominator.",
      activities: JSON.stringify([
        { phase: "Introduction", activity: "Real-life examples of fractions (pizza, time)", duration: 10, method: "discussion" },
        { phase: "Main", activity: "Board work – writing fractions", duration: 20, method: "direct_instruction" },
        { phase: "Practice", activity: "Worksheet exercises", duration: 10, method: "individual" },
        { phase: "Closure", activity: "Exit ticket – write 3 fractions", duration: 5, method: "assessment" },
      ]),
      materials: JSON.stringify(["Textbook p.32-35", "Whiteboard", "Fraction worksheets", "Coloured chalk"]),
      assessment: "Exit ticket – identify fractions correctly",
      homework: "Textbook exercises 3.1 (Q1-Q10)",
      status: "approved", submittedAt: daysAgo(95), approvedAt: daysAgo(94),
    },
    {
      schoolId, curriculumId: mathMap.id, topicId: mathTopics[4].id,
      classId: classes[0].id, subjectId: subjects[0].id, teacherId: staff[0].id,
      title: "Lines, Angles & Triangles – Day 1", date: "2025-10-28",
      startTime: "08:00", endTime: "08:45", duration: 45,
      objectives: "Students will classify types of angles and triangles.",
      activities: JSON.stringify([
        { phase: "Review", activity: "Quick quiz on previous lesson", duration: 5, method: "assessment" },
        { phase: "Main", activity: "Angle types with protractor demonstrations", duration: 25, method: "demonstration" },
        { phase: "Group Work", activity: "Identify angles in classroom objects", duration: 10, method: "group" },
        { phase: "Closure", activity: "Summary and Q&A", duration: 5, method: "discussion" },
      ]),
      materials: JSON.stringify(["Protractors", "Geometry set", "Textbook p.78-82"]),
      status: "submitted", submittedAt: daysAgo(48),
    },
    {
      schoolId, curriculumId: sciMap.id, topicId: null,
      classId: classes[1].id, subjectId: subjects[2].id, teacherId: staff[2].id,
      title: "Lab: Mixtures & Solutions", date: "2025-11-05",
      startTime: "10:00", endTime: "11:30", duration: 90,
      objectives: "Students will distinguish between mixtures and solutions through hands-on experiments.",
      activities: JSON.stringify([
        { phase: "Pre-Lab", activity: "Safety briefing and lab instructions", duration: 10, method: "instruction" },
        { phase: "Lab Activity", activity: "Prepare salt solution, sand+water mixture", duration: 50, method: "practical" },
        { phase: "Observation", activity: "Record observations in lab notebook", duration: 20, method: "individual" },
        { phase: "Conclusion", activity: "Class discussion and write conclusions", duration: 10, method: "discussion" },
      ]),
      materials: JSON.stringify(["Beakers", "Salt", "Sand", "Water", "Stirring rods", "Lab notebooks"]),
      assessment: "Lab report due next class",
      status: "approved", submittedAt: daysAgo(38), approvedAt: daysAgo(37),
    },
  ]);

  // Curriculum Resources
  await db.insert(curriculumResourcesTable).values([
    { schoolId, curriculumId: mathMap.id, topicId: mathTopics[0].id, title: "Khan Academy – Fractions Intro", type: "link", url: "https://www.khanacademy.org/math/cc-fourth-grade-math/topics/cc-4th-fractions", description: "Video lessons on fractions", isSharedWithStudents: true, createdBy: staff[0].id },
    { schoolId, curriculumId: mathMap.id, topicId: mathTopics[1].id, title: "Fractions Worksheet – Adding & Subtracting", type: "document", description: "Printable worksheet for classwork", isSharedWithStudents: true, createdBy: staff[0].id },
    { schoolId, curriculumId: sciMap.id,  topicId: null,              title: "NCERT Science Class 6 PDF", type: "document", description: "Reference textbook for Grade 6 Science", isSharedWithStudents: false, createdBy: staff[2].id },
    { schoolId, curriculumId: sciMap.id,  topicId: null,              title: "States of Matter – YouTube", type: "link", url: "https://www.youtube.com/watch?v=states-of-matter-demo", description: "States of matter animation", isSharedWithStudents: true, createdBy: staff[2].id },
  ]);

  // ─── Date Sheet Entries ──────────────────────────────────────────────────────
  console.log("Seeding date sheet entries...");
  await db.insert(dateSheetEntriesTable).values([
    { schoolId, examName: "Final Exams – Term 1", classId: classes[0].id, className: "Grade 5A", subjectId: subjects[0].id, subjectName: "Mathematics", examDate: isoDate(daysFromNow(12)), startTime: "09:00", endTime: "11:00", duration: 120, venue: "Room 101", status: "published", publishedAt: daysAgo(10) },
    { schoolId, examName: "Final Exams – Term 1", classId: classes[0].id, className: "Grade 5A", subjectId: subjects[1].id, subjectName: "English",     examDate: isoDate(daysFromNow(14)), startTime: "09:00", endTime: "11:00", duration: 120, venue: "Room 101", status: "published", publishedAt: daysAgo(10) },
    { schoolId, examName: "Final Exams – Term 1", classId: classes[0].id, className: "Grade 5A", subjectId: subjects[2].id, subjectName: "Science",     examDate: isoDate(daysFromNow(16)), startTime: "09:00", endTime: "11:00", duration: 120, venue: "Lab",      status: "published", publishedAt: daysAgo(10) },
    { schoolId, examName: "Final Exams – Term 1", classId: classes[1].id, className: "Grade 6B", subjectId: subjects[0].id, subjectName: "Mathematics", examDate: isoDate(daysFromNow(12)), startTime: "11:30", endTime: "13:30", duration: 120, venue: "Room 102", status: "published", publishedAt: daysAgo(10) },
    { schoolId, examName: "Final Exams – Term 1", classId: classes[1].id, className: "Grade 6B", subjectId: subjects[2].id, subjectName: "Science",     examDate: isoDate(daysFromNow(15)), startTime: "11:30", endTime: "13:30", duration: 120, venue: "Lab",      status: "published", publishedAt: daysAgo(10) },
    { schoolId, examName: "Final Exams – Term 1", classId: classes[2].id, className: "Grade 7A", subjectId: subjects[1].id, subjectName: "English",     examDate: isoDate(daysFromNow(18)), startTime: "09:00", endTime: "11:30", duration: 150, venue: "Room 103", status: "draft" },
    { schoolId, examName: "Final Exams – Term 1", classId: classes[3].id, className: "Grade 8C", subjectId: subjects[0].id, subjectName: "Mathematics", examDate: isoDate(daysFromNow(13)), startTime: "14:00", endTime: "16:30", duration: 150, venue: "Room 104", status: "published", publishedAt: daysAgo(8) },
  ]);

  // ─── Front Desk: Visitors ────────────────────────────────────────────────────
  console.log("Seeding front desk visitors...");
  await db.insert(frontDeskVisitorsTable).values([
    { schoolId, visitorName: "Tariq Farooq",    fatherName: "Hassan Farooq",  cnic: "35201-1234567-1", mobileNumber: "+92 300 2020004", visitDate: today,     purposeOfVisit: "Meet class teacher regarding son's performance", personToMeet: "Sarah Mitchell", checkInTime: "09:15", status: "checked_in",  remarks: "Waiting in reception" },
    { schoolId, visitorName: "Linda Anderson",  fatherName: "Robert Anderson",cnic: "35202-7654321-3", mobileNumber: "+92 300 2020011", visitDate: today,     purposeOfVisit: "Fee payment and parent-teacher discussion",       personToMeet: "Ahmed Khan",    checkInTime: "10:30", checkOutTime: "11:15", status: "checked_out" },
    { schoolId, visitorName: "Raj Patel",       fatherName: "Suresh Patel",   cnic: "35203-9876543-5", mobileNumber: "+92 300 2020015", visitDate: yesterday, purposeOfVisit: "Collect report card",                            personToMeet: "Fatima Siddiqui", checkInTime: "14:00", checkOutTime: "14:30", status: "checked_out" },
    { schoolId, visitorName: "Imran Ahmed",     fatherName: "Zafar Ahmed",    cnic: "35204-1122334-7", mobileNumber: "+92 300 2020007", visitDate: yesterday, purposeOfVisit: "Admission inquiry for younger sibling",           personToMeet: "School Admin",  checkInTime: "11:00", checkOutTime: "12:00", status: "checked_out" },
    { schoolId, visitorName: "Carlos Martinez", fatherName: "Miguel Martinez",cnic: "35205-5544332-9", mobileNumber: "+92 300 2020010", visitDate: isoDate(daysAgo(3)), purposeOfVisit: "Science lab accident report discussion", personToMeet: "Priya Sharma",  checkInTime: "09:30", checkOutTime: "10:30", status: "checked_out" },
    { schoolId, visitorName: "Anna Brown",      fatherName: "John Brown",     cnic: "35206-9988776-1", mobileNumber: "+92 300 2020002", visitDate: isoDate(daysAgo(5)), purposeOfVisit: "Library fine payment",                    personToMeet: "Ahmed Khan",    checkInTime: "15:00", checkOutTime: "15:20", status: "checked_out" },
    { schoolId, visitorName: "Asif Malik",      fatherName: "Naeem Malik",    cnic: "35207-4455667-3", mobileNumber: "+92 300 2020008", visitDate: isoDate(daysAgo(7)), purposeOfVisit: "Fee concession application",              personToMeet: "Ahmed Khan",    checkInTime: "10:00", checkOutTime: "11:30", status: "checked_out" },
  ]);

  // ─── Front Desk: Inquiries ───────────────────────────────────────────────────
  console.log("Seeding admission inquiries...");
  await db.insert(frontDeskInquiriesTable).values([
    { schoolId, studentName: "Zainab Ali",     fatherName: "Waqar Ali",      mobileNumber: "+92 331 1234567", inquiryDate: isoDate(daysAgo(10)), interestedClass: "Grade 5", previousSchool: "Sunrise Academy",   inquirySource: "walk_in",    followUpDate: isoDate(daysFromNow(3)), counselorAssigned: "Fatima Siddiqui", status: "interested",          remarks: "Family shifting from Karachi – very interested" },
    { schoolId, studentName: "Hassan Iqbal",   fatherName: "Iqbal Hussain",  mobileNumber: "+92 332 9876543", inquiryDate: isoDate(daysAgo(15)), interestedClass: "Grade 7", previousSchool: "Star Light School", inquirySource: "referral",   followUpDate: isoDate(daysAgo(5)), counselorAssigned: "Ahmed Khan", status: "admission_confirmed", remarks: "Admission confirmed – documents submitted" },
    { schoolId, studentName: "Sana Riaz",      fatherName: "Riaz Ahmed",     mobileNumber: "+92 333 5544332", inquiryDate: isoDate(daysAgo(20)), interestedClass: "Grade 3", previousSchool: null,                inquirySource: "social_media",followUpDate: isoDate(daysAgo(10)), counselorAssigned: "Fatima Siddiqui", status: "follow_up_pending",   remarks: "Called twice – no response" },
    { schoolId, studentName: "Omar Tariq",     fatherName: "Tariq Mehmood",  mobileNumber: "+92 334 7788990", inquiryDate: isoDate(daysAgo(30)), interestedClass: "Grade 8", previousSchool: "Allied School",     inquirySource: "online",     counselorAssigned: "Ahmed Khan", status: "not_interested",      remarks: "Chose another school" },
    { schoolId, studentName: "Maryam Khalid",  fatherName: "Khalid Nawaz",   mobileNumber: "+92 335 1122334", inquiryDate: isoDate(daysAgo(5)),  interestedClass: "Grade 6", previousSchool: "City Grammar",      inquirySource: "walk_in",    followUpDate: isoDate(daysFromNow(7)), counselorAssigned: "Fatima Siddiqui", status: "new",              remarks: "First visit – brochure given" },
    { schoolId, studentName: "Bilal Qureshi",  fatherName: "Pervaiz Qureshi",mobileNumber: "+92 336 4455667", inquiryDate: isoDate(daysAgo(3)),  interestedClass: "Grade 5", previousSchool: "The Educators",     inquirySource: "walk_in",    followUpDate: isoDate(daysFromNow(5)), counselorAssigned: "Ahmed Khan", status: "new",                 remarks: "Sibling already enrolled – fast-track admission" },
  ]);

  // ─── Front Desk: Complaints ──────────────────────────────────────────────────
  console.log("Seeding complaints...");
  const complaints = await db.insert(frontDeskComplaintsTable).values([
    { schoolId, complaintNumber: "CMP-2025-001", complainantName: "Asif Malik",    complainantType: "parent", mobileNumber: "+92 300 2020008", category: "teacher_related", priority: "medium", complaintDetails: "Teacher frequently leaves class unattended during periods.", assignedTo: "Dr. Khalid Mehmood", complaintDate: isoDate(daysAgo(20)), status: "in_progress", remarks: "Meeting scheduled with teacher" },
    { schoolId, complaintNumber: "CMP-2025-002", complainantName: "Anna Brown",     complainantType: "parent", mobileNumber: "+92 300 2020002", category: "fee_related",     priority: "high",   complaintDetails: "Charged late fine despite payment being made before deadline. Receipt attached.", assignedTo: "Ahmed Khan", complaintDate: isoDate(daysAgo(12)), resolutionDate: isoDate(daysAgo(8)), status: "resolved", remarks: "Fine reversed – system error confirmed" },
    { schoolId, complaintNumber: "CMP-2025-003", complainantName: "Nadeem Baig",   complainantType: "parent", mobileNumber: "+92 300 2020017", category: "transport",       priority: "high",   complaintDetails: "Van driver reckless driving – nearly caused accident on Main Street.", assignedTo: "Dr. Khalid Mehmood", complaintDate: isoDate(daysAgo(8)), status: "open", remarks: "Under investigation – CCTV footage requested" },
    { schoolId, complaintNumber: "CMP-2025-004", complainantName: "James Anderson", complainantType: "student", mobileNumber: null,            category: "discipline",      priority: "low",    complaintDetails: "Bullying incident reported in Grade 7 corridor.", assignedTo: "Fatima Siddiqui", complaintDate: isoDate(daysAgo(5)), status: "pending", remarks: "Counselor session arranged" },
    { schoolId, complaintNumber: "CMP-2025-005", complainantName: "Pervaiz Qureshi",complainantType: "parent", mobileNumber: "+92 300 2020014", category: "academic",        priority: "medium", complaintDetails: "Grade 7 Math syllabus is incomplete – chapters skipped.", assignedTo: "Sarah Mitchell", complaintDate: isoDate(daysAgo(3)), status: "open", remarks: "Teacher asked for written response" },
  ]).returning();

  await db.insert(frontDeskComplaintHistoryTable).values([
    { complaintId: complaints[0].id, action: "status_changed", previousStatus: "open",        newStatus: "in_progress", note: "Assigned to principal for investigation", performedBy: "Ahmed Khan",       createdAt: daysAgo(18) },
    { complaintId: complaints[1].id, action: "status_changed", previousStatus: "open",        newStatus: "in_progress", note: "Accounts team reviewing records",         performedBy: "Ahmed Khan",       createdAt: daysAgo(11) },
    { complaintId: complaints[1].id, action: "status_changed", previousStatus: "in_progress", newStatus: "resolved",    note: "Late fine reversed and parent notified",  performedBy: "Ahmed Khan",       createdAt: daysAgo(8) },
    { complaintId: complaints[2].id, action: "note_added",     note: "Contacted transport coordinator for driver details", performedBy: "Dr. Khalid Mehmood", createdAt: daysAgo(7) },
    { complaintId: complaints[3].id, action: "assigned",       note: "Assigned to school counselor",                     performedBy: "Dr. Khalid Mehmood", createdAt: daysAgo(5) },
  ]);

  // ─── Staff Records ───────────────────────────────────────────────────────────
  console.log("Seeding staff academic records & experience...");
  await db.insert(staffAcademicRecordsTable).values([
    { staffId: staff[0].id, schoolId, degree: "M.Sc. Mathematics",         year: "2019", marks: "78%",  institute: "University of Karachi" },
    { staffId: staff[0].id, schoolId, degree: "B.Ed. (Education)",         year: "2020", marks: "Dist", institute: "NUML Karachi" },
    { staffId: staff[1].id, schoolId, degree: "MA English Literature",     year: "2017", marks: "68%",  institute: "University of Sindh" },
    { staffId: staff[1].id, schoolId, degree: "B.Ed.",                     year: "2018", marks: "Pass", institute: "Allama Iqbal Open University" },
    { staffId: staff[2].id, schoolId, degree: "B.Sc. (Biology & Chemistry)",year: "2020",marks: "82%",  institute: "University of Punjab" },
    { staffId: staff[2].id, schoolId, degree: "M.Ed. Science Education",   year: "2021", marks: "74%",  institute: "University of Lahore" },
    { staffId: staff[3].id, schoolId, degree: "B.Com",                     year: "2017", marks: "72%",  institute: "KBIDS Karachi" },
    { staffId: staff[3].id, schoolId, degree: "MBA Finance",               year: "2019", marks: "68%",  institute: "IBA Karachi" },
    { staffId: staff[4].id, schoolId, degree: "BFA Fine Arts",             year: "2021", marks: "85%",  institute: "NCA Lahore" },
  ]);

  await db.insert(staffWorkExperienceTable).values([
    { staffId: staff[0].id, schoolId, designation: "Math Teacher",      fromDate: "2020-09-01", toDate: null,         institute: "Greenwood High (current)" },
    { staffId: staff[0].id, schoolId, designation: "Junior Teacher",    fromDate: "2019-06-01", toDate: "2020-08-31", institute: "Sunshine Academy" },
    { staffId: staff[1].id, schoolId, designation: "English Teacher",   fromDate: "2019-01-15", toDate: null,         institute: "Greenwood High (current)" },
    { staffId: staff[1].id, schoolId, designation: "English Lecturer",  fromDate: "2017-08-01", toDate: "2018-12-31", institute: "Federal Urdu University" },
    { staffId: staff[2].id, schoolId, designation: "Science Teacher",   fromDate: "2021-03-10", toDate: null,         institute: "Greenwood High (current)" },
    { staffId: staff[3].id, schoolId, designation: "Accounts Officer",  fromDate: "2018-07-01", toDate: null,         institute: "Greenwood High (current)" },
    { staffId: staff[3].id, schoolId, designation: "Junior Accountant", fromDate: "2017-01-01", toDate: "2018-06-30", institute: "Al-Noor Trading Co." },
    { staffId: staff[4].id, schoolId, designation: "Arts Teacher",      fromDate: "2022-04-01", toDate: null,         institute: "Greenwood High (current)" },
  ]);

  // ─── Staff Attendance ────────────────────────────────────────────────────────
  console.log("Seeding staff attendance...");
  const staffAttDates = [0,1,2,3,4,5,6,7,8,9,10].map(n => isoDate(daysAgo(n)));
  const staffAttValues = [];
  for (const s of staff) {
    for (let i = 0; i < staffAttDates.length; i++) {
      const d = new Date(); d.setDate(d.getDate() - i);
      if (d.getDay() === 0 || d.getDay() === 6) continue; // skip weekends
      let status: string;
      if (s.id === staff[1].id && i === 3) status = "absent";       // David absent day 3
      else if (s.id === staff[4].id && i === 1) status = "late";    // Fatima late yesterday
      else if (s.id === staff[2].id && i === 5) status = "halfday"; // Priya halfday
      else status = "present";
      staffAttValues.push({ staffId: s.id, schoolId, date: staffAttDates[i], status });
    }
  }
  if (staffAttValues.length > 0) {
    await db.insert(staffAttendanceTable).values(staffAttValues);
  }

  // ─── Payroll: Salary Structures ──────────────────────────────────────────────
  console.log("Seeding payroll salary structures...");
  const salaryStructures = await db.insert(salaryStructuresTable).values([
    { schoolId, staffId: staff[0].id, basicSalary: 55000, houseRent: 13750, medicalAllowance: 5500, conveyanceAllowance: 3000, specialAllowance: 2000, otherAllowance: 0, incomeTax: 0, providentFund: 5500, eobiContribution: 500, otherDeduction: 0, effectiveFrom: "2025-09-01", isActive: true },
    { schoolId, staffId: staff[1].id, basicSalary: 60000, houseRent: 15000, medicalAllowance: 6000, conveyanceAllowance: 3000, specialAllowance: 5000, otherAllowance: 0, incomeTax: 0, providentFund: 6000, eobiContribution: 500, otherDeduction: 0, effectiveFrom: "2025-09-01", isActive: true },
    { schoolId, staffId: staff[2].id, basicSalary: 52000, houseRent: 13000, medicalAllowance: 5200, conveyanceAllowance: 3000, specialAllowance: 0,    otherAllowance: 0, incomeTax: 0, providentFund: 5200, eobiContribution: 500, otherDeduction: 0, effectiveFrom: "2025-09-01", isActive: true },
    { schoolId, staffId: staff[3].id, basicSalary: 65000, houseRent: 16250, medicalAllowance: 6500, conveyanceAllowance: 3000, specialAllowance: 5000, otherAllowance: 0, incomeTax: 2000, providentFund: 6500, eobiContribution: 500, otherDeduction: 0, effectiveFrom: "2025-09-01", isActive: true },
    { schoolId, staffId: staff[4].id, basicSalary: 48000, houseRent: 12000, medicalAllowance: 4800, conveyanceAllowance: 2000, specialAllowance: 0,    otherAllowance: 0, incomeTax: 0, providentFund: 4800, eobiContribution: 500, otherDeduction: 0, effectiveFrom: "2025-09-01", isActive: true },
  ]).returning();

  // ─── Payroll: Loans ──────────────────────────────────────────────────────────
  console.log("Seeding loans...");
  const loans = await db.insert(loansTable).values([
    { schoolId, staffId: staff[0].id, loanType: "loan",    principalAmount: 100000, remainingBalance: 70000,  monthlyInstallment: 10000, startMonth: "2025-09", purpose: "Home renovation",          status: "active" },
    { schoolId, staffId: staff[3].id, loanType: "advance", principalAmount: 30000,  remainingBalance: 20000,  monthlyInstallment: 10000, startMonth: "2025-10", purpose: "Medical emergency advance", status: "active" },
    { schoolId, staffId: staff[2].id, loanType: "loan",    principalAmount: 50000,  remainingBalance: 0,      monthlyInstallment: 10000, startMonth: "2024-10", purpose: "Education fees",             status: "settled" },
  ]).returning();

  // ─── Payroll: Security Holds ─────────────────────────────────────────────────
  const holds = await db.insert(securityHoldsTable).values([
    { schoolId, staffId: staff[0].id, holdType: "percentage", percentage: 5, monthlyDeduction: 2750, totalAccumulated: 8250, totalReleased: 0, balance: 8250,  startDate: "2025-09-01", status: "active" },
    { schoolId, staffId: staff[1].id, holdType: "fixed",      fixedAmount: 3000, monthlyDeduction: 3000, totalAccumulated: 9000, totalReleased: 0, balance: 9000,  startDate: "2025-09-01", status: "active" },
    { schoolId, staffId: staff[4].id, holdType: "percentage", percentage: 5, monthlyDeduction: 2400, totalAccumulated: 4800, totalReleased: 0, balance: 4800,  startDate: "2025-10-01", status: "active" },
  ]).returning();

  // ─── Payroll: Hold Ledger ────────────────────────────────────────────────────
  await db.insert(holdLedgerTable).values([
    { schoolId, holdId: holds[0].id, staffId: staff[0].id, month: "2025-09", type: "deduction", amount: 2750, runningBalance: 2750,  reference: "PAY-SEP-2025-01" },
    { schoolId, holdId: holds[0].id, staffId: staff[0].id, month: "2025-10", type: "deduction", amount: 2750, runningBalance: 5500,  reference: "PAY-OCT-2025-01" },
    { schoolId, holdId: holds[0].id, staffId: staff[0].id, month: "2025-11", type: "deduction", amount: 2750, runningBalance: 8250,  reference: "PAY-NOV-2025-01" },
    { schoolId, holdId: holds[1].id, staffId: staff[1].id, month: "2025-09", type: "deduction", amount: 3000, runningBalance: 3000,  reference: "PAY-SEP-2025-02" },
    { schoolId, holdId: holds[1].id, staffId: staff[1].id, month: "2025-10", type: "deduction", amount: 3000, runningBalance: 6000,  reference: "PAY-OCT-2025-02" },
    { schoolId, holdId: holds[1].id, staffId: staff[1].id, month: "2025-11", type: "deduction", amount: 3000, runningBalance: 9000,  reference: "PAY-NOV-2025-02" },
    { schoolId, holdId: holds[2].id, staffId: staff[4].id, month: "2025-10", type: "deduction", amount: 2400, runningBalance: 2400,  reference: "PAY-OCT-2025-05" },
    { schoolId, holdId: holds[2].id, staffId: staff[4].id, month: "2025-11", type: "deduction", amount: 2400, runningBalance: 4800,  reference: "PAY-NOV-2025-05" },
  ]);

  // ─── Payroll: Salary Increments ──────────────────────────────────────────────
  await db.insert(salaryIncrementsTable).values([
    { schoolId, staffId: staff[0].id, incrementDate: "2025-09-01", incrementType: "percentage", previousSalary: 50000, incrementValue: 10, newSalary: 55000, reason: "Annual increment – appraisal 2025", approvedBy: "Dr. Khalid Mehmood" },
    { schoolId, staffId: staff[1].id, incrementDate: "2025-09-01", incrementType: "fixed",      previousSalary: 57000, incrementValue: 3000, newSalary: 60000, reason: "Annual increment",               approvedBy: "Dr. Khalid Mehmood" },
    { schoolId, staffId: staff[3].id, incrementDate: "2025-09-01", incrementType: "percentage", previousSalary: 60000, incrementValue: 8,  newSalary: 65000,  reason: "Performance-based increment",    approvedBy: "Dr. Khalid Mehmood" },
  ]);

  // ─── Payroll Records ─────────────────────────────────────────────────────────
  console.log("Seeding payroll records...");
  const payMonths = ["2025-09", "2025-10", "2025-11"];
  const payrollData = [
    { s: staff[0], sal: salaryStructures[0], loanDed: 10000, holdDed: 2750 },
    { s: staff[1], sal: salaryStructures[1], loanDed: 0,     holdDed: 3000 },
    { s: staff[2], sal: salaryStructures[2], loanDed: 0,     holdDed: 0 },
    { s: staff[3], sal: salaryStructures[3], loanDed: 10000, holdDed: 0 },
    { s: staff[4], sal: salaryStructures[4], loanDed: 0,     holdDed: 2400 },
  ];

  for (const month of payMonths) {
    for (const { s, sal, loanDed, holdDed } of payrollData) {
      const allowances = sal.houseRent + sal.medicalAllowance + sal.conveyanceAllowance + sal.specialAllowance + sal.otherAllowance;
      const deductions = sal.providentFund + sal.eobiContribution + sal.incomeTax + sal.otherDeduction;
      const grossSalary = sal.basicSalary + allowances;
      const netSalary = grossSalary - deductions - loanDed - holdDed;
      const isPaid = month !== "2025-11";
      await db.insert(payrollRecordsTable).values({
        schoolId, staffId: s.id, month,
        basicSalary: sal.basicSalary, allowances, deductions,
        grossSalary, netSalary, holdDeduction: holdDed, loanDeduction: loanDed, advanceDeduction: 0,
        presentDays: month === "2025-11" ? 20 : 22, attendanceDays: 22,
        status: isPaid ? "paid" : "reviewed",
        paidAt: isPaid ? daysAgo(month === "2025-09" ? 75 : 45) : null,
        reviewedAt: daysAgo(month === "2025-11" ? 5 : (month === "2025-10" ? 40 : 70)),
      });
    }
  }

  // Payroll audit
  await db.insert(payrollAuditTable).values([
    { schoolId, staffId: staff[0].id, action: "PAYROLL_GENERATED", entityType: "payroll_record", description: "Sep 2025 payroll generated for Sarah Mitchell",  amount: 79000, createdAt: daysAgo(78) },
    { schoolId, staffId: staff[3].id, action: "PAYROLL_PAID",      entityType: "payroll_record", description: "Sep 2025 salary disbursed – Ahmed Khan via bank", amount: 73000, createdAt: daysAgo(75) },
    { schoolId, staffId: staff[0].id, action: "LOAN_DEDUCTED",     entityType: "loan",           description: "Loan installment Rs 10,000 deducted – Sep 2025", amount: 10000, createdAt: daysAgo(75) },
    { schoolId, staffId: staff[1].id, action: "INCREMENT_APPLIED", entityType: "salary_structure",description: "Annual increment applied – David Owens (Rs 57K → Rs 60K)", amount: 3000, createdAt: daysAgo(95) },
    { schoolId, staffId: staff[3].id, action: "ADVANCE_ISSUED",    entityType: "loan",           description: "Advance Rs 30,000 issued to Ahmed Khan",         amount: 30000, createdAt: daysAgo(60) },
  ]);

  // ─── Staff Assessment ────────────────────────────────────────────────────────
  console.log("Seeding staff assessments...");
  const [cycle2025] = await db.insert(staffAssessmentCyclesTable).values({
    schoolId, name: "Annual Appraisal 2024-2025", type: "annual",
    startDate: "2025-06-01", endDate: "2025-08-31",
    status: "completed", description: "End-of-year staff performance review",
  }).returning();

  const criteria = await db.insert(staffAssessmentCriteriaTable).values([
    { schoolId, cycleId: cycle2025.id, name: "Teaching Quality",          category: "teaching",        weightage: 30, maxScore: 10, description: "Lesson delivery, clarity, student engagement" },
    { schoolId, cycleId: cycle2025.id, name: "Curriculum Coverage",       category: "teaching",        weightage: 20, maxScore: 10, description: "Syllabus completion rate and pacing" },
    { schoolId, cycleId: cycle2025.id, name: "Student Results",           category: "academic",        weightage: 20, maxScore: 10, description: "Average marks of students in their class" },
    { schoolId, cycleId: cycle2025.id, name: "Punctuality & Attendance",  category: "professionalism", weightage: 15, maxScore: 10, description: "On-time attendance and reliability" },
    { schoolId, cycleId: cycle2025.id, name: "Teamwork & Collaboration",  category: "general",         weightage: 15, maxScore: 10, description: "Collaboration with colleagues and management" },
  ]).returning();

  const assessmentData = [
    { staffIdx: 0, scores: [8.5, 9.0, 8.0, 9.5, 8.0], grade: "A", notes: "Excellent overall – strong in curriculum" },
    { staffIdx: 1, scores: [9.0, 8.5, 7.5, 8.0, 9.0], grade: "A", notes: "Very good performance – room to improve student results" },
    { staffIdx: 2, scores: [8.0, 7.5, 8.5, 9.0, 8.5], grade: "B+", notes: "Good teacher – lab work excellent" },
    { staffIdx: 3, scores: [7.0, 8.0, 9.0, 9.5, 8.5], grade: "A", notes: "Strong administrative performance" },
    { staffIdx: 4, scores: [7.5, 7.0, 7.0, 8.0, 9.0], grade: "B", notes: "Good start – needs to improve curriculum coverage" },
  ];

  for (const ad of assessmentData) {
    const weighted = criteria.reduce((sum, c, i) => sum + (ad.scores[i] * c.weightage / 100), 0);
    const percent = (weighted / 10) * 100;
    const [assessment] = await db.insert(staffAssessmentsTable).values({
      schoolId, cycleId: cycle2025.id, staffId: staff[ad.staffIdx].id,
      assessorType: "principal", status: "completed",
      overallScore: parseFloat(weighted.toFixed(2)),
      overallGrade: ad.grade,
      overallPercent: parseFloat(percent.toFixed(1)),
      notes: ad.notes,
      aiRemarks: `This staff member demonstrates ${ad.grade === "A" ? "outstanding" : "good"} dedication to their role. Key strengths include consistent performance and positive student feedback.`,
    }).returning();
    for (let i = 0; i < criteria.length; i++) {
      await db.insert(staffAssessmentScoresTable).values({
        assessmentId: assessment.id, criterionId: criteria[i].id,
        score: ad.scores[i], remarks: ad.scores[i] >= 8.5 ? "Excellent" : ad.scores[i] >= 7.5 ? "Good" : "Satisfactory",
      });
    }
  }

  // ─── Recruitment ─────────────────────────────────────────────────────────────
  console.log("Seeding recruitment...");
  const jobPostings = await db.insert(jobPostingsTable).values([
    { schoolId, title: "Mathematics Teacher",    department: "Mathematics",    designation: "Senior Teacher",    description: "We are looking for an experienced Maths teacher for Grades 6-8.", requirements: "M.Sc. Mathematics, B.Ed., 3+ years experience", status: "open",   deadline: isoDate(daysFromNow(30)), vacancies: 1, employmentType: "full-time",  salaryFrom: "50000", salaryTo: "70000" },
    { schoolId, title: "Lab Assistant (Science)",department: "Science",         designation: "Lab Assistant",     description: "Manage science lab equipment and assist teachers in practical sessions.", requirements: "B.Sc. Science, lab management skills", status: "open",   deadline: isoDate(daysFromNow(20)), vacancies: 1, employmentType: "full-time",  salaryFrom: "30000", salaryTo: "40000" },
    { schoolId, title: "IT Coordinator",         department: "Administration",  designation: "IT Coordinator",    description: "Maintain school IT infrastructure, manage e-portal, and support staff.", requirements: "B.Sc. IT/CS, 2+ years IT experience", status: "closed", deadline: isoDate(daysAgo(15)),     vacancies: 1, employmentType: "full-time",  salaryFrom: "55000", salaryTo: "75000" },
    { schoolId, title: "Receptionist",           department: "Administration",  designation: "Front Desk Officer",description: "Handle visitors, admissions inquiries and daily office tasks.", requirements: "Intermediate, good communication skills", status: "open",   deadline: isoDate(daysFromNow(10)), vacancies: 1, employmentType: "full-time",  salaryFrom: "25000", salaryTo: "35000" },
  ]).returning();

  const applications = await db.insert(applicationsTable).values([
    { schoolId, jobPostingId: jobPostings[0].id, applicantName: "Arslan Mehmood",    email: "arslan.m@gmail.com",  phone: "+92 311 1234567", qualification: "M.Sc. Mathematics",     experience: "5 years teaching at DHA School",           coverLetter: "I am passionate about making mathematics accessible to all students.", status: "shortlisted" },
    { schoolId, jobPostingId: jobPostings[0].id, applicantName: "Hina Naveed",       email: "hina.n@yahoo.com",    phone: "+92 312 9876543", qualification: "B.Sc. Mathematics + B.Ed.", experience: "3 years at City Grammar School",          coverLetter: "Teaching is my calling and I specialize in interactive learning methods.", status: "interviewed" },
    { schoolId, jobPostingId: jobPostings[0].id, applicantName: "Kamran Shah",       email: "kamran.s@gmail.com",  phone: "+92 313 5544332", qualification: "M.Sc. Mathematics",     experience: "2 years private tutoring",                 coverLetter: "Fresh approach with modern teaching tools.", status: "pending" },
    { schoolId, jobPostingId: jobPostings[1].id, applicantName: "Saima Bibi",        email: "saima.b@gmail.com",   phone: "+92 314 7788990", qualification: "B.Sc. Chemistry",       experience: "1 year lab work at provincial hospital",   status: "shortlisted" },
    { schoolId, jobPostingId: jobPostings[2].id, applicantName: "Usman Farooq",      email: "usman.f@hotmail.com", phone: "+92 315 1122334", qualification: "B.Sc. Computer Science", experience: "4 years IT support, CCNA certified",       status: "selected",  notes: "Joining confirmed – starts Jan 2026" },
    { schoolId, jobPostingId: jobPostings[3].id, applicantName: "Fareeha Siddiqui",  email: "fareeha.s@gmail.com", phone: "+92 316 4455667", qualification: "B.A.",                  experience: "2 years front desk at Allied School",      status: "shortlisted" },
    { schoolId, jobPostingId: jobPostings[3].id, applicantName: "Nadia Khalil",      email: "nadia.k@gmail.com",   phone: "+92 317 9988776", qualification: "Intermediate",          experience: "1 year call center",                       status: "rejected",  notes: "Communication skills insufficient" },
  ]).returning();

  await db.insert(interviewsTable).values([
    { schoolId, applicationId: applications[0].id, jobPostingId: jobPostings[0].id, applicantName: "Arslan Mehmood",  jobTitle: "Mathematics Teacher",     interviewDate: isoDate(daysFromNow(7)),  interviewTime: "10:00 AM", interviewType: "in-person",   interviewers: "Dr. Khalid Mehmood, Sarah Mitchell", venue: "Principal Office",  status: "scheduled", result: "pending" },
    { schoolId, applicationId: applications[1].id, jobPostingId: jobPostings[0].id, applicantName: "Hina Naveed",     jobTitle: "Mathematics Teacher",     interviewDate: isoDate(daysAgo(5)),      interviewTime: "11:00 AM", interviewType: "in-person",   interviewers: "Dr. Khalid Mehmood, Sarah Mitchell", venue: "Principal Office",  status: "completed", result: "passed", notes: "Strong candidate – excellent demo lesson" },
    { schoolId, applicationId: applications[4].id, jobPostingId: jobPostings[2].id, applicantName: "Usman Farooq",    jobTitle: "IT Coordinator",          interviewDate: isoDate(daysAgo(20)),     interviewTime: "02:00 PM", interviewType: "in-person",   interviewers: "Dr. Khalid Mehmood, Ahmed Khan",     venue: "Conference Room",   status: "completed", result: "passed", notes: "Selected – CCNA + school portal experience" },
    { schoolId, applicationId: applications[3].id, jobPostingId: jobPostings[1].id, applicantName: "Saima Bibi",      jobTitle: "Lab Assistant (Science)", interviewDate: isoDate(daysFromNow(3)),  interviewTime: "09:30 AM", interviewType: "in-person",   interviewers: "Priya Sharma",                       venue: "Science Lab",        status: "scheduled", result: "pending" },
    { schoolId, applicationId: applications[5].id, jobPostingId: jobPostings[3].id, applicantName: "Fareeha Siddiqui",jobTitle: "Receptionist",            interviewDate: isoDate(daysFromNow(5)),  interviewTime: "03:00 PM", interviewType: "in-person",   interviewers: "Dr. Khalid Mehmood",                 venue: "Principal Office",  status: "scheduled", result: "pending" },
  ]);

  // ─── PTM Sessions ────────────────────────────────────────────────────────────
  console.log("Seeding PTM...");
  const [ptmSession] = await db.insert(ptmSessionsTable).values({
    schoolId, title: "Term 1 Parent-Teacher Meeting",
    ptmType: "individual_single", date: isoDate(daysFromNow(7)),
    venue: "School Main Hall", description: "End of Term 1 parent-teacher discussion on student performance.",
    status: "published", classId: classes[0].id, slotDuration: 15,
  }).returning();

  const ptmSlots = await db.insert(ptmSlotsTable).values([
    { sessionId: ptmSession.id, schoolId, staffId: staff[0].id, startTime: "09:00", endTime: "09:15", status: "booked" },
    { sessionId: ptmSession.id, schoolId, staffId: staff[0].id, startTime: "09:15", endTime: "09:30", status: "booked" },
    { sessionId: ptmSession.id, schoolId, staffId: staff[0].id, startTime: "09:30", endTime: "09:45", status: "available" },
    { sessionId: ptmSession.id, schoolId, staffId: staff[0].id, startTime: "09:45", endTime: "10:00", status: "booked" },
    { sessionId: ptmSession.id, schoolId, staffId: staff[1].id, startTime: "09:00", endTime: "09:15", status: "booked" },
    { sessionId: ptmSession.id, schoolId, staffId: staff[1].id, startTime: "09:15", endTime: "09:30", status: "available" },
    { sessionId: ptmSession.id, schoolId, staffId: staff[1].id, startTime: "09:30", endTime: "09:45", status: "available" },
  ]).returning();

  const ptmMeetings = await db.insert(ptmMeetingsTable).values([
    {
      sessionId: ptmSession.id, slotId: ptmSlots[0].id, schoolId,
      studentId: students[0].id, staffId: staff[0].id,
      status: "scheduled", parentAttended: "unknown", teacherAttended: "unknown",
      scheduledTime: "09:00",
      discussionPoints: "Math performance, homework completion, attention in class",
      aiAgenda: "1. Review Emma's mid-term marks (88/100)\n2. Discuss consistency in homework\n3. Address classroom participation\n4. Set targets for final exams",
    },
    {
      sessionId: ptmSession.id, slotId: ptmSlots[1].id, schoolId,
      studentId: students[1].id, staffId: staff[0].id,
      status: "scheduled", parentAttended: "unknown", teacherAttended: "unknown",
      scheduledTime: "09:15",
      discussionPoints: "Outstanding fees, academic performance, attendance",
      aiAgenda: "1. Liam's mid-term result (72/100)\n2. Fee payment status\n3. Attendance record (2 lates)\n4. Action plan for improvement",
    },
    {
      sessionId: ptmSession.id, slotId: ptmSlots[3].id, schoolId,
      studentId: students[2].id, staffId: staff[0].id,
      status: "scheduled", parentAttended: "unknown", teacherAttended: "unknown",
      scheduledTime: "09:45",
      discussionPoints: "Mia's excellent performance – scholarship discussion",
      aiAgenda: "1. Mia's outstanding results (95 Math, 78 English)\n2. Merit scholarship opportunities\n3. Extracurricular participation\n4. Final exam preparation tips",
    },
    {
      sessionId: ptmSession.id, slotId: ptmSlots[4].id, schoolId,
      studentId: students[5].id, staffId: staff[1].id,
      status: "scheduled", parentAttended: "unknown", teacherAttended: "unknown",
      scheduledTime: "09:00",
      discussionPoints: "Olivia's partial fee payment, English progress",
    },
  ]).returning();

  await db.insert(ptmAttendeesTable).values([
    { meetingId: ptmMeetings[0].id, schoolId, name: "Michael Johnson", email: "michael.johnson@example.com", phone: "+92 300 2010001", relationship: "father",   attended: false },
    { meetingId: ptmMeetings[1].id, schoolId, name: "Anna Brown",      email: null,                          phone: "+92 300 2020002", relationship: "mother",   attended: false },
    { meetingId: ptmMeetings[2].id, schoolId, name: "Maria Garcia",    email: null,                          phone: "+92 300 2020003", relationship: "mother",   attended: false },
    { meetingId: ptmMeetings[3].id, schoolId, name: "Michael Johnson", email: "michael.johnson@example.com", phone: "+92 300 2010001", relationship: "guardian", attended: false },
  ]);

  // ─── Comms: Message Threads ──────────────────────────────────────────────────
  console.log("Seeding message threads...");
  const threads = await db.insert(messageThreadsTable).values([
    { schoolId, subject: "Emma's homework submission query",      lastMessageAt: daysAgo(2) },
    { schoolId, subject: "Liam Brown – fee payment arrangement",  lastMessageAt: daysAgo(1) },
    { schoolId, subject: "Science lab safety concern",            lastMessageAt: daysAgo(5) },
    { schoolId, subject: "Mid-term exam schedule clarification",  lastMessageAt: daysAgo(8) },
  ]).returning();

  // Get memberships for participants
  const staffMemberships = await db.select().from(membershipsTable);
  const sarahMembership = staffMemberships.find(m => m.email === "sarah.mitchell@greenwood.edu");
  const parentMembership = staffMemberships.find(m => m.email === "michael.johnson@example.com");
  const ahmedMembership  = staffMemberships.find(m => m.email === "ahmed.khan@greenwood.edu");
  const priyaMembership  = staffMemberships.find(m => m.email === "priya.sharma@greenwood.edu");

  await db.insert(threadParticipantsTable).values([
    { threadId: threads[0].id, membershipId: sarahMembership?.id,  name: "Sarah Mitchell" },
    { threadId: threads[0].id, membershipId: parentMembership?.id, name: "Michael Johnson" },
    { threadId: threads[1].id, membershipId: ahmedMembership?.id,  name: "Ahmed Khan" },
    { threadId: threads[1].id, membershipId: null,                 name: "Anna Brown (Parent)" },
    { threadId: threads[2].id, membershipId: priyaMembership?.id,  name: "Priya Sharma" },
    { threadId: threads[2].id, membershipId: parentMembership?.id, name: "Carlos Martinez (Parent)" },
    { threadId: threads[3].id, membershipId: sarahMembership?.id,  name: "Sarah Mitchell" },
    { threadId: threads[3].id, membershipId: parentMembership?.id, name: "Michael Johnson" },
  ]);

  await db.insert(messagesTable).values([
    { threadId: threads[0].id, senderMembershipId: parentMembership?.id, senderName: "Michael Johnson",  body: "Good morning Ms. Sarah. I wanted to check – Emma submitted her fractions worksheet on time?", createdAt: daysAgo(3) },
    { threadId: threads[0].id, senderMembershipId: sarahMembership?.id,  senderName: "Sarah Mitchell",   body: "Yes, Emma submitted it on time and scored 9/10. She is doing wonderfully!", createdAt: daysAgo(2) },
    { threadId: threads[0].id, senderMembershipId: parentMembership?.id, senderName: "Michael Johnson",  body: "That's great to hear! Thank you for the update.", createdAt: daysAgo(2) },
    { threadId: threads[1].id, senderMembershipId: null,                 senderName: "Anna Brown",       body: "Hello, I'd like to discuss arranging instalments for Liam's outstanding Oct & Nov fees.", createdAt: daysAgo(2) },
    { threadId: threads[1].id, senderMembershipId: ahmedMembership?.id,  senderName: "Ahmed Khan",       body: "Thank you for reaching out. Please come to the accounts office on any working day between 9-11 AM and we can arrange an installment plan.", createdAt: daysAgo(1) },
    { threadId: threads[2].id, senderMembershipId: null,                 senderName: "Carlos Martinez",  body: "Dear Ms. Priya, my son mentioned there was a minor chemical spill in the lab. Was anyone hurt?", createdAt: daysAgo(6) },
    { threadId: threads[2].id, senderMembershipId: priyaMembership?.id,  senderName: "Priya Sharma",     body: "Dear Mr. Martinez, I appreciate your concern. It was a very minor incident – a small amount of water spilled. All students are safe and the lab protocols were followed correctly.", createdAt: daysAgo(5) },
    { threadId: threads[3].id, senderMembershipId: parentMembership?.id, senderName: "Michael Johnson",  body: "Ms. Sarah, could you send me the detailed exam schedule for Emma? I want to help her prepare.", createdAt: daysAgo(9) },
    { threadId: threads[3].id, senderMembershipId: sarahMembership?.id,  senderName: "Sarah Mitchell",   body: "Of course! The date sheet has been published on the portal. Finals start Dec 18 for Math, Dec 20 for English, Dec 22 for Science. Happy to help with any subject.", createdAt: daysAgo(8) },
  ]);

  // ─── Circulars ───────────────────────────────────────────────────────────────
  console.log("Seeding circulars...");
  const circulars = await db.insert(circularsTable).values([
    { schoolId, referenceNo: "GH/CIR/2025/001", title: "Winter Break Announcement",               content: "Dear Parents and Students,\n\nThis is to inform all stakeholders that Greenwood High will observe Winter Break from December 21, 2025 to January 4, 2026. School will resume on January 5, 2026.\n\nWishing everyone a restful holiday.\n\nRegards,\nDr. Khalid Mehmood\nPrincipal",                                                          category: "general",  language: "english", audience: "all",     status: "published", createdBy: "Dr. Khalid Mehmood", circularDate: isoDate(daysAgo(15)) },
    { schoolId, referenceNo: "GH/CIR/2025/002", title: "Fee Submission Deadline – December 2025", content: "Dear Parents,\n\nKindly note that December 2025 fee must be submitted by December 10, 2025. A late fine of Rs 50 per day will be charged after the due date.\n\nFee can be paid via:\n- Cash at the accounts office\n- JazzCash / EasyPaisa\n- Bank transfer (details below)\n\nBank: HBL | Account: 1234567890123456\n\nAhmed Khan\nAccounts Officer",         category: "fee",     language: "english", audience: "parents", status: "published", createdBy: "Ahmed Khan", circularDate: isoDate(daysAgo(10)) },
    { schoolId, referenceNo: "GH/CIR/2025/003", title: "Final Exam Guidelines 2025",              content: "Dear Students,\n\nThe following guidelines must be followed during final examinations:\n\n1. Arrive 15 minutes before exam time\n2. Bring your student card\n3. No mobile phones allowed in examination hall\n4. Blue/black pens only – no pencils for theory\n5. Calculators permitted for Math only\n\nBest of luck!\nSarah Mitchell\nExam Coordinator",   category: "academic",language: "english", audience: "all",     status: "published", createdBy: "Sarah Mitchell", circularDate: isoDate(daysAgo(8)) },
    { schoolId, referenceNo: "GH/CIR/2025/004", title: "Annual Sports Day – Registration Open",   content: "Dear Students,\n\nRegistrations for Annual Sports Day (December 20, 2025) are now open. Events include:\n• 100m & 200m sprint\n• Long jump\n• Football\n• Cricket\n• Relay race\n\nInterested students must register with their class teacher by December 12.\n\nFatima Siddiqui\nSports Coordinator",                                                         category: "event",   language: "english", audience: "all",     status: "published", createdBy: "Fatima Siddiqui", circularDate: isoDate(daysAgo(5)) },
    { schoolId, referenceNo: "GH/CIR/2025/005", title: "Draft: Staff Meeting Agenda – Dec 2025", content: "Internal Staff Meeting\nDate: December 8, 2025\nTime: 3:00 PM – 4:30 PM\nVenue: Conference Room\n\nAgenda:\n1. Term 1 academic review\n2. Final exam logistics\n3. Staff increments – HR update\n4. Any other business",                                                                                                                                             category: "internal",language: "english", audience: "all",     status: "draft",     createdBy: "Dr. Khalid Mehmood", circularDate: isoDate(daysFromNow(2)) },
  ]).returning();

  await db.insert(circularAuditLogsTable).values([
    { schoolId, circularId: circulars[0].id, circularTitle: circulars[0].title, action: "CREATED",   performedBy: "Dr. Khalid Mehmood", details: "Circular created",                             createdAt: daysAgo(16) },
    { schoolId, circularId: circulars[0].id, circularTitle: circulars[0].title, action: "PUBLISHED",  performedBy: "Dr. Khalid Mehmood", details: "Circular published to all stakeholders",       createdAt: daysAgo(15) },
    { schoolId, circularId: circulars[1].id, circularTitle: circulars[1].title, action: "CREATED",   performedBy: "Ahmed Khan",          details: "Fee deadline circular created",                createdAt: daysAgo(11) },
    { schoolId, circularId: circulars[1].id, circularTitle: circulars[1].title, action: "PUBLISHED",  performedBy: "Ahmed Khan",          details: "Published to parents",                        createdAt: daysAgo(10) },
    { schoolId, circularId: circulars[2].id, circularTitle: circulars[2].title, action: "CREATED",   performedBy: "Sarah Mitchell",      details: "Exam guidelines circular drafted",            createdAt: daysAgo(9) },
    { schoolId, circularId: circulars[2].id, circularTitle: circulars[2].title, action: "PUBLISHED",  performedBy: "Sarah Mitchell",      details: "Published after principal approval",          createdAt: daysAgo(8) },
    { schoolId, circularId: circulars[4].id, circularTitle: circulars[4].title, action: "CREATED",   performedBy: "Dr. Khalid Mehmood", details: "Staff meeting agenda draft",                  createdAt: daysAgo(1) },
  ]);

  // ─── Fix platform owner's active school pointer ──────────────────────────────
  const platformOwners = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(ne(usersTable.isPlatformOwner, false));
  if (platformOwners.length > 0) {
    await db
      .update(usersTable)
      .set({ activeSchoolId: schoolId })
      .where(ne(usersTable.isPlatformOwner, false));
    console.log(`   Fixed active_school_id for ${platformOwners.length} platform owner(s) → ${schoolId}`);
  }

  console.log("\n✅ Full seed complete!");
  console.log(`   School:         Greenwood High`);
  console.log(`   Staff:          ${staff.length} (teachers + admin)`);
  console.log(`   Students:       ${students.length} (5 per class × 4 classes)`);
  console.log(`   Exams:          7 (mid-term + finals)`);
  console.log(`   Fee Invoices:   ${invoices.length} (3 months × all students + one-time)`);
  console.log(`   Accounting:     ${coa.length} COA entries, ${vouchers.length} vouchers`);
  console.log(`   Curriculum:     2 curriculum maps (Math + Science), chapters, topics, lesson plans`);
  console.log(`   Date Sheet:     7 exam entries`);
  console.log(`   Front Desk:     7 visitors, 6 inquiries, 5 complaints`);
  console.log(`   Payroll:        15 payroll records (3 months × 5 staff)`);
  console.log(`   Staff Assessment: 1 cycle, ${criteria.length} criteria, 5 assessments`);
  console.log(`   Recruitment:    ${jobPostings.length} job postings, ${applications.length} applications, 5 interviews`);
  console.log(`   PTM:            1 session, 7 slots, ${ptmMeetings.length} meetings`);
  console.log(`   Messages:       ${threads.length} threads, 9 messages`);
  console.log(`   Circulars:      ${circulars.length} (4 published, 1 draft)`);

  await pool.end();
}

main().catch(async (err) => {
  console.error(err);
  await pool.end();
  process.exit(1);
});
