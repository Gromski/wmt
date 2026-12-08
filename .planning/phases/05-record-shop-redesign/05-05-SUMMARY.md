---
phase: 05-record-shop-redesign
plan: "05"
subsystem: ui
tags: [three-js, webgl, crates, next-dynamic-import, sleeve-textures]

requires:
  - phase: 05-03
    provides: getSleeve()/subscribeSleeve()/sleeveFontsReady()/fontFamily() sleeve cache and SleeveSession (sleeve textures, shop fonts)
  - phase: 05-01
    provides: yearColors() for divider tabs and bodies, shop fonts as CSS variables
provides:
  - three 0.187.0 and @types/three 0.187.0 pinned exactly, imported only by components/crate/crate-scene.ts via a dynamic import
  - lib/crates.ts groupIntoCrates / latestPosition (pairs of years from the earliest year in the data, newest first, automatic 2027 crate)
  - components/crate/crate-scene.ts createCrateScene() with next / setCrate / dispose, arrow-key input, leak-free teardown (05-06 adds picking, pull-up, tracklist panel, remaining input)
  - components/crate/CrateView.tsx lazy client island with Pulling records loading text and onFallback routing
  - /sessions defaults to the 3D crate view on every device, with automatic grid fallback and notice
affects: [05-06, 05-07, crate, gatefold]

actuals:
  tokens: 7100
  tasks: 2
  commits: 3

tech-stack:
  added: [three@0.187.0, "@types/three@0.187.0"]
  patterns:
    - "three.js confined to one module reached only through import() inside useEffect; the three chunk is absent from the prerendered /sessions, /analytics and / HTML"
    - "Scene factory splits renderer creation (WebGL failure returns a no-op handle and onFail) from buildScene (any throw disposes and force-loses the context before rethrowing)"
    - "Every geometry, material and texture goes through a tracking set so dispose() frees them all; disposed/failed flags guard async callbacks and the context-lost handler"
    - "Canvas-drawn textures (wood, divider tab and body) are drawn at creation and repainted once fonts are ready"

key-files:
  created:
    - lib/crates.ts
    - lib/crates.test.ts
    - components/crate/crate-scene.ts
    - components/crate/CrateView.tsx
  modified:
    - components/ArchiveClient.tsx
    - package.json
    - package-lock.json

key-decisions:
  - "A non-empty search query shows the matches on the flat grid and clearing it restores the crate (UI-SPEC), so the scene is not rebuilt on every keystroke"
  - "Crate x positions are centred on the crate count ((ci - (n-1)/2) * 2.85), which equals the sketch for three crates and still centres a fourth"
  - "Arrow mapping follows the sketch: ArrowDown flicks deeper (older), ArrowUp back, ArrowLeft/Right change crate"
  - "role=group with aria-label on the focusable canvas follows UI-SPEC; the two biome a11y rules that dislike it are suppressed with reasons rather than weakening the spec"

requirements-completed: [SC-3]

coverage:
  - id: D1
    description: "Crate grouping: real counts give three crates (2021 – 22, 2023 – 24, 2025 – 26) of 14/11/8 records, newest year and session first, opening position behind the newest divider, automatic 2027 crate, single-year and empty datasets"
    requirement: SC-3
    verification:
      - kind: unit
        ref: "npx tsx lib/crates.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "three pinned to 0.187.0, imported only by crate-scene.ts and absent from the /sessions, /analytics and / prerendered HTML; typecheck, scoped biome and production build pass"
    requirement: SC-3
    verification:
      - kind: other
        ref: "version check on node_modules; grep from-three guard == 0; npm run typecheck; npx biome check app components lib scripts db; DATABASE_URL=file:data/archive.db BETTER_AUTH_SECRET=local-build-check npm run build; grep chunk id in .next/server/app/*.html == 0"
        status: pass
    human_judgment: false
  - id: D3
    description: "The crate renders real sleeves on three wooden crates with year dividers, arrow keys flick and change crate, 20 client-side navigations away and back leave no WebGL warnings (production and StrictMode dev), no-WebGL lands on the grid with the notice"
    requirement: SC-3
    verification:
      - kind: other
        ref: "headless Chrome (swiftshader) screenshots at 1280 and 375 wide, CDP key events and 20x /sessions <-> /analytics round trips against next start and the dev server; --disable-3d-apis screenshot shows the grid and the notice"
        status: pass
    human_judgment: true
    rationale: "Headless software GL cannot judge feel (ease timing, lamp sweep), reduced-motion behaviour, real-device touch scrolling around the canvas or a physical-GPU context limit; the crate look matches the sketch but visual sign-off is left for /gsd-verify-work"

duration: 25min
completed: 2026-12-08
status: complete
plan_head_before: 2dd52175cde2565cb0b635f0c1aaa55f59899d93
plan_head_after: 7d682ae4450a8edaa2b08751c321305234eb6ec4
---

