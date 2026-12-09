---
phase: 05-record-shop-redesign
plan: "18"
subsystem: ui
tags: [security, allow-list, webgl, three, cleanup, regression-test]
status: complete
gap_closure: true

requires:
  - phase: 05-record-shop-redesign
    provides: isAppleArtworkTemplate in lib/artwork.ts, crate-scene.ts and the SleeveSession model
provides:
  - buildSleeveSession artwork read boundary (mzstatic allow-list) for every SleeveSession consumer (WR-03, T-05-40)
  - lib/disposer.ts LIFO cleanup registry (createDisposer, Disposer)
  - crate-scene build failure path that releases subscriptions, GPU resources, lamp shadow, observer and listeners (WR-02, T-05-41)
affects: [05-VERIFICATION]

actuals:
  tokens: 2400
  tasks: 2
  commits: 5
plan_head_before: 9b045032157f95c2cf5075957c089e35daccd89f
commits: 5
plan_head_after: f7901477b9fae7f481765310f028a45ba216296c

tech-stack:
  added: []
  patterns:
    - "Validate stored values once where a view model is built, not in each consumer"
    - "One Disposer per scene build: every acquired resource registers at acquisition time; run() on dispose() and on a build throw"

key-files:
  created:
    - lib/disposer.ts
    - lib/disposer.test.ts
  modified:
    - lib/sleeve-layout.ts
    - lib/sleeve-layout.test.ts
    - components/crate/TracklistPanel.tsx
    - components/crate/crate-scene.ts

key-decisions:
  - "A rejected artwork template becomes null in buildSleeveSession, so tileTreatment gives the existing missing/youtube fallback with no new UI path"
  - "Canvas listeners register through a small listen() helper that pairs each addEventListener with its removeEventListener cleanup"
  - "The disposed-flag cleanup is registered first so it runs last under LIFO; dispose() still sets disposed up front for its idempotency guard"

requirements-completed: [SC-2, SC-3, WR-03, WR-02]

coverage:
  - id: D1
    description: "Only mzstatic https templates with {w}/{h} reach any sleeve, crate texture, tracklist cover, gatefold or flying disc; others fall back like missing art"
    requirement: WR-03
    verification:
      - kind: unit
        ref: "lib/sleeve-layout.test.ts (allow-list cases)"
        status: pass
      - kind: other
        ref: "grep -o mzstatic.com .next/server/app/sessions.html | wc -l => 489"
        status: pass
    human_judgment: false
  - id: D2
    description: "Disposer registry: LIFO, idempotent, throw-tolerant, late add runs immediately"
    verification:
      - kind: unit
        ref: "lib/disposer.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "A crate scene that throws while being built releases everything it acquired before CrateView falls back to the grid"
    requirement: WR-02
    verification:
      - kind: other
        ref: "tsc --noEmit, scoped biome, npm run build; acceptance greps on crate-scene.ts"
        status: pass
    human_judgment: true
    rationale: "The scene needs a real WebGL context; leak-free repeated failure and the no-WebGL grid fallback stay on the 05-VERIFICATION.md real-device human item"

duration: 14min
completed: 2026-12-09
---

# Phase 5 Plan 18: Sleeve artwork allow-list and crate build cleanup Summary

**Artwork templates are allow-listed once in buildSleeveSession (all 489 real covers still flow), and a crate scene that throws mid-build now releases every subscription, GPU resource and listener through a new LIFO disposer.**

## Performance

- **Duration:** about 14 min
- **Tasks:** 2 (tracer + auto, both TDD)
- **Files modified:** 6 (2 created)

## Accomplishments

- WR-03 (sleeve half): `buildSleeveSession` maps `artwork` through `isAppleArtworkTemplate`. Foreign hosts, http, the `mzstatic.com@evil` userinfo trick and templates missing `{w}` or `{h}` become `null`; tileTreatment then gives "missing" (or "youtube"). Other session fields are unchanged. Together with 05-15 (deck read path) the read-time half of T-05-27 is closed.
- WR-02: `lib/disposer.ts` plus `crate-scene.ts` restructure. `buildScene` is now a try/catch wrapper over `assembleScene(renderer, opts, cleanup)`; the wrapper runs `cleanup.run()` and rethrows, `createCrateScene`'s existing catch still frees the renderer and context and CrateView still falls back to the grid. The module-level subscriber map no longer keeps closures from a failed build.
- `TracklistPanel` doc comment now names the real enforcement point.

## Task Commits

1. **Task 1: tampered artwork can't reach a sleeve (tracer)**
   - `63d327d` test (RED): allow-list cases, failed on `rejected: https://evil.example/{w}x{h}bb.jpg`
   - `9dd581b` fix (GREEN): mapping change plus doc comments
2. **Task 2: failed crate start leaves nothing running**
   - `571b639` test (RED): `Cannot find module './disposer'`
   - `489dd17` feat (GREEN): lib/disposer.ts
   - `f790147` fix: crate-scene wired to the disposer

**Plan metadata:** docs commit follows this file (docs: complete plan).

## Files Created/Modified

- `lib/sleeve-layout.ts` - read-time allow-list in the track mapping; `SleeveTrack.artwork` comment names the boundary
- `lib/sleeve-layout.test.ts` - allow-list cases
- `components/crate/TracklistPanel.tsx` - comment only
- `lib/disposer.ts` / `lib/disposer.test.ts` - registry and tests
- `components/crate/crate-scene.ts` - `buildScene`/`assembleScene` split; resources registered at acquisition; `dispose()` runs the same cleanup

## Decisions Made

See key-decisions. The `listen()` helper registers the eight canvas listeners; a reviewer grepping for `removeEventListener` will find one call inside it rather than eight.

## Deviations from Plan

None - plan executed exactly as written.

## Acceptance and Verification Results

- `npx tsx lib/sleeve-layout.test.ts`: red before the mapping change, green after. `npx tsx lib/disposer.test.ts`: red (missing module) then green.
- `grep -c isAppleArtworkTemplate lib/sleeve-layout.ts` = 2; `grep -c buildSleeveSession components/crate/TracklistPanel.tsx` = 1.
- Post-build `grep -o "mzstatic.com" .next/server/app/sessions.html | wc -l` = 489 (after Task 1 and again after Task 2).
- `grep -c unsubscribers crate-scene.ts` = 0; `createDisposer` = 2; wrapper `.run()` = 1; `^function assembleScene(` = 1.
- Plan-level: every `lib/*.test.ts` exits 0; `npx tsc --noEmit` clean; `npx biome check app components lib scripts db types` clean; `npm run build` exits 0.
- Spec-less probe fallback skipped: phase has no requirement IDs to probe.

## Issues Encountered

None.

## Known Stubs

None.

## Threat Flags

None. T-05-40 and T-05-41 mitigated as planned; no new surface.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

Real-device WebGL behaviour (repeated route round-trips without leaks, no-WebGL fallback) remains the human item in 05-VERIFICATION.md.

## Self-Check: PASSED

Files exist (lib/disposer.ts, lib/disposer.test.ts, plus the four modified files); commits 63d327d, 9dd581b, 571b639, 489dd17, f790147 are ancestors of HEAD.

---
*Phase: 05-record-shop-redesign*
*Completed: 2026-12-09*
