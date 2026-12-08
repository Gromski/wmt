---
phase: 05-record-shop-redesign
plan: "10"
subsystem: ui
tags: [view-transition, shared-element, react-canary, nextjs-16, three-js-handoff, reduced-motion, waapi]

requires:
  - phase: 05-05
    provides: CrateView, crate scene handle, router.prefetch on selection
  - phase: 05-06
    provides: TracklistPanel with the Open this record button, pull/putBack
  - phase: 05-08
    provides: Deck, DeckClient (index, spinning, 1.1s arm cue)
  - phase: 05-09
    provides: NowPlaying/RunningOrder columns, MobileBar, no loading.tsx on the session route
provides:
  - experimental.viewTransition enabled and React canary types so ViewTransition typechecks
  - FlightDisc, the one HTML disc carrying <ViewTransition name="disc-{n}" share="disc-fly"> plus the in-memory arrival hand-off (setArrival / peekArrival / clearArrival)
  - FlightOverlay, the portalled crate-side overlay (sleeve at the projected rect, disc rising out of it, scrim, navigation inside startTransition)
  - crate-scene handle methods sleeveRect(n) and setRecordHidden(n, hidden)
  - DeckClient arrival sequence (disc over the platter, land, arm cue, staggered reveal) with a never-block fallback timer
affects: [05-11, crate-to-deck-transition]

actuals:
  tokens: 9800
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns:
    - "Shared-element morph across a route change: the same <ViewTransition name share> on a portalled overlay disc (old tree) and an HTML disc over the platter (new tree); the morph is progressive enhancement and the deck lands the record on its own if no pair forms"
    - "Crate-to-deck hand-off lives in module memory (set in a click handler, peeked in a lazy useState initialiser, cleared in an effect); never browser storage, so prerender and hydration agree"
    - "3D-to-DOM hand-off: project the mesh's front-face corners to a client rect, mount the DOM stand-in over it and hide the mesh in the same commit (useLayoutEffect), restore on abandon"
    - "Mode factor K scales every ritual duration (snappy x0.6) instead of keeping separate timelines"
    - "Arc keyframes on ::view-transition-image-pair list identical transform functions in every frame so the rotation interpolates linearly to a full turn"

key-files:
  created:
    - components/transition/FlightDisc.tsx
    - components/transition/FlightOverlay.tsx
    - types/react-canary.d.ts
  modified:
    - next.config.ts
    - components/crate/CrateView.tsx
    - components/crate/TracklistPanel.tsx
    - components/crate/crate-scene.ts
    - components/deck/DeckClient.tsx
    - components/deck/Deck.tsx
    - components/GlobalHeader.tsx
    - app/globals.css

key-decisions:
  - "The deck-side disc is upright at rest and the arc ends at a full 360deg turn, not the sketch's 300deg: a rotate(300deg) on the real element would be absorbed into the view-transition group transform and interpolated the short way (-60deg), which stacked with the image-pair rotation and left a visible jump at the hand-off"
  - "The disc rises a full sleeve height (clear of the sleeve plus 8px) before the push, because the browser snapshots the named element on its own and any part still hidden behind the DOM sleeve would pop over it"
  - "ViewTransition is default=none with share=disc-fly only: an unpaired disc rides the page cross-fade instead of getting its own enter/exit"
  - "Enter on an already pulled record opens it (new onOpen scene option); a click still toggles pull/put back, as 05-06 locked"
  - "Reduced motion keeps the paper scrim fade (200ms) in the overlay and a 200ms opacity-only deck fade-in; the view transition itself is zeroed by the Next guide's reduced-motion block"

patterns-established:
  - "Deck overlay slot: Deck accepts an `overlay` node rendered inside a copy of the SVG's rotateX tilt, so HTML placed over the platter stays in the deck's 3D space"
  - "Arrival state machine in DeckClient: flying -> landed -> revealed, landing idempotent so the morph finish and the fallback timer can both fire it"

requirements-completed: [SC-5]

