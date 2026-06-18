---
name: Dashboard widget module keys
description: Fine-grained per-widget module toggle keys for the school admin dashboard
---

## Rule
Each dashboard widget has its own module key. The old coarse keys (`summary_stats`, `fee_summary`, `attendance_ring`, `exam_timeline`) are replaced by 22 individual keys.

**Why:** Platform owner requested per-widget toggles — e.g. hide "Fee Bad Debts" independently from "Fee Total Amount".

## Key inventory (admin role, dashboard widgets)

### Student & Staff Stats
- `stat_active_students`, `stat_active_staff`, `stat_families`, `stat_transporters`

### Daily Stats
- `stat_today_fee`, `stat_today_expenses`, `stat_new_admissions`, `stat_withdrawals`

### Fee Statistics (cards)
- `fee_total_amount`, `fee_bad_debts`, `fee_received`, `fee_defaulters_count`

### Fee Charts
- `fee_defaulters_chart`, `fee_breakdown_chart`

### Other panels
- `payroll_overview`, `attendance_student`, `attendance_staff`
- `syllabus_completion`, `upcoming_ptms`
- `quick_actions`, `staff_assessment`, `recent_announcements`

## Files that must stay in sync
1. `artifacts/api-server/src/routes/modules.ts` — `MODULE_DEFAULTS.admin` (backend truth; triggers rebuild)
2. `artifacts/school-saas/src/contexts/module-visibility-context.tsx` — `MODULE_DEFAULTS.admin` (frontend fallback)
3. `artifacts/school-saas/src/pages/admin/school-modules.tsx` — `ADMIN_WIDGET_KEYS` Set + `MODULE_LABELS` map
4. `artifacts/school-saas/src/pages/school/dashboard.tsx` — `isEnabled("admin", key)` per widget

## Dashboard.tsx patterns
- Individual stat cards use an IIFE pattern: `{(() => { const cards = [...].filter(Boolean); return cards.length > 0 ? <div>...</div> : null; })()}`
- Section-level panels use simple `&&`: `{isEnabled("admin", "attendance_student") && <SectionCard ...>}`
- Syllabus+PTMs section uses OR guard: `{(isEnabled("admin","syllabus_completion") || isEnabled("admin","upcoming_ptms")) && <div className="grid">...}</div>}`
- Each child in that grid also has its own `{isEnabled(...) && <motion.div>...</motion.div>}`

**How to apply:** Any new dashboard widget needs a key in all 4 files above plus an `isEnabled` check in dashboard.tsx. API rebuild required after modules.ts change.