# Phase 5 Plan 05: Three-crate 3D dig Summary

**/sessions now opens on a three.js dig through three two-year crates with year dividers, each record wearing its cached mosaic sleeve, with the lazy three 0.187.0 chunk confined to one module and an automatic grid fallback for any WebGL or chunk failure**

## Performance

- **Duration:** ~25 min (start time not captured at launch; approximate)
- **Completed:** 2026-12-08
- **Tasks:** 2 (1 tracer, 1 TDD)
- **Files:** 7 (4 created, 3 modified)

## Accomplishments

- `three@0.187.0` and `@types/three@0.187.0` installed exactly (`--save-exact`), only the two packages from the RESEARCH Package Legitimacy Audit; no other package was added or substituted.
- `lib/crates.ts`: crates by `floor((year - minYear) / 2)`, oldest to newest left to right, newest year then newest session first inside each, labels "2021 – 22" / "2027", `latestPosition()` opens at item 1 of the last crate. Tested against the real year counts (14 / 11 / 8) and the 2027 case.
- `components/crate/crate-scene.ts` (the only `three` import): sketch 003 ported on the 0.187 API: ACES tone mapping, shadowed spotlight that follows the active crate, hemisphere fill, canvas wood textures with the stencilled label, `BoxGeometry(2.2, 2.2, 0.035)` records on pivots with the sleeve canvas as a `CanvasTexture` re-flagged through `subscribeSleeve`, year dividers (body + alternating tab) in the year colours with Archivo from the CSS variable, lean/ease per `crate-browsing-3d.md`, `ResizeObserver`, `setAnimationLoop`, `webglcontextlost` routing, direct snaps under reduced motion.
- `components/crate/CrateView.tsx`: lazy `import("./crate-scene")` in the mount effect, `disposed` guard, a scene finished after unmount is disposed at once, chunk/renderer failure and context loss call `onFallback` at most once, "Pulling records…" until the first frame, canvas height `min(72vh, calc(100svh - 220px))` with `touch-action: none`.
- `ArchiveClient`: `"crate"` is the default `?view=` (whitelisted, T-05-13), a Crates button, automatic switch to `grid` with the UI-SPEC notice on fallback, notice cleared when the visitor picks a view.
- Browser check (headless Chrome, software WebGL): the crate opens on crate 3 with the 2026 divider leaning forward and WMT 033 selected, real covers on every sleeve, three labelled crates visible, ArrowDown x4 steps through into the 2025 divider, ArrowLeft eases the camera to crate 2; 375px viewport works; with `--disable-3d-apis` the grid and notice appear; 20 client-side round trips /sessions <-> /analytics against both `next start` and the StrictMode dev server leave one canvas and no WebGL warnings. The three chunk id appears in no prerendered HTML.

## Task Commits

1. **Task 1: Three crates you can flick through, as the default /sessions view (tracer)** - `552a3cd` (feat)
2. **Task 2: Crate grouping tests and a leak-free crate lifecycle**
   - Tests: `f485594` (test)
   - Hardening and view-toggle wrap: `7d682ae` (fix)

**Plan metadata:** docs commit follows this summary.

## Tracer gate

`type="tracer"` with an automated-only `<verify>` and `HUMAN_VERIFY_MODE=end-of-phase`: typecheck, scoped biome and the production build were re-run after the commit and passed, so expansion proceeded with no checkpoint (`Tracer verified end-to-end — expanding`).

## TDD Gate Compliance

`lib/crates.test.ts` passed on its first run: the tracer (Task 1) had already written `lib/crates.ts` whole, so the test commit `f485594` is unexpected-green by construction, not a wrong test (same pattern as 05-03's pure modules). The suite is a plain `node:assert` harness (repo convention), `workflow.tdd_mode` is off, and `gsd_run check tdd-red-evidence` is not applicable. The lifecycle half of Task 2 is behaviour only a browser can observe and was verified there.

## Files Created/Modified

- `lib/crates.ts` - `Crate`, `CrateItem`, `groupIntoCrates`, `latestPosition`
- `lib/crates.test.ts` - grouping specification harness
- `components/crate/crate-scene.ts` - the only three.js module; scene, input, lifecycle
- `components/crate/CrateView.tsx` - lazy client island with fallback and loading text
- `components/ArchiveClient.tsx` - crate view (default), search-to-grid, fallback notice, Crates button
- `package.json`, `package-lock.json` - three and @types/three pinned

## Decisions Made

See `key-decisions` in the frontmatter.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Version check and verify chain adjusted**
- **Found during:** Task 1 verify
- **Issue:** The plan's `require('three/package.json')` throws `ERR_PACKAGE_PATH_NOT_EXPORTED` (three's `exports` map has no `./package.json`); `npm run lint` (`biome check .`) fails on the 244 pre-existing errors in `.planning/sketches/**` and `.claude/skills/sketch-findings-*/sources/**` (deferred-items.md); a bare `npm run build` needs `DATABASE_URL`/`BETTER_AUTH_SECRET`.
- **Fix:** Read the versions with `fs.readFileSync` (both 0.187.0), used `npx biome check app components lib scripts db`, and `DATABASE_URL=file:data/archive.db BETTER_AUTH_SECRET=local-build-check npm run build`. biome.json untouched.

