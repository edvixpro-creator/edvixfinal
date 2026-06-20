---
name: openapi.yaml hand-maintained — unlisted fields are silently stripped
description: Any req field a route reads via q.data/parsed.data MUST be declared in lib/api-spec/openapi.yaml or zod drops it (silent functional + security bug)
---

# OpenAPI spec is hand-maintained; orval generates strict zod

`lib/api-spec/openapi.yaml` is hand-edited (not generated from the routes). `pnpm --filter @workspace/api-spec run codegen` runs orval to produce `lib/api-zod/src/generated/api.ts` (zod) + the react client.

**Rule:** zod objects strip unknown keys. If an Express route reads `q.data.<field>` or `parsed.data.<field>`, that field MUST be declared in the openapi schema (query parameter for GET, request-body property for POST). Otherwise `safeParse` silently drops it and the route sees `undefined`.

**Why:** The `/grades` endpoints read `subjectId` from `q.data`/`parsed.data` for both per-subject roster filtering AND teacher authorization, but `subjectId` was never declared in `GetGradeRosterQueryParams` / `SaveGradesInput`. Result: per-subject marks entry silently collapsed to null-subject, and teacher authz (`teacherHandlesClass(..., subjectId)`) collapsed to class-level — a broken-access-control hole (Subject-A teacher could read/write Subject-B marks). TypeScript did NOT catch it (esbuild build skips strict typecheck; the property access just typed as error/any).

**How to apply:** When adding/auth-ing on a request field in any route, grep the field in `openapi.yaml` first. If absent, add it (GET → `parameters:` query entry; POST → schema `properties:`), run codegen, verify it appears in `lib/api-zod/src/generated/api.ts`, then rebuild the API. Don't trust that reading `q.data.x` works just because it compiles.
