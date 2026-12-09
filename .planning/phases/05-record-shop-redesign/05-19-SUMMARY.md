---
phase: 05-record-shop-redesign
plan: "19"
subsystem: api
tags: [security, validation, cache-control, analytics, decade-axis, regression-test]
status: complete
gap_closure: true

requires:
  - phase: 05-record-shop-redesign
    provides: StaffFacts.decadeCounts and the shared decade strip on /analytics
provides:
  - parseImportBody pure body parser (WR-07, T-05-42, T-05-43)
  - POST /api/import guarded body read with clear 400s
  - GET /api/apple-token with Cache-Control no-store and a fixed 500 message (IN-02, T-05-44)
  - decadeAxis data-driven decade axis for the staff wall (WR-04)
  - deferred disposition for IN-01, IN-03, IN-04, IN-05
affects: [05-VERIFICATION]

actuals:
  tokens: 4200
  tasks: 3
  commits: 5
plan_head_before: 57230047a0e869e3814be758c920669f3785015f
commits: 5
plan_head_after: ad5f36b7948d17979fc70a8b8b698e45f4eda50c

tech-stack:
  added: []
  patterns:
    - "Pure body parser returns a { ok } result; the route maps !ok to a 400 after the auth gates"
    - "Derive axis bounds from the data with a floor and ceiling default so today's output is unchanged"

key-files:
  created:
    - lib/import-body.ts
    - lib/import-body.test.ts
  modified:
    - app/api/import/route.ts
    - app/api/apple-token/route.ts
    - lib/staff-card.ts
    - lib/staff-card.test.ts
    - app/analytics/page.tsx
    - .planning/phases/05-record-shop-redesign/05-REVIEW-DISPOSITION.md
    - .planning/phases/05-record-shop-redesign/deferred-items.md

key-decisions:
  - "The existing 'Missing musicUserToken' string is kept verbatim because ImportTriggerCard shows body.error for any non-401/403 status"
  - "Token validation is printable ASCII 0x21-0x7E, max 8192, so CR/LF, spaces, controls and non-ASCII never reach the Music-User-Token header"
  - "WR-04 fixed by extending the axis downwards (no 'earlier' bucket) because each strip column is a labelled decade"

requirements-completed: [SC-6, WR-07, WR-04, IN-02]

coverage:
  - id: D1
    description: "Malformed or empty body, missing/non-string token, and header-unsafe or oversize token each get a 400 with a specific message; auth gates still run first"
    requirement: WR-07
    verification:
      - kind: unit
        ref: "lib/import-body.test.ts"
        status: pass
      - kind: other
        ref: "awk range check: role !== admin precedes parseImportBody(raw); request.json() count 0"
        status: pass
    human_judgment: false
  - id: D2
    description: "apple-token response is no-store and its 500 body is a fixed string with detail logged server-side"
    requirement: IN-02
    verification:
      - kind: other
        ref: "grep no-store = 1, err.message = 0; tsc, scoped biome, npm run build"
        status: pass
    human_judgment: false
  - id: D3
    description: "Decade axis extends to cover every pick's decade; today's data (1940 to 2026) keeps 1940s to 2020s"
    requirement: WR-04
    verification:
      - kind: unit
        ref: "lib/staff-card.test.ts (decadeAxis cases)"
        status: pass
      - kind: other
        ref: "sqlite3 min/max release_year = 1940/2026, so the axis is unchanged"
        status: pass
    human_judgment: true
    rationale: "The wall visual check stays a human item in 05-VERIFICATION.md; strips should look identical today"

duration: 12min
completed: 2026-12-09
---

# Phase 5 Plan 19: Import body guard, token route hardening and data-driven decade axis Summary

**A malformed `/api/import` call is now a clear 400 with a header-safe token check, `/api/apple-token` is no-store with a fixed error, and the /analytics decade strips run from the data's earliest decade instead of a hard-coded 1940.**

## Performance

- **Duration:** about 12 min
- **Tasks:** 3 (tracer, auto TDD, auto docs)
- **Files modified:** 9 (2 created)

## Accomplishments

