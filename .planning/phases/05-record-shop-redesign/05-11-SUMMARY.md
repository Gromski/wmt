---
phase: 05-record-shop-redesign
plan: "11"
subsystem: ui
tags: [gatefold, ritual, view-transition, waapi, focus-trap, localstorage, reduced-motion, nextjs-16]

requires:
  - phase: 05-10
    provides: FlightDisc (disc-{n} ViewTransition), setArrival, FlightOverlay snappy/reduced paths, --disc-fly-ms, deck CUE_MS/FLIGHT_MS ritual entries
  - phase: 05-09
    provides: LinerNotes (needs a TooltipProvider ancestor)
  - phase: 05-08
    provides: linerNoteLines in lib/release
  - phase: 05-03
    provides: getSleeve cached sleeve canvas
provides:
  - lib/transition-mode.ts (chooseMode, readOpened, markOpened, OPENED_KEY) with a hardened injected-storage design
  - components/transition/Gatefold.tsx, the portalled first-open ritual dialog that waits with no timer
  - CrateView automatic ritual / snappy / reduced routing, cancel restore, opened-sessions memory
  - SessionCardPayload.liner built per session on /sessions
affects: [05-12, 05-13, 05-14, crate-to-deck-transition]

actuals:
  tokens: 11600
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns:
    - "Pure mode choice with injected storage: browser state is read once in the click handler, in try/catch, and only an integer array is accepted"
    - "A WAAPI-only wait: every beat is an animation awaited through finished; the indefinite wait is simply the absence of any scheduled continuation, so no timer exists in the overlay"
    - "Pocket illusion by clip-path: the one disc-{n} element sits in front of the inner sleeve but is clipped to the part above the sleeve's top edge (clip and lift animated together), then the clip is released as it lifts off, so the isolated view-transition snapshot is whole with no pop"
    - "Fake-modal gatefold: role=dialog + aria-modal, document-level capture keydown for Esc / Tab trap / Enter-Space, focus moved into the dialog on mount and returned to the crate canvas on cancel"

key-files:
  created:
    - lib/transition-mode.ts
    - lib/transition-mode.test.ts
    - components/transition/Gatefold.tsx
  modified:
    - components/crate/CrateView.tsx
    - components/transition/FlightOverlay.tsx
    - components/SessionCard.tsx
    - app/sessions/page.tsx
    - app/globals.css

key-decisions:
  - "The ritual's disc is a sibling of the gatefold in the overlay layer (screen coordinates), not a child of the 3D spread, so its view-transition snapshot does not depend on a preserve-3d ancestor chain; perspective is dropped from the layer at the moment of continue"
  - "A cancelled ritual does not mark the session opened; markOpened runs when the navigation starts, via a new FlightOverlay onNavigate prop for snappy / reduced and the Gatefold onContinue for the ritual"
  - "Without a projected sleeve rect or the session's liner data, a would-be ritual degrades to snappy instead of growing a gatefold from the small tracklist cover"
  - "The post-navigation give-up timer lives in CrateView, so Gatefold.tsx stays free of timers (acceptance grep) and the user-controlled wait cannot expire"

patterns-established:
  - "Overlay dialogs on this site portal to document.body at z-[9000] and raise tooltip content to z-9100 via [data-slot=tooltip-content] in globals.css"

requirements-completed: [SC-5]

