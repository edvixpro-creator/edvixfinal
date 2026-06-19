---
name: Mobile Portal Architecture
description: Expo mobile app portal structure for Teacher, Parent, and Student roles — tabs, colors, API endpoints, and shared components.
---

# Mobile Portal Architecture

## Three portals, three color themes

| Portal  | Color    | Hex       | Tabs (5) |
|---------|----------|-----------|----------|
| Teacher | Purple   | `#7C3AED` | Dashboard, Attendance, Homework, Students, Profile |
| Parent  | Violet   | `#8B5CF6` | Home, Attendance, Fees, Academics, Profile |
| Student | Amber    | `#F59E0B` | Home, Attendance, Academics, Timetable, Profile |

## Parent portal — ChildContext

- `contexts/ChildContext.tsx` exports `ChildProvider` + `useChild()` hook
- `components/ChildSwitcher.tsx` — shared horizontal pill switcher (hidden when ≤1 child)
- `_layout.tsx` wraps everything in `<ChildProvider>` so context persists across tabs
- Dashboard (index.tsx) fetches `GET /students` and seeds `setChildList` on mount
- All other tabs read `activeChild` from context; queries enabled only when `activeChild` exists

## Student portal API endpoints (routes/portals.ts)

- `GET /student/attendance` — all records for logged-in student (uses ctx.studentId)
- `GET /student/grades` — grades joined with exam + subject names (marks, maxMarks, grade letter)
- `GET /student/timetable` — timetable rows with dayOfWeek, startTime, endTime, subjectName, teacherName

## Key patterns

- All portals use `useQuery` with `retry: false` for graceful degradation on missing endpoints
- Month navigation: local `year`/`month` state, filter records in `useMemo` by date prefix
- Calendar heatmap: `calendarCells` array (nulls for empty slots before first day)
- STATUS_COLOR map: present=#10B981, absent=#EF4444, late=#F59E0B, leave=#6366F1
- `isNowInSlot(start, end)` helper in timetable to highlight current class
- Timetable assigns subject colors from a rotating 8-color palette via `subjectColorMap` useMemo

**Why:** Each portal needs independent UI logic but shared infrastructure (ChildContext, ChildSwitcher). The portals.ts routes handle student/parent role filtering via ctx.studentId / ctx.guardianId set from JWT.