- WR-07: `lib/import-body.ts` `parseImportBody(raw)` gives `Invalid JSON`, `Missing musicUserToken` and `Invalid musicUserToken`. The route reads the body as text in a try/catch after the unchanged 401 and 403 gates, then maps `!ok` to a 400. The success path is untouched.
- IN-02: `/api/apple-token` returns the JWT with `Cache-Control: no-store`; the 500 body is a fixed `Token generation failed` and the detail goes to `console.error("[apple-token] ...")`.
- WR-04: `decadeAxis(releaseYears, floor = 1940, ceiling = 2020)` replaces the hard-coded loop in `app/analytics/page.tsx`. Keys follow the `decadeCounts` rule, so a pre-1940 pick is drawn and counted in the strip aria-label. Today's data spans 1940 to 2026, so the axis is the same nine decades.
- Disposition: IN-01, IN-03, IN-04, IN-05 recorded as deferred with reasons, frontmatter `open: 10`; `deferred-items.md` has a 05-19 section with revisit triggers. CR, WR and IN-02 rows deliberately left `open` as planned (fixing plans record their fixes; 05-17 still runs).

## TDD Evidence

- **RED (Task 1):** `npx tsx lib/import-body.test.ts` failed with `Cannot find module './import-body'` (this repo's runner-less harness has no assertion-level reporter; the plan itself specifies running red before the module exists). Semantic assessment: the target file executed and failed only because the planned module was absent, not from a syntax or fixture fault. The machine classifier (`check tdd-red-evidence`) does not support this plain-assert format, so it was not run.
- **RED (Task 2):** `npx tsx lib/staff-card.test.ts` passed all existing assertions, then threw `TypeError: ... decadeAxis is not a function` at the first new assertion. Semantic assessment: the target assertion block was reached and failed for the intended reason.
- **GREEN:** both tests exit 0 after implementation. No REFACTOR commits were needed.

## Task Commits

1. **Task 1: import body guard and token route (tracer)**
   - `b4f03b0` test (RED): parser specification
   - `6183869` fix (GREEN): `lib/import-body.ts`, guarded route, no-store token route
2. **Task 2: data-driven decade axis**
   - `550acf4` test (RED): decadeAxis cases
   - `0c55a18` fix (GREEN): `decadeAxis` and page swap
3. **Task 3: deferred Info findings**
   - `ad5f36b` docs: disposition and deferred-items

**Plan metadata:** docs commit follows this file (docs: complete plan).

## Files Created/Modified

- `lib/import-body.ts` / `lib/import-body.test.ts` - pure parser and its cases
- `app/api/import/route.ts` - guarded body read via `parseImportBody`
- `app/api/apple-token/route.ts` - no-store header, fixed 500, server-side log
- `lib/staff-card.ts` / `lib/staff-card.test.ts` - `decadeAxis` and cases
- `app/analytics/page.tsx` - `const decades = decadeAxis(...)`
- `05-REVIEW-DISPOSITION.md`, `deferred-items.md` - deferred Info findings

## Decisions Made

See key-decisions. The tracer gate (re-run of the automated verify after Task 1: import-body test, tsc, scoped biome) passed before expanding to Task 2.

## Deviations from Plan

None - plan executed exactly as written. Biome reformatted one line in `apple-token/route.ts` (formatting only).

## Acceptance and Verification Results

- `request.json()` count in the import route = 0; `parseImportBody` count = 2; the admin gate precedes `parseImportBody(raw)` (awk range count = 1).
- `no-store` count in apple-token = 1; `err.message` = 0.
- `grep -c decadeAxis app/analytics/page.tsx` = 2; `1940; d <=` = 0.
- Disposition: `disposition: deferred` = 4, `| deferred |` = 4, `^open: 10` = 1; `IN-0` in deferred-items.md = 5; `From 05-01` = 1.
- Plan-level: every `lib/*.test.ts` exits 0; `npx tsc --noEmit` clean; `npx biome check app components lib scripts db types` clean; `npm run build` exits 0.
- Spec-less probe fallback skipped: phase has no requirement IDs to probe.

## Issues Encountered

None.

## Known Stubs

None.

## Threat Flags

None. T-05-42, T-05-43 and T-05-44 mitigated as planned; no new surface.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

The /analytics wall visual check stays a human item in 05-VERIFICATION.md. 05-17 (WR-01, WR-05) still runs; the disposition rows for the fixed CR/WR findings stay `open` until the next code-review reconciliation.

## Self-Check: PASSED

Files exist (lib/import-body.ts, lib/import-body.test.ts, and the modified files); commits b4f03b0, 6183869, 550acf4, 0c55a18, ad5f36b are ancestors of HEAD.

---
*Phase: 05-record-shop-redesign*
*Completed: 2026-12-09*