coverage:
  - id: D1
    description: "First open of a session in this browser runs the gatefold ritual: sleeve travels to the page centre, opens on the liner notes and waits indefinitely; the record rises and flies onto the deck through the disc-{n} view transition"
    requirement: SC-5
    verification:
      - kind: automated_ui
        ref: "headless Chrome CDP against next start (cdp-ritual.mjs): dialog 'WMT 033 gatefold' open and still waiting 12s after the click with the cue focused; continue starts ::view-transition-group(disc-33) at 700ms with disc-arc and lands on /sessions/33"
        status: pass
    human_judgment: true
    rationale: "Sequencing, the feel of the open and the clipped rise, and hand-off invisibility need a person on real GPU hardware; headless software WebGL is far too slow to judge motion"
  - id: D2
    description: "Mode choice: reduced motion always cross-fades, a first open with room is the ritual, a later open or a viewport under 360px is snappy; opened sessions are remembered in localStorage wmt:opened-sessions and storage is hardened"
    requirement: SC-5
    verification:
      - kind: unit
        ref: "lib/transition-mode.test.ts (chooseMode matrix, readOpened garbage/throwing/cap, markOpened idempotent and non-throwing)"
        status: pass
      - kind: automated_ui
        ref: "headless Chrome CDP (cdp-mode.mjs): 340px wide opens snappy (420ms disc-33 group, no dialog); prefers-reduced-motion emulated starts no view transition; both write wmt:opened-sessions=[33]"
        status: pass
    human_judgment: false
  - id: D3
    description: "Gatefold accessibility: focus-trapped modal dialog with the cue button focused on open, Esc cancels back to the crate with focus on the crate canvas and the session not marked opened, liner notes in a focusable scroll region whose clicks do not continue"
    requirement: SC-5
    verification:
      - kind: automated_ui
        ref: "headless Chrome CDP (cdp-ritual.mjs): Tab / Shift+Tab cycle only the notes region and the cue; click on the notes region leaves the dialog waiting; Esc unmounts the dialog, focuses canvas 'Record crates', localStorage stays null until the next continue writes [33]"
        status: pass
    human_judgment: true
    rationale: "Screen-reader behaviour of the dialog and the visual quality of the bottom fade and hover ring need a person"
  - id: D4
    description: "Liner-notes data reaches the crate: every /sessions payload carries description, per-picker lines, long date and year text colour, built with linerNoteLines"
    requirement: SC-5
    verification:
      - kind: other
        ref: "npm run typecheck + DATABASE_URL=file:data/archive.db BETTER_AUTH_SECRET=local-build-check npm run build; gatefold shows session 33's brief and picker chips in the CDP screenshots"
        status: pass
    human_judgment: false

duration: 12min
completed: 2026-12-08
status: complete
---

# Phase 5 Plan 11: First-open gatefold ritual and automatic transition mode Summary

**The first open of a session now takes the sleeve out of the 3D crate as an on-page gatefold that opens on the liner notes and waits, with no timer, for a click or Enter/Space before the record rises and flies onto the deck; later opens are snappy, narrow viewports snappy, reduced motion a cross-fade, remembered per browser in `wmt:opened-sessions`.**

## Performance

- **Duration:** about 12 min
- **Started:** 2026-12-08T17:16Z (approx.)
- **Completed:** 2026-12-08T17:30Z
- **Tasks:** 2 (1 tracer, 1 tdd)
- **Files modified:** 8 (3 created, 5 modified)

## Accomplishments

- `lib/transition-mode.ts`: `chooseMode`, `readOpened` (only integers from an array, capped at 500, swallows every failure) and `markOpened` (idempotent, drops the oldest past the cap, never throws), with storage injected.
- `components/transition/Gatefold.tsx`: portalled `role="dialog" aria-modal` overlay. 650ms travel from the projected 3D sleeve to the page centre, 900ms open (cover `rotateY(-178deg)` while the spread slides right P/2), then an indefinite wait with the `Put it on the deck ▸` cue (ink fill, accent offset shadow, WAAPI arrow nudge, not under reduced motion), a 3px accent ring on hover, and the record peeking from the pocket. Click anywhere on the open gatefold or Enter/Space continues; then a 550ms rise, `setArrival({ mode: "ritual" })`, `--disc-fly-ms: 700ms`, and `router.push` inside `startTransition` hands over to 05-10's morph.
- Liner notes reuse `LinerNotes` in a focusable, labelled scroll region (`tabIndex={0}`) with a bottom fade while more text is below; clicks inside it stop propagation so they scroll rather than continue; Enter/Space continue only when focus is outside it.
- Esc at any point closes the cover, slides the spread back, travels back to the crate while the scrim fades, restores the mesh, keeps the record pulled up and focuses the crate canvas. A cancelled ritual is not recorded as opened.
- `CrateView` picks the mode in the click handler (reduced motion, `readOpened(localStorage).has(n)`, `innerWidth >= 360`), routes to `Gatefold` or the 05-10 `FlightOverlay`, and marks the session opened when the navigation starts. A 6s give-up timer hands the crate back if the route never changes.
- `/sessions` payload now carries `liner` per session (`description`, `lines` from `linerNoteLines`, `dateLong`, `yearText`).

