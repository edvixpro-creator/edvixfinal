---
name: Campus logo save quirk
description: Uploaded logo files must be read from theme context on save, not the form field
---

# Campus Settings logo persistence

In `artifacts/school-saas/src/pages/school/campus-setting.tsx`, uploading a logo *file*
stores the data URL in the theme context (`themeLogoUrl` via `setLogoUrl`) and clears
`form.logoUrl` to `""`. The save mutation must send `themeLogoUrl || form.logoUrl || null`
for `logoUrl` — sending only `form.logoUrl` saves `null` and the uploaded logo is lost.

**Why:** anything reading the persisted school logo (e.g. roll number slips via
`me.activeSchoolLogoUrl`, sourced from DB `schools.logo_url`) shows blank if the upload
path doesn't persist.

**How to apply:** when touching the campus-settings save, keep the data-URL (uploaded)
logo flowing into the saved `logoUrl`. A typed Logo URL lives in `form.logoUrl`; an
uploaded file lives in `themeLogoUrl` as a `data:` URL.