coverage:
  - id: D1
    description: "Open this record (button or Enter on a pulled record) lifts the disc out of the 3D sleeve and morphs it onto the deck's platter through a paired disc-{n} view transition; the arc, 420ms snappy duration and 3-keyframe disc-arc ride the image pair"
    requirement: SC-5
    verification:
      - kind: automated_ui
        ref: "headless Chrome CDP against next start: document.getAnimations() lists ::view-transition-group(disc-33) 420ms, ::view-transition-image-pair(disc-33) disc-arc 3 keyframes 420ms"
        status: pass
    human_judgment: true
    rationale: "Pairing and timing are confirmed in a real Chrome, but whether the flight reads as one smooth object (hand-off invisibility, arc feel, ~1.4s to needle down) needs a person on real GPU hardware; the headless software renderer is far too slow to judge motion"
  - id: D2
    description: "Landing order is record lands, arm cues, then now-playing and running order reveal; the running order is never shown first"
    requirement: SC-5
    verification:
      - kind: automated_ui
        ref: "headless Chrome CDP rAF timeline: .deck-rec hidden -> visible with deck-spin, arm matrix 0deg -> 31deg, running-order column opacity 0 -> 1 after the cue"
        status: pass
    human_judgment: false
  - id: D3
    description: "Reduced motion: no disc flight, the deck arrives with the record seated, not spinning, arm at rest and everything visible"
    requirement: SC-5
    verification:
      - kind: automated_ui
        ref: "headless Chrome CDP with prefers-reduced-motion emulated: no view transition started, .deck-rec visible with animation none, arm identity matrix, running order opacity 1"
        status: pass
    human_judgment: false
  - id: D4
    description: "Without document.startViewTransition (or when no pair forms) the deck lands the record by itself via a fallback timer and the 40px drop-in, never blocking"
    requirement: SC-5
    verification:
      - kind: automated_ui
        ref: "headless Chrome CDP with startViewTransition deleted: disc then SVG record spinning, arm cued, order revealed"
        status: pass
    human_judgment: false
  - id: D5
    description: "three.js stays confined to the crate scene; the deck and overlay import none; no loading.tsx on the session route; sticky header named site-header and held still"
    requirement: SC-5
    verification:
      - kind: other
        ref: "grep -rlE 'from [\"']three[\"']' app components lib | grep -v crate-scene.ts | wc -l == 0; test ! -e app/sessions/[sessionNumber]/loading.tsx"
        status: pass
    human_judgment: false

duration: 30min
completed: 2026-12-08
status: complete
---

# Phase 5 Plan 10: Crate-to-deck flight, snappy and reduced paths Summary

**Opening a record from the crate lifts its disc out of the projected 3D sleeve and morphs it onto the deck's platter through a paired React ViewTransition (`disc-{n}`, arc on the image pair, x0.6 snappy timings), with a 200ms reduced-motion fade and a never-block fallback for browsers or prefetch misses.**

## Performance

- **Duration:** ~30 min
- **Started:** 2026-12-08T16:45Z (approx.)
- **Completed:** 2026-12-08T17:15Z
- **Tasks:** 2 (1 tracer, 1 auto)
- **Files modified:** 11 (3 created, 8 modified)

## Accomplishments

