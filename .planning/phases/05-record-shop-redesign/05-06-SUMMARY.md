---
phase: 05-record-shop-redesign
plan: "06"
subsystem: ui
tags: [three-js, crates, picking, tracklist-panel, a11y, wheel, pointer-events]

requires:
  - phase: 05-05
    provides: createCrateScene with next/setCrate/dispose, lazy CrateView island, grid fallback, leak-free teardown
  - phase: 05-03
    provides: SleeveSession (tracks, pickOrder, dateLabel), positionLabel
  - phase: 05-02
    provides: artworkUrl / ARTWORK_SIZES.row
  - phase: 05-01
    provides: yearColors, printInk
provides:
  - crate-scene picking (Raycaster on records and divider body/tab), pull()/putBack() with the straight-up lift and camera tilt, jumpToYear()/toLatest()
  - non-passive wheel listener on the canvas, pointer-captured drag and swipe (mouse, pen, touch), Enter/Esc/click input
  - TracklistPanel (slide-in tracklist with per-track covers and Open this record)
  - CrateChrome (skip link, arrow buttons, year chips, Latest, info card, polite live region)
  - lib/crate-labels.ts pure wording helpers with tests
affects: [05-07, 05-08, crate, gatefold]

actuals:
  tokens: 8700
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns:
    - "All scene input funnels through one select(ci, k) that releases a pulled record first; every listener (click, wheel, pointer*, keydown) is removed and pointer capture released in dispose()"
    - "Panel keeps the last pulled session's contents so it slides out with its tracklist; contents never change while it is closed"
    - "Chrome overlays are absolutely positioned inside the canvas container; nav scrolls horizontally under 640px so the arrow buttons stay reachable"

key-files:
  created:
    - components/crate/TracklistPanel.tsx
    - components/crate/CrateChrome.tsx
    - lib/crate-labels.ts
    - lib/crate-labels.test.ts
  modified:
    - components/crate/crate-scene.ts
    - components/crate/CrateView.tsx

key-decisions:
  - "Enter and a click on the selected record pull it up; on a divider both step into that year; clicking the pulled record puts it back"
  - "Info card counts records only ('3 of 11 in this crate'), not dividers, so the number matches what a visitor sees"
  - "Route prefetch is debounced 200 ms so a rapid flick does not prefetch every record it passes"
  - "Year chip groups use <fieldset aria-label> (biome useSemanticElements) with the border and padding reset"

requirements-completed: [SC-3]

coverage:
  - id: D1
    description: "Picking, pull-up, tracklist panel and Open this record: Enter and click pull the selected record straight up, the panel lists all 16 tracks with covers, Open this record navigates to /sessions/33, Esc puts it back"
    requirement: SC-3
    verification:
      - kind: other
        ref: "npm run typecheck; npx biome check app components lib scripts db; DATABASE_URL=file:data/archive.db BETTER_AUTH_SECRET=local-build-check npm run build; headless Chrome CDP run against next start (Enter -> panel aria-hidden=false with 16 li / 15 img, Escape -> hidden, click Open this record -> /sessions/33)"
        status: pass
    human_judgment: true
    rationale: "Headless software GL cannot judge the feel of the pull-up ease or the 240ms slide; visual sign-off is left for /gsd-verify-work"
  - id: D2
    description: "Every input works: wheel flicks and does not scroll the page, vertical drag flicks, horizontal swipe changes crate (mouse and touch emulation), year chips jump, Latest returns to WMT 033, arrow buttons change crate"
    requirement: SC-3
    verification:
      - kind: other
        ref: "CDP mouseWheel (scrollY stayed 0), mouse drag, touch drag and swipe at 375px, chip clicks, Back to latest; live region text asserted at each step"
        status: pass
    human_judgment: true
    rationale: "Real-device touch scrolling around the canvas and trackpad inertia need a physical device"
  - id: D3
    description: "Screen-reader support: focusable group labelled Record crates, polite live region announcing the selection and the pulled state, Skip to the shelf view link first in the crate, '1 session' singular, 44px nav hit regions"
    requirement: SC-3
    verification:
      - kind: unit
        ref: "npx tsx lib/crate-labels.test.ts"
        status: pass
    human_judgment: true
    rationale: "VoiceOver output and tab order across the whole page need a screen reader pass; the live-region strings are unit-tested but not heard"

