---
name: Result Intimation Card data dependencies
description: Why section/subject/group fields appear blank or show fallbacks on the result card
---

# Result Intimation Card (/school/result-cards)

Behavior rules (so blank/fallback values aren't mistaken for bugs):

- **Subtitle under the title** shows the term name only — never the session year. The session is displayed inside the student-info box, not the subtitle.
- **Group field is intentionally always blank.** The schema has no "group" concept. Never map `student.gender` into Group (gender ≠ group).
- **Class/Sec** appends the section only when the student has a section assigned. Students with no section show just the class name — assign a section to populate it.
- **Subject column** is driven by `grade.subjectId` (NOT `exam.subjectId`). New model: ONE exam (e.g. "1st Term") covers ALL subjects of a class; marks are entered per-subject (one subject at a time), each grade row carrying its own `subjectId`. The result card groups a student's grades by `grade.subjectId` and lists each subject as its own row, looked up from a school-wide subjectMap. Exams are now subject-agnostic — the exam-create form has no subject field and always writes `subjectId: null`. Marks-entry requires a subject before Load/Save.
- **Legacy combined grades**: a pre-existing grade with `subjectId = null` renders as the exam name (e.g. "1st Term") as a fallback. But once a student has ANY per-subject grade for that exam, the null-subject grade is suppressed (`examsWithSubjectGrades` set in class-result-cards) so it doesn't show as a stray extra row. Non-destructive transition — old null rows are hidden, not deleted.

**Why:** The original per-subject-exam model was replaced (user confirmed) with one-exam-covers-all-subjects. Render logic already handles populated per-subject data correctly; blank section/group are missing-data, not bugs.