- Next 16 `experimental.viewTransition` on, React canary types added, `FlightDisc` (HTML disc whose label is track 1's cover or the year colour with the catalogue, identical to the deck centre label) and the in-memory arrival hand-off built.
- `FlightOverlay` portals to `document.body`, draws the cached sleeve at the 3D sleeve's projected rect, tucks the disc behind it, slides the disc clear of the sleeve (330ms), fades a paper scrim (390ms), sets `--disc-fly-ms: 420ms` and pushes inside `startTransition`. Reduced mode is a 200ms paper fade then push.
- `crate-scene.ts` gained `sleeveRect(n)` (port of sketch 006) and `setRecordHidden(n, hidden)`; `CrateView` projects, mounts the overlay and hides the mesh in the same commit, restores it if the flight is abandoned.
- `DeckClient`/`Deck`: arriving disc over the platter inside the deck's own tilt, SVG record hidden until landing, then record spins, arm cues (660ms snappy), now-playing and the running order fade in 120ms apart. Direct loads render the record seated, unchanged.
- Global CSS: `disc-fly` group timing, `disc-arc` keyframes, header held still, the Next guide's reduced-motion block, and a deck fade-in for reduced arrivals.

## Task Commits

1. **Task 1: A record flies from the crate's tracklist onto the deck (tracer)** - `c596586` (feat)
2. **Task 2: Snappy from the 3D sleeve, reduced fade, arc and fallbacks** - `d4c166d` (feat)

**Plan metadata:** committed after this file (docs: complete plan)

## Files Created/Modified

- `components/transition/FlightDisc.tsx` - the one disc, shared `disc-{n}` ViewTransition, arrival hand-off
- `components/transition/FlightOverlay.tsx` - portalled crate-side overlay, WAAPI lift, navigation inside startTransition, abandon timeout
- `types/react-canary.d.ts` - `/// <reference types="react/canary" />`
- `next.config.ts` - `experimental.viewTransition`
- `components/crate/crate-scene.ts` - `sleeveRect`, `setRecordHidden`, `onOpen` option (Enter on a pulled record)
- `components/crate/CrateView.tsx` - open handler, mode choice from matchMedia in the handler, mesh hide/restore, hero-cover warm-up
- `components/crate/TracklistPanel.tsx` - `onOpen` prop replaces the direct `router.push`
- `components/deck/DeckClient.tsx`, `components/deck/Deck.tsx` - arrival sequence, `overlay` / `hideRecord` / `armMs` props
- `components/GlobalHeader.tsx` - `viewTransitionName: "site-header"`
- `app/globals.css` - view-transition CSS, reduced-motion block, `deck-fade-in`

## Decisions Made

See `key-decisions` above. The two that 05-11 must respect: the arrival mode travels through `setArrival({ sessionNumber, mode })` and the deck scales its arm cue from it (`ritual` 1100ms, `snappy` 660ms), and the flight length travels through the `--disc-fly-ms` custom property the overlay sets before the push.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Files outside the plan's list had to change**
- **Found during:** Task 1
- **Issue:** `TracklistPanel` hard-coded `router.push`, so `CrateView` could not run the flight from its button; the HTML disc had to sit inside the SVG's rotateX tilt, which only `Deck` can host.
- **Fix:** `TracklistPanel` takes an `onOpen` prop; `Deck` gains `overlay`, `hideRecord` and `armMs` props (defaults keep every existing call identical).
- **Files modified:** components/crate/TracklistPanel.tsx, components/deck/Deck.tsx
- **Committed in:** c596586

**2. [Rule 1 - Bug] The arc would have ended at the wrong rotation with the planned 300deg end state**
- **Found during:** Task 1 and 2 (design check of the pair, then confirmed with getAnimations)
- **Issue:** A real element at `rotate(300deg)` is captured into the view-transition group transform and interpolated the short way (-60deg); the image-pair `rotate(300deg)` stacks on top, so the last frame would sit at a different angle from the live disc.
- **Fix:** The deck disc is upright; the arc keyframes list the same function order in every frame and end at `rotate(360deg)`. The SVG record starts spinning from 0deg, so there is no hand-off jump and no 300deg offset or negative animation delay is needed. `rotateDeg` was dropped from `FlightDisc`.
- **Files modified:** components/transition/FlightDisc.tsx, app/globals.css, components/deck/DeckClient.tsx
- **Committed in:** c596586, d4c166d

**3. [Rule 1 - Bug] Disc would pop over the sleeve at the start of the morph**
- **Found during:** Task 2
- **Issue:** The browser snapshots the named disc on its own, so a disc still partly hidden behind the DOM sleeve would suddenly show in full over it.
- **Fix:** The disc rises sleeve-height/2 + disc-radius + 8px (about one sleeve height), fully clear, before the push.
- **Files modified:** components/transition/FlightOverlay.tsx
- **Committed in:** d4c166d

**4. [Rule 2 - Missing Critical] Enter on a pulled record opens it**
- **Found during:** Task 2
- **Issue:** The plan lists Enter as an open trigger but Enter only pulled the record (05-06). Without it keyboard users could not open from the canvas.
- **Fix:** New `onOpen` scene option; Enter on an already pulled record calls it. A click still toggles pull / put back (05-06).
- **Files modified:** components/crate/crate-scene.ts, components/crate/CrateView.tsx
- **Committed in:** d4c166d

**5. [Scoped lint] `npm run lint` replaced by the scoped biome check**
- `npm run lint` fails on 244 pre-existing errors in `.planning/sketches/**` and `.claude/skills/sketch-findings-*/sources/**` (per the orchestrator note). Verified with `npx biome check app components lib scripts db types` instead: clean. `biome.json` untouched.

---

**Total deviations:** 5 (2 bugs, 1 blocking, 1 missing critical, 1 verification substitution)
**Impact on plan:** All necessary for correctness; no architecture change. The only visible difference from the plan text is the arc ending at 360deg instead of 300deg.

## Issues Encountered

- **Timing differs a little from the plan's "about 1.2s":** rise 330ms + flight 420ms + arm cue 660ms is about 1.41s to needle down (over the ~1s floor, not at 1.2s). Left as the plan's own durations multiplied by K so 05-11's ritual and this path share one set of numbers; trim `RISE_MS`/`SCRIM_MS` in `FlightOverlay` if the user wants it nearer 1.2s.
- **RESEARCH A4 (arc on the image pair) resolved:** in headless Chrome the arc does render on `::view-transition-image-pair(.disc-fly)` (`document.getAnimations()` shows `disc-arc`, 3 keyframes, inheriting the 420ms group duration), so no WAAPI-on-`instance.new` fallback was needed.
- **Headless verification limits:** the software WebGL renderer is very slow (the route change took about 1.5s in the harness), so smoothness, hand-off invisibility and real timing were not judged by eye. Safari and Firefox were not run (Firefox's view-transition support is recent; the no-`startViewTransition` path was exercised by deleting the API).
- A group 3D matrix from the deck's rotateX(12deg) tilt does not appear to disturb the pair in Chrome, but the platter ellipse mismatch (about 2%) at the last frame was not inspected closely.

## Known Stubs

None. No hardcoded empty or placeholder data flows to rendering; `FlightDisc` and the deck read the real track 1 cover and year colours.

## Threat Flags

None. The only new trust-boundary data is the in-memory arrival (session number plus mode) set by our own click handler (T-05-18, accepted); T-05-19 is mitigated by the fallback timer and by never awaiting the morph. No packages were installed (T-05-SC).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 05-11 (ritual gatefold) can reuse `FlightDisc`, `setArrival({ mode: "ritual" })`, `FlightOverlay`'s mode factor (`MODE_K.ritual = 1`), the `--disc-fly-ms` property and the deck's `CUE_MS` / `FLIGHT_MS` tables, which already carry `ritual` entries. `CrateView.openRecord` currently picks only `snappy` or `reduced`; first-open ritual selection is the part still to add.
- Human check still owed (plan `<human-check>`): `npm run build && npm start`, open /sessions in Chrome, pull a record, press Open this record (and again for another), then try OS reduce-motion and Safari/Firefox.

## Self-Check: PASSED

- Created files present: components/transition/FlightDisc.tsx, components/transition/FlightOverlay.tsx, types/react-canary.d.ts.
- Commits present on HEAD: c596586, d4c166d.
- Acceptance criteria: Task 1 greps (viewTransition 1, react/canary 1, share="disc-fly" 1, createPortal 2, peekArrival 2, storage 0, three guard 0) and Task 2 greps (sleeveRect 4, disc-fly 5, site-header 1, prefers-reduced-motion 2, disc-arc 2) all pass.
- Plan verification: `npm run typecheck` pass, scoped `biome check` pass, `npm run build` pass, `loading.tsx` absent.

---
*Phase: 05-record-shop-redesign*
*Completed: 2026-12-08*