duration: 30min
completed: 2026-12-08
status: complete
plan_head_before: 1a445881b845ecc866053ad5d59dca01fdc0cf56
plan_head_after: 96403b0ee05cba7cddb59f275fa370c778e3aa31
---

# Phase 5 Plan 06: Pull a record up and dig with every input Summary

**The crate now lets a visitor pull a record straight up out of its crate, read its full tracklist with covers and open the session, by mouse, touch, wheel or keyboard, with a skip link, year chips, Latest, info card and polite live region making it screen-reader usable**

## Performance

- **Duration:** ~30 min (start time not captured at launch; approximate)
- **Completed:** 2026-12-08
- **Tasks:** 2 (1 tracer, 1 auto)
- **Files:** 6 (4 created, 2 modified)

## Accomplishments

- `crate-scene.ts`: Raycaster picking over record meshes and divider body/tab (`userData { ci, k }`); click selects, click on the selected record pulls it up, click in another crate moves there, Enter pulls up (on a divider steps into that year), Esc puts back. Pull-up uses the crate-browsing-3d.md values (`y = 1.1 + lift * 1.9`, `z = lift * 0.25`, `rotation.x = -lift * pivot.rotation.x`, camera up with `pullT`) and snaps directly under reduced motion. Handle gained `pull`, `putBack`, `jumpToYear`, `toLatest`; `onChange` now reports `pulled`.
- Input: a native `wheel` listener with `{ passive: false }` on the canvas only (vertical flicks, horizontal changes crate, line/page delta modes scaled, accumulator resets after 250 ms), pointer-captured drag (28px vertical steps, 70px horizontal swipe) that works for mouse, pen and touch, and a moved drag never also counts as a click. `dispose()` removes every listener and releases pointer capture.
- `TracklistPanel.tsx`: printed panel sliding `translateX(120%)` to 0 over 240ms ease-out (`motion-reduce:transition-none`), internal scroll, `inert` and `aria-hidden` while closed, per-track 40px cover (`crossOrigin="anonymous"`, `loading="lazy"`, `artworkUrl(template, ARTWORK_SIZES.row)`) or a picker-colour square with the position label, title, artist in Fraunces italic, picker strip, `Open this record` (`router.push`) and `Put it back`. Reads `session.sleeve.tracks`, so the page payload is unchanged and there is still one track array per session.
- `CrateChrome.tsx`: `Skip to the shelf view` link, 44px arrow buttons (`Previous crate` / `Next crate`, disabled at the ends), year chips per crate in the year colours, `Latest` with `aria-label="Back to latest"`, info card (record: catalogue, date, `{i} of {m} in this crate`, title, pick-order squares; divider: year, `{n} sessions` / `1 session`, catalogue range), and an `aria-live="polite"` region announcing the selection and the pulled state.
- `CrateView.tsx`: selection state from `onChange`, panel and chrome wiring through a handle ref, debounced `router.prefetch` of the selected session.
- `lib/crate-labels.ts` (+ test): `sessionsLabel`, `catalogueRange`, `longDate` (UTC, full month names), `flatTitle`, `announceRecord`, `announceDivider`.
- Browser check (headless Chrome, software WebGL, against `next start` on port 3056): wheel down/up flicked WMT 033 to 032 and back with `scrollY` unchanged at 0; mouse drag flicked; a horizontal swipe changed crate; year chips and Back to latest moved the selection (live region text asserted); Enter pulled up, the panel opened with 16 tracks and 15 covers (the 16th is the picker-colour fallback), Escape closed it, Open this record navigated to `/sessions/33`; at 375px with touch emulation, touch drag and swipe worked and the panel and nav rendered correctly.

## Task Commits

1. **Task 1: Pull a record up and open it (tracer)** - `eb0072d` (feat)
2. **Task 2: Dig with every input** - `96403b0` (feat)

**Plan metadata:** docs commit follows this summary.

## Tracer gate