## Task Commits

1. **Task 1: The first open runs the ritual (tracer)** - `71a1114` (feat)
2. **Task 2: Mode tests and storage hardening** - `e65031e` (test)

**Plan metadata:** committed after this file (docs: complete plan)

Task 2's accessibility, Esc cancel, focus trap and phone fallback behaviour was built together with the ritual in Task 1's commit (one component, one run), so Task 2's own commit is the test file.

## Files Created/Modified

- `lib/transition-mode.ts` - pure mode choice and the opened-sessions store
- `lib/transition-mode.test.ts` - mode matrix and storage-hardening tests (self-running)
- `components/transition/Gatefold.tsx` - the ritual overlay
- `components/crate/CrateView.tsx` - automatic mode routing, cancel restore, give-up timer, opened marking
- `components/transition/FlightOverlay.tsx` - optional `onNavigate` callback
- `components/SessionCard.tsx` - `SessionCardPayload.liner` and the `SessionLiner` type
- `app/sessions/page.tsx` - selects `description`, builds `liner` per session
- `app/globals.css` - `.gatefold` hover ring and card shadow, tooltip z-index above the overlay

## Decisions Made

See `key-decisions` above. Timing note for the later human check: ritual is 650 + 900 + wait + 550 (+ a 160ms lift-off) + 700 + 1100.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] FlightOverlay and globals.css changed although not in the plan's file list**
- **Found during:** Task 1
- **Issue:** The plan says markOpened runs "once the navigation has been started (any mode)", but the snappy/reduced navigation starts inside `FlightOverlay` after its own animation, with no hook for the crate. The gatefold's hover ring and card shadow also needed CSS that Tailwind variants could not express cleanly.
- **Fix:** `FlightOverlay` gained an optional `onNavigate` prop called right after `router.push`; `globals.css` gained the `.gatefold` block.
- **Files modified:** components/transition/FlightOverlay.tsx, app/globals.css
- **Committed in:** 71a1114

**2. [Rule 1 - Bug] Disc would pop over the sleeve at the start of the morph, and a full clear-of-sleeve rise would leave the screen**
- **Found during:** Task 1 (design)
- **Issue:** 05-10 rises the disc a full sleeve height so no part is hidden behind the sleeve when the browser snapshots it. In a centred 420px gatefold that would put the disc off the top of the viewport; the sketch instead pops a clone over the sleeve.
- **Fix:** The disc is in front of the inner sleeve but clipped (animated with the lift) to the part above the sleeve's top edge, then the clip is released over 160ms as it lifts off. The snapshot is whole and nothing pops.
- **Files modified:** components/transition/Gatefold.tsx
- **Committed in:** 71a1114

**3. [Rule 2 - Missing Critical] Tooltips inside the open gatefold were hidden under the overlay**
- **Found during:** Task 1
- **Issue:** `LinerNotes` chips use Tooltip (z-50), the overlay is z-9000.
- **Fix:** `[data-slot="tooltip-content"] { z-index: 9100 }`, plus a `TooltipProvider` around the notes inside the gatefold.
- **Files modified:** app/globals.css, components/transition/Gatefold.tsx
- **Committed in:** 71a1114

**4. [Rule 2 - Missing Critical] Ritual falls back to snappy without a projected sleeve or liner data**
- **Found during:** Task 1
- **Issue:** The gatefold grows from the projected 3D sleeve rect; the tracklist-cover fallback rect is tiny and the transform would look wrong, and a missing `liner` would mean an empty gatefold.
- **Fix:** `CrateView` downgrades to snappy in either case.
- **Files modified:** components/crate/CrateView.tsx
- **Committed in:** 71a1114

