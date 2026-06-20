---
name: Result Intimation Card data dependencies
description: Why section/subject/group fields appear blank or show fallbacks on the result card
---

# Result Intimation Card (/school/result-cards)

Behavior rules (so blank/fallback values aren't mistaken for bugs):

- **Subtitle under the title** shows the term name only — never the session year. The session is displayed inside the student-info box, not the subtitle.
- **Group field is intentionally always blank.** The schema has no "group" concept. Never map `student.gender` into Group (gender ≠ group).
- **Class/Sec** appends the section only when the student has a section assigned. Students with no section show just the class name — assign a section to populate it.
- **Subject column** is driven by the exam→subject link. Exams can be per-subject or "general" (no subject). A general exam falls back to showing the exam name (e.g. "1st Term") in the Subject column. To list real subject rows, the school must create one exam per subject (or set the exam's subject). Grade rows mirror their exam's subject, so general exams have no per-subject marks either.

**Why:** These came up as user-reported "bugs" but were missing data on the test record (no section_id, general exam). The render logic already handles populated data correctly.
