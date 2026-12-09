---
phase: 05-record-shop-redesign
plan: "17"
subsystem: ui
tags: [react, nextjs, three, transition, timers, tdd]
status: complete
gap_closure: true

requires:
  - phase: 05-record-shop-redesign
    provides: CrateView, FlightOverlay, Gatefold, DeckClient, transition-mode
provides:
  - Pure id-bound flight lifecycle with one abandon timer (WR-01, SC-5)
  - One tested transition timing table shared by overlay, gatefold and deck (SC-5)
  - Crate remounted on a changed session set, model fixed per mount (WR-05)
affects: [05-VERIFICATION behavior_unverified_items (browser check stays human)]

actuals:
  tokens: 14000
  tasks: 3
  commits: 5
plan_head_before: 6fad9db5415dee06a3b3a516f05c9a3d3de367a6
commits: 5
plan_head_after: edca1f09305d45ea5a0d5ed1a80427a0de6b1e47

tech-stack:
  added: []
  patterns:
    - "Injected-timer controller tested with a fake clock (lib/flight-lifecycle.ts)"
    - "Mode factor table instead of per-mode timelines (lib/transition-mode.ts)"
    - "React key on the session set to remount a WebGL view on a fresh canvas"

key-files:
  created:
    - lib/flight-lifecycle.ts
    - lib/flight-lifecycle.test.ts
  modified:
    - lib/transition-mode.ts
    - lib/transition-mode.test.ts
    - components/crate/CrateView.tsx
    - components/transition/FlightOverlay.tsx
    - components/transition/Gatefold.tsx
    - components/deck/DeckClient.tsx
    - components/ArchiveClient.tsx

key-decisions:
  - "The ritual arms no abandon timer; only a started navigation does (D-04)"
  - "FlightOverlay keeps no timer; CrateView's lifecycle owns the only one"
  - "Snappy click-to-needle-down is 1470ms (max(330,390)+420+660), inside the 1.0-1.5s window"

requirements-completed: [SC-5, WR-01, WR-05]

duration: 14 min
completed: 2026-12-09
---

# Phase 5 Plan 17: Flight lifecycle, timing table and crate remount Summary

A pure, id-bound flight lifecycle replaces the two competing abandon timers, every transition duration comes from one tested table, and the crate remounts on a fresh canvas when its session set changes.

## Accomplishments

- `lib/flight-lifecycle.ts`: `createFlightLifecycle({ timers, abandonMs, onAbandon })` with `begin`, `navigationStarted`, `end`, `current`, `dispose`. At most one timer; every callback checks it still belongs to the current flight, so the WR-01 race (flight A's timer tearing down flight B) is a passing test. A ritual arms nothing until navigation starts.
- CrateView begins/ends flights through the lifecycle (lazy ref, disposed on unmount), stores `flight.id`, and binds Gatefold/FlightOverlay callbacks to it; Esc and abandon both clear the timer. FlightOverlay lost its own 5s timer and its abandon prop.
- `lib/transition-mode.ts`: `RITUAL_MS`, `MODE_FACTOR`, `REDUCED_FADE_MS`, `transitionTimings`, `needleDownMs`. Overlay, gatefold and deck read it; values are unchanged from the old inline constants.
- ArchiveClient keys `CrateView` on the sorted session numbers; CrateView builds its model once per mount via module-level `buildCrateModel`, so an identity-only change keeps the running scene (WR-05).

## TDD

- RED 1 (`475085a`): `lib/flight-lifecycle.test.ts` plus a no-behaviour skeleton of the module. Run: exits non-zero with `AssertionError: null !== 0` on the ritual `current()` check (the target assertion for the planned behaviour). The plan's literal "module does not exist" RED would be a bare import failure, which tdd.md classes as invalid, so the skeleton makes the failure an assertion. The project's pure tests are plain-assert scripts (not TAP), so `gsd_run check tdd-red-evidence` has no supported report format; semantic assessment: the target ran and failed on the planned assertion, not a syntax/import fault.
- GREEN 1 (`6d94a53`): lifecycle implemented, CrateView/FlightOverlay wired; test passes.
- RED 2 (`6b4667e`): timing assertions plus skeleton `transitionTimings`/`needleDownMs` returning zeros; fails with a deep-equal AssertionError (`cue: 0` vs `1100`).
- GREEN 2 (`ec0fcfb`): table implemented, overlay/gatefold/deck switched; passes.
- Task 3 is `type="auto"` without tdd (React key and state init), commit `edca1f0`.

## Task Commits

1. Task 1 (tracer): `475085a` (test), `6d94a53` (fix)
2. Task 2: `6b4667e` (test), `ec0fcfb` (feat)
3. Task 3: `edca1f0` (fix)

Tracer gate: Task 1's `<verify>` is automated-only and was re-run end-to-end after GREEN (lifecycle + transition-mode tests, tsc, biome) and passed before expanding; no `gate="blocking-human"`.

## Verification

- `npx tsx` over every `lib/*.test.ts`: all pass (including new flight-lifecycle and extended transition-mode).
- `npx tsc --noEmit`, `npx biome check app components lib scripts db types`, and `npm run build` (DATABASE_URL/BETTER_AUTH_SECRET as specified) exit 0.
- Acceptance greps: `onDone` 0, `setTimeout` in FlightOverlay 0, `abandonTimer` 0, `createFlightLifecycle` 2, `flight.id` 3, shared-constant `^const` greps 0, `transitionTimings` in overlay/gatefold/deck 2/2/2, `listen={track.listen}` 2, `key={crateKey}` 1, `useMemo` in CrateView 0, `buildCrateModel` 2.
- Browser check (ritual, Esc, snappy, reduced, record A with stalled route then record B on a production build) stays the human item in 05-VERIFICATION.md.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] RED made valid with a module skeleton**
- **Found during:** Task 1 and Task 2 RED
- **Issue:** A test importing a missing module/export fails with an import or TypeError, not an assertion for the planned behaviour (INVALID_RED).
- **Fix:** Committed a no-behaviour skeleton alongside each RED test so the failure is the planned assertion.
- **Files modified:** lib/flight-lifecycle.ts, lib/transition-mode.ts
- **Commits:** 475085a, 6b4667e

**Total deviations:** 1 (process only). **Impact:** none on shipped behaviour.

## Known Stubs

None.

## Threat Flags

None. T-05-37 (id-bound timers, covered by the WR-01 test case) and T-05-38 (keyed remount, fixed model) are mitigated as planned; no packages installed.

## Issues Encountered

None.

## Self-Check: PASSED

Files exist (lib/flight-lifecycle.ts, lib/flight-lifecycle.test.ts, edited components); commits 475085a, 6d94a53, 6b4667e, ec0fcfb, edca1f0 are ancestors of HEAD.