**5. [Scoped lint] `npm run lint` replaced by the scoped biome check**
- `npm run lint` fails on the 244 pre-existing errors in `.planning/sketches/**` and `.claude/skills/sketch-findings-*/sources/**`. Verified with `npx biome check app components lib scripts db types` instead: clean. `biome.json` untouched.

**6. [TDD ordering] Task 2's RED was not demonstrable**
- **Found during:** Task 2
- **Issue:** The plan puts `lib/transition-mode.ts` in Task 1, so Task 2's tests passed on first run (unexpected green by plan design, not a wrong test).
- **Fix:** Instead of a RED commit, three mutations of the module (reduced-motion branch removed, `Number.isInteger` loosened to `typeof number`, and the idempotence guard removed) were run against the tests: the first two fail them; the third is an equivalent mutant (a Set already deduplicates). Module restored unchanged.
- **Committed in:** e65031e

---

**Total deviations:** 6 (1 blocking, 1 bug, 2 missing critical, 1 verification substitution, 1 TDD ordering)
**Impact on plan:** All necessary for correctness; no architecture change.

## Issues Encountered

- **Headless verification only.** The ritual was exercised end to end in headless Chrome (software WebGL) against a production build on port 3072 (server stopped afterwards; the user's port-3000 dev server was left alone): travel/open/wait (still waiting 12s later), Tab/Shift+Tab trap, notes click does not continue, Esc restores focus to the crate canvas without marking opened, cue click starts the disc-33 view transition (700ms, disc-arc) and lands on the deck with the ritual arrival, 340px and reduced-motion open without the gatefold. Smoothness, the clip-path rise, the 2-degree residual cover tilt, hover ring and bottom fade were judged from still frames only, not by eye in motion. The plan's `<human-check>` is still owed on real hardware, including Safari and Firefox.
- A CORS console error from `localhost:3000/api/auth/get-session` appears in the harness because the build's auth base URL points at port 3000; unrelated to this plan.
- At very narrow widths just above 360px the gatefold edge is `40vw` (about 144px), so the liner notes live in a small scrolling panel; text uses the deck's fixed sizes and scrolls, nothing is clipped, but it is cramped. Worth a look at 375px.
- The ritual has no Esc handling once the record has started to rise (by design: the flight cannot be cancelled mid-air).

## Known Stubs

None. The inner sleeve's two-column track list is decorative, `aria-hidden`, and built from the real session tracks.

## Threat Flags

None. localStorage is read only inside the click handler, in try/catch, accepting only an integer array capped at 500 (T-05-20, mitigated and tested); the value is public session numbers (T-05-21, accepted); Esc always cancels and the overlay holds no timer (T-05-22, mitigated). No packages were installed (T-05-SC).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- SC-5 is now complete: ritual (waits for a click), snappy and reduced are chosen automatically and remembered per browser.
- Human check still owed: `npm run build && npm start`, clear localStorage, open /sessions, pull WMT 029, press Open this record, wait 30s, scroll the notes, Tab, Esc, reopen and click the cue, open WMT 029 again (snappy), resize to 340px, turn on reduce motion.

## Self-Check: PASSED

- Created files present: lib/transition-mode.ts, lib/transition-mode.test.ts, components/transition/Gatefold.tsx.
- Commits present on HEAD: 71a1114, e65031e.
- Acceptance criteria: `wmt:opened-sessions` 1, `Put it on the deck` 1, `createPortal` 2, `chooseMode` 2 in CrateView, `setTimeout|setInterval` 0 in Gatefold.tsx, `aria-modal="true"` 1, `Escape` 1, `tabIndex={0}` 1; `npx tsx lib/transition-mode.test.ts` exits 0.
- Plan verification: every `lib/*.test.ts` passes under tsx, `npm run typecheck` pass, scoped `biome check` pass, `npm run build` pass.

---
*Phase: 05-record-shop-redesign*
*Completed: 2026-12-08*
