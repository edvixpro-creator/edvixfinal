---
name: Date-sheet datesheet grouping
description: How the date-sheet page presents "datesheets" when there is no parent datesheet table.
---

# Date-sheet "datesheet" grouping

There is **no parent datesheet table** — `dateSheetEntriesTable` rows are flat, one per
subject/paper. A "datesheet" is a *client-side grouping* of entries that share the same
`examName` (the title, e.g. "1st Term"). The default "Datesheets" tab on the date-sheet
page groups by `examName` into one row each; "Create Datesheet" stamps every generated
paper with the same `examName`.

**Why:** the user explicitly rejected the flat one-row-per-subject view and wants one row
per datesheet matching their screenshot. A title-based grouping matches how schools think
of a datesheet ("Mid Term") without a schema migration they didn't ask for.

**How to apply:**
- Grouping/identity key is `examName`. Two datesheets with the *identical* title will merge
  into one row and delete together — keep titles unique, or introduce a persisted
  `datesheetId` if real collisions become a problem.
- Group delete loops over entries with `Promise.allSettled` (never abort-on-first-failure),
  always calls `invalidate()`, pushes successfully-deleted entries to `deletedStack` (the
  session-only undo), and toasts exact success/failure counts.
- "Exam Schedule" drill-in just sets `search = examName` and switches to the Schedule tab
  (the `filtered` memo matches `examName` via `includes`).
- "ALL" classes label is a heuristic: `classIds.size >= classes.length`.
- Date serialization for generated papers must use local `getFullYear/Month/Date`, NOT
  `toISOString()` (which shifts the day in non-UTC timezones).
