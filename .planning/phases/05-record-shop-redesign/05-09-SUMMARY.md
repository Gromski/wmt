---
phase: 05-record-shop-redesign
plan: "09"
subsystem: ui
tags: [liner-notes, mobile-bar, not-found, error-boundary, reduced-motion, container-queries]

requires:
  - phase: 05-08
    provides: DeckClient (index, spinning, handlers), NowPlaying, RunningOrder, lib/release.ts linerNoteLines, DeckSession
  - phase: 05-01
    provides: ContributorChip, shop tokens, yearTextColor
provides:
  - LinerNotes card (reusable by the gatefold in 05-11)
  - MobileBar sticky phone now-playing bar with 44px Previous pick / Spin / Next pick
  - app/not-found.tsx "No such record" page
  - app/error.tsx shop error boundary
affects: [05-11, crate-to-deck-transition]

actuals:
  tokens: 3200
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns:
    - "Phone-only UI uses the page @container: the bar is `hidden @max-[641px]:grid`, the desktop controls are `@max-[641px]:hidden`, so exactly one set of controls is in the accessibility tree at any width"
    - "Path-dependent client text on a static 404 reads window.location through useSyncExternalStore with an empty server snapshot, so the prerendered HTML and the first hydration agree"

key-files:
  created:
    - components/deck/LinerNotes.tsx
    - components/deck/MobileBar.tsx
    - app/not-found.tsx
    - app/error.tsx
  modified:
    - components/deck/DeckClient.tsx
    - components/deck/NowPlaying.tsx
    - components/deck/Deck.tsx

key-decisions:
  - "Unknown session numbers use the root app/not-found.tsx (no route-level file needed): under dynamicParams=false the 404 resolves to the nearest not-found, and a prod build and `next start` returned 404 with the shop copy for /sessions/999"
  - "Container breakpoint unified to 641px (`@max-[641px]` = width < 641): the bar, the NowPlaying controls and the deck tilt all switch at the same width, where before NowPlaying and Deck used `@max-[640px]` and both control sets showed at exactly 640px"
  - "app/error.tsx never reads the error prop at all, so no message, digest or stack can be rendered"

patterns-established:
  - "LinerNotes sets --year on its own card from the yearText prop, so it does not depend on being inside .tt-page"

requirements-completed: [SC-4]

coverage:
  - id: D1
    description: "Liner-notes card under the running order: LINER NOTES + catalogue header, description with year-colour drop cap (omitted when absent), one line per picker, 'Recorded over Teams · {date}' footer; text only, no raw HTML"
    requirement: SC-4
    verification:
      - kind: other
        ref: "npm run build; grep -c 'Recorded over Teams' .next/server/app/sessions/29.html == 1; curl of next start for sessions 29, 5, 15, 25, 6 each shows LINER NOTES and a dated footer; grep -c dangerouslySetInnerHTML LinerNotes.tsx == 0"
        status: pass
    human_judgment: false
  - id: D2
    description: "Phone sticky now-playing bar: visible only under 641px, 44px controls, 'Spin' label with aria-label 'Spin through picks', Pause while spinning, bar stays at the viewport bottom, no horizontal overflow at 375px"
    requirement: SC-4
    verification:
      - kind: automated_ui
        ref: "headless Chrome over CDP at 375x812 (mobile emulation): bar display grid, buttons 44px tall, Next pick changes the bar title, Spin becomes Pause, bar bottom == viewport bottom when scrolled to the end, desktop controls display none, scrollWidth == innerWidth; at 1300px the bar is display none"
        status: pass
    human_judgment: false
  - id: D3
    description: "'No such record' page for an unknown session and the 'The shop didn't open' error boundary with Try again"
    requirement: SC-4
    verification:
      - kind: automated_ui
        ref: "next start: /sessions/999 returns 404 and, after hydration, 'No such record | There is no session 999 in the archive. | Back to the crates', no hydration errors; grep 'The shop didn't open' app/error.tsx == 1"
        status: pass
    human_judgment: false
  - id: D4
    description: "Error boundary behaviour when a render actually throws, and the look of the 404 and error pages in both themes"
    requirement: SC-4
    verification: []
    human_judgment: true
    rationale: "app/error.tsx was type-checked and built but no real render failure was triggered; the visual styling of both pages was not reviewed in the light theme"
  - id: D5
    description: "Reduced motion on the deck: no spin animation, arm transition none, record seated"
    requirement: SC-4
    verification:
      - kind: automated_ui
        ref: "CDP with prefers-reduced-motion: reduce emulated, Spin clicked: .deck-rec animationName none, .deck-arm transitionDuration 0s"
        status: pass
    human_judgment: false

duration: 20min
completed: 2026-12-08
status: complete
plan_head_before: 317c4c9045a5dd1219ce435500cc969dcd274048
plan_head_after: 8f850af086b530691b88fb6521500dbf0b467580
commits: 2
---

# Phase 5 Plan 09: Liner notes, phone bar and shop error pages Summary

**Every session page now ends with a printed liner-notes card (year-colour drop cap, per-picker lines, Teams footer), phones get a sticky now-playing bar with 44px Previous pick / Spin / Next pick, and unknown sessions and render failures show the shop's own "No such record" and "The shop didn't open" pages**

## Performance

- **Duration:** ~20 min (start time not captured at launch; approximate)
- **Completed:** 2026-12-08
- **Tasks:** 2 (1 tracer, 1 auto)
- **Files:** 7 (4 created, 3 modified)

## Accomplishments