`type="tracer"` with an automated-only `<verify>` and `HUMAN_VERIFY_MODE=end-of-phase`: typecheck, scoped biome and the production build were re-run after the commit and passed, so expansion proceeded with no checkpoint (`Tracer verified end-to-end — expanding`).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Verify chain adjusted**
- **Found during:** Task 1 verify
- **Issue:** `npm run lint` (`biome check .`) fails on the 244 pre-existing errors in `.planning/sketches/**` and `.claude/skills/sketch-findings-*/sources/**` (deferred-items.md); a bare `npm run build` needs `DATABASE_URL` and `BETTER_AUTH_SECRET`.
- **Fix:** Used `npx biome check app components lib scripts db` and `DATABASE_URL=file:data/archive.db BETTER_AUTH_SECRET=local-build-check npm run build`. biome.json untouched.

**2. [Rule 2 - Missing critical functionality] Pure wording helpers extracted and tested**
- **Found during:** Task 2
- **Issue:** the singular `1 session`, the catalogue range, UTC long dates and the live-region strings are must-haves with edge cases (singular, undated, fallback titles that already start with the catalogue number) that a build cannot prove.
- **Fix:** put them in `lib/crate-labels.ts` with a `node:assert` harness (`npx tsx lib/crate-labels.test.ts`) rather than inline in the chrome. These two files are not in the plan's `files_modified`.
- **Committed in:** 96403b0

**3. [Rule 2 - Missing critical functionality] Esc from inside the tracklist panel**
- **Found during:** Task 2
- **Issue:** Esc is bound on the canvas, so a keyboard user who tabbed into the panel could not put the record back with Esc.
- **Fix:** `onKeyDown` on the panel calls `onPutBack`.
- **Committed in:** 96403b0

### Other notes

- The plan's canvas-wrapper wording (`tabIndex`, `role="group"`, `aria-label="Record crates"`) is already satisfied by 05-05's `<canvas>` in CrateView, so the label stays there rather than moving to CrateChrome; the acceptance grep passes on CrateView.
- "Skip to the shelf view" is the first focusable element inside the crate, not on the whole page: the site nav precedes it in the DOM. Making it page-first would be a layout-level change outside this plan.
- Info card position counts records only; the sketch counted dividers too.
- The CORS console error in the browser run (`localhost:3000/api/auth/get-session`) comes from running the build on a second port against a baked-in auth base URL; unrelated to the crate.

---

**Total deviations:** 3 auto-fixed (1 blocking, 2 missing-critical)
**Impact on plan:** none on scope; all serve the plan's must-haves.

## Issues Encountered

- My first 375px touch test used a stale canvas rect (layout shifted after fonts), so the drag started on the info card and scrolled the page; re-measured, the touch drag flicks correctly. Not a product bug.
- Human-check items left for `/gsd-verify-work`: VoiceOver pass, real-device touch (page scroll outside the canvas, swipe feel), pull-up and panel slide timing, reduced-motion snap, and the pulled record with the panel at 375px (the panel covers the nav while open; Put it back and Esc close it).

## Known Stubs

None.

## Threat Flags

None beyond the plan's register. T-05-27: all DB-derived text is React-escaped; cover `src` comes only from `artworkUrl()` on allow-listed templates with `crossOrigin="anonymous"`. T-05-28: the non-passive wheel listener is on the canvas only; every listener and pointer capture is released in `dispose()`. T-05-SC: no packages installed. D-17: `three` is still imported only by `components/crate/crate-scene.ts` (the type-only import of `crate-scene` types in CrateView/CrateChrome is erased), and the string `three` is absent from the prerendered `/sessions` HTML.

## Next Phase Readiness

The crate is complete. `router.prefetch` of the selected session is in place for the later crate-to-gatefold transition; `Open this record` currently does a plain `router.push`.

## Self-Check: PASSED

- Files exist: components/crate/TracklistPanel.tsx, components/crate/CrateChrome.tsx, lib/crate-labels.ts, lib/crate-labels.test.ts, components/crate/crate-scene.ts, components/crate/CrateView.tsx.
- Commits eb0072d and 96403b0 present on main.
- Acceptance greps all pass (Raycaster, Open this record, crossOrigin, router.prefetch, passive: false, Back to latest, Skip to the shelf view, aria-live polite, Record crates in CrateView, no non-scene three importer == 0); typecheck, scoped biome, production build, `lib/crates.test.ts` and `lib/crate-labels.test.ts` pass.

---
*Phase: 05-record-shop-redesign*
*Completed: 2026-12-08*