**2. [Rule 2 - Missing critical functionality] Search no longer rebuilds the scene per keystroke**
- **Found during:** Task 1 (CrateView takes `filtered`)
- **Issue:** typing in the search box changes `filtered`, which would rebuild a WebGL scene on every keystroke, and UI-SPEC says a query while in `crate` shows the matches on the grid.
- **Fix:** `ArchiveClient` derives the effective view: `crate` plus a non-empty query renders the grid; clearing restores the crate.
- **Files modified:** components/ArchiveClient.tsx
- **Committed in:** 552a3cd

**3. [Rule 3 - Blocking] Biome a11y rules vs the UI-SPEC canvas role**
- **Found during:** Task 1 lint
- **Issue:** `role="group"` on the focusable `<canvas>` (UI-SPEC) trips `noInteractiveElementToNoninteractiveRole` and `useSemanticElements`.
- **Fix:** Kept the spec'd role and added two scoped `biome-ignore` comments with reasons.
- **Files modified:** components/crate/CrateView.tsx
- **Committed in:** 552a3cd

**4. [Rule 1 - Bug] View toggle overflowed at narrow widths**
- **Found during:** 375px screenshot
- **Issue:** the fourth button pushed "Timeline" past the right edge.
- **Fix:** `flex-wrap` on the toggle container.
- **Committed in:** 7d682ae

### Other notes

- Added an optional `onReady` option to `createCrateScene` (not in the plan's option list) so CrateView can hide "Pulling records…" after the first frame.
- three 0.187 needed no API changes from the 0.180 sketch (named imports, `setAnimationLoop`, `SpotLight`, `CanvasTexture`, `ShadowMaterial` unchanged); no deprecation warnings in the console.
- The lockfile diff also dropped `"dev": true` from 75 existing entries (npm re-derived the flags while adding the two packages); no versions changed.
- The plan's key_link pattern mentions `getSleeve`; the scene also imports `fontFamily` and `sleeveFontsReady` from the same cache module.

---

**Total deviations:** 4 auto-fixed (1 bug, 1 missing-critical, 2 blocking)
**Impact on plan:** none on scope; all in service of the plan's must-haves.

## Issues Encountered

- A dev server owned by the user was already running on port 3000, so the StrictMode lifecycle check ran against it (read-only) rather than a second dev server.
- Pull-up, picking, the info card, tracklist panel, year chips, wheel/drag/swipe and the screen-reader live region are not in this plan (05-06). Keyboard focus ring on the canvas is the existing `ring` token.
- At the unvalidated edge: the page opens on crate 3 correctly, but a first 2027 session fails `next build` through `yearColors(2027)` until a 2027 colour is chosen (05-01 decision, unchanged); the crate grouping itself handles it.

## Known Stubs

None.

## Threat Flags

None beyond the plan's register. T-05-12: one renderer per mount, `dispose()` stops the loop, frees every tracked geometry/material/texture, removes listeners, disposes the renderer and force-loses the context (idempotent; context loss routes to the grid once). T-05-13: `isView()` whitelist now covers crate/grid/table/timeline with `crate` as the fallback. T-05-SC: only `three` and `@types/three` at 0.187.0 installed.

## Next Phase Readiness

05-06 can add `pull`/`putBack`/`jumpToYear`/`toLatest`, picking (meshes already carry `userData { ci, k }`), the info card, tracklist panel, wheel/drag/swipe input and the screen-reader chrome on top of `createCrateScene`'s `onChange` state. Human-check items for `/gsd-verify-work`: reduce-motion snaps and no lamp sweep, 375px page scroll outside the canvas on a real phone, no "Too many active WebGL contexts" on real hardware, and the crate at 33+ sessions (backstop: re-check depth when a 4th crate appears).

## Self-Check: PASSED

- Files exist: lib/crates.ts, lib/crates.test.ts, components/crate/crate-scene.ts, components/crate/CrateView.tsx, components/ArchiveClient.tsx.
- Commits 552a3cd, f485594, 7d682ae present on main.
- Acceptance greps all pass (three 0.187.0 in package.json, "crate" in ArchiveClient, `from "three"` in crate-scene, no other three importer, forceContextLoss, notice copy, 2027 in the test); every `lib/*.test.ts` suite passes; typecheck, scoped biome and the production build pass.

---
*Phase: 05-record-shop-redesign*
*Completed: 2026-12-08*