- `LinerNotes` (no hooks; props `catalogue, description, lines, dateLong, yearText`): bordered card with a condensed `LINER NOTES` header and catalogue number over a 1.5px rule, the brief in Fraunces with a `first-letter` drop cap coloured `--year` (set on the card itself), one chip line per picker (`4 picks · 21 min · A, B, C…`), and the footer. The paragraph is omitted when there is no description. Rendered under `RunningOrder` in `DeckClient` with `linerNoteLines(tracks, pickOrder)`.
- `MobileBar`: sticky bottom bar under a 641px container, safe-area padding, 44px cover, title, `artist · initials`, a 2px progress line and three 44px buttons wired to the same handlers as the desktop controls (`goPrevious`, `toggleSpin`, `goNext`, now shared `useCallback`s). "Spin" aria-label "Spin through picks"; "Pause" while spinning. The page grid gets `pb-16` (64px) so the bar never covers content.
- `app/not-found.tsx` and `app/error.tsx` with the UI-SPEC copy. Reduced motion on the deck was already wired in 05-08 (`matchMedia` external store feeding `Deck`, arm transition `none`, CSS backstop); verified here rather than re-implemented.

## Task Commits

1. **Task 1: Liner notes and the phone now-playing bar (tracer)** - `ed8e07d` (feat)
2. **Task 2: No such record, error boundary (plus liner-chip alignment)** - `8f850af` (feat)

**Plan metadata:** docs commit follows this summary.

## Tracer gate

`type="tracer"` with an automated-only `<verify>` and `HUMAN_VERIFY_MODE=end-of-phase` (auto mode off): typecheck, scoped biome and the production build passed and `grep -c "Recorded over Teams" .next/server/app/sessions/29.html` returned 1. `Tracer verified end-to-end — expanding`; no checkpoint. Checks re-run after Task 2.

## Decisions Made

- Root `app/not-found.tsx` is sufficient: no route-level `app/sessions/[sessionNumber]/not-found.tsx` was needed. Confirmed against a production build, not only the docs.
- The 404 page names the session after hydration (static HTML says "There is nothing at this address in the archive."). `usePathname()` caused a React #418 hydration mismatch on the static 404, so the path is read with `useSyncExternalStore` and an empty server snapshot instead.
- `app/error.tsx` ignores its `error` prop entirely (T-05-30) and exports `ShopError` (a component named `Error` would shadow the global type used in its own props).
- `@max-[641px]` everywhere on the deck page, matching the existing `@min-[641px]`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Scoped lint instead of `npm run lint`**
- **Found during:** Task 1 and 2 verification
- **Issue:** `npm run lint` (`biome check .`) fails on 244 known pre-existing errors in `.planning/sketches/**` and `.claude/skills/sketch-findings-*/sources/**`.
- **Fix:** Ran `npx biome check app components lib scripts db` (clean) as instructed; `biome.json` untouched.

**2. [Rule 1 - Bug] Container breakpoint mismatch**
- **Found during:** Task 1
- **Issue:** `NowPlaying` and `Deck` used `@max-[640px]` (width < 640) while `@min-[641px]` and the new bar use 641, so at exactly 640px the desktop controls and the bar would both show.
- **Fix:** `@max-[640px]` changed to `@max-[641px]` in `NowPlaying.tsx` and `Deck.tsx`.
- **Commit:** `ed8e07d`

**3. [Rule 1 - Bug] Hydration mismatch on the static 404**
- **Found during:** Task 2 (headless Chrome console showed React error #418)
- **Issue:** The first version of `app/not-found.tsx` used `usePathname()`, which differs between the prerendered 404 and the client.
- **Fix:** `useSyncExternalStore` with an empty server snapshot; re-verified with zero hydration errors.
- **Commit:** `8f850af`

**4. Task 2 reduced-motion item needed no code.** The plan lists reduced motion in `DeckClient`; 05-08 already ships it (`useSyncExternalStore` over `matchMedia`, `reducedMotion` prop on `Deck`). Behaviour was verified instead (see D5).

**5. Type name.** The plan calls the lines type `LinerNoteLine`; the actual export in `lib/release.ts` is `LinerLine`.

**Total deviations:** 3 auto-fixed (1 blocking, 2 bugs) plus 2 notes. **Impact:** none on scope.

## Known Stubs

None.

## Threat Flags

None. T-05-29 mitigated: `LinerNotes` renders React text only (0 occurrences of the raw-HTML prop, `whitespace-pre-line` for breaks). T-05-30 mitigated: `app/error.tsx` shows fixed copy and never reads the error object. No packages were installed.

## Issues Encountered

- Headless Chrome's `--window-size` has a minimum width, so a first 375px screenshot overflowed; the real check used CDP mobile emulation (375x812), which showed `scrollWidth == innerWidth` and the bar at the viewport bottom.
- The static 404 HTML shows the generic line until hydration. Acceptable; the session number appears immediately after.

## Next Phase Readiness

- `LinerNotes` is ready for the gatefold in 05-11 (needs a `TooltipProvider` ancestor for its chips).
- `<ViewTransition name="disc-{n}">` on the platter record is still not added (leave to the transition plan). No `loading.tsx` exists beside the route.
- The 05-09 human-check (S5/S6/S15/S25 spot checks, light theme, real touch, a real thrown render error) is left for `/gsd-verify-work`.

## Self-Check: PASSED

- Files exist: LinerNotes.tsx, MobileBar.tsx, app/not-found.tsx, app/error.tsx.
- Commits exist: `ed8e07d`, `8f850af`.
- Acceptance: "Recorded over Teams" in LinerNotes 2, `safe-area-inset-bottom` 1, "Spin through picks" 1, raw-HTML prop 0, "No such record" in app 1 file, `prefers-reduced-motion` in DeckClient 2, "The shop didn't open" 1, no `loading.tsx`. Every `lib/*.test.ts` passes; typecheck, scoped biome and the production build pass.
