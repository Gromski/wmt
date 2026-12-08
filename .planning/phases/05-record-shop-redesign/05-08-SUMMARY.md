---
phase: 05-record-shop-redesign
plan: "08"
subsystem: ui
tags: [turntable, svg, deck, running-order, rounds, prerender, tdd]

requires:
  - phase: 05-03
    provides: buildSleeveSession (catalogue, title, colours, roundSize), positionLabel, deriveSleeveTitle
  - phase: 05-06
    provides: TracklistPanel "Open this record" navigates to /sessions/N
  - phase: 05-07
    provides: shelf and crate slice finished before the deck starts (D-02 order)
  - phase: 05-02
    provides: artworkUrl / ARTWORK_SIZES
  - phase: 05-01
    provides: yearTextColor, printInk, ContributorChip, shop font and colour tokens
provides:
  - Deck, an SL-1210-style SVG turntable written as JSX (no raw HTML), centre label is the current pick's cover
  - DeckClient, NowPlaying and RunningOrder replacing the session page body in place (D-03)
  - lib/release.ts (groupRounds, roundPrompts, armDegrees, positionLine, listenLink, linerNoteLines) with tests
  - A server-built DeckSession (genres, cross-session repeats, validated Listen links, per-round prompts)
affects: [05-09, crate-to-deck-transition]

actuals:
  tokens: 16600
  tasks: 2
  commits: 4

tech-stack:
  added: []
  patterns:
    - "Deck ported as JSX with useId-scoped gradient/clip/filter ids, so two decks can never collide and no SVG string is ever injected"
    - "Container-query layout: the page wrapper is an @container, columns follow @min-[901px], mobile-only tweaks use @max-[640px]"
    - "Pure release logic in lib/release.ts (relative imports only) so it tests bare under tsx; the page computes prompts and Listen links once at build"
    - "Keyboard handler leaves Space alone when focus is on a button or link, so Space stays a native click there and only toggles spin elsewhere"

key-files:
  created:
    - components/deck/Deck.tsx
    - components/deck/DeckClient.tsx
    - components/deck/NowPlaying.tsx
    - components/deck/RunningOrder.tsx
    - lib/release.ts
    - lib/release.test.ts
  modified:
    - app/sessions/[sessionNumber]/page.tsx
    - app/globals.css
    - lib/duration.ts
    - lib/duration.test.ts

key-decisions:
  - "Round membership follows a pick's position (the positionLabel rule), not its index in the array, so a round always matches its A-D side label"
  - "Starting Spin from the last pick restarts from pick 1; Spin stops after the last pick's 4 seconds"
  - "Spin/Pause is a ternary of two same-type buttons so React keeps one DOM node and keyboard focus survives the toggle"
  - "Track durations read m:ss (new formatTrackDuration) rather than whole minutes; session totals keep formatDuration"

patterns-established:
  - "Deck state lives in DeckClient (index, spinning); NowPlaying and RunningOrder are presentational and take the index via props"

requirements-completed: [SC-4]

coverage:
  - id: D1
    description: "Every session page prerenders as the deck: NOW SPINNING catalogue line, turntable SVG, now-playing block and a running order grouped into ROUND 1-4 with picker chips and, where the theme splits cleanly, per-round prompts"
    requirement: SC-4
    verification:
      - kind: other
        ref: "DATABASE_URL=file:data/archive.db BETTER_AUTH_SECRET=local-build-check npm run build; grep -c 'NOW SPINNING' .next/server/app/sessions/29.html == 1; curl of next start for sessions 1, 17, 25, 29, 32 (round headers, A1 position line, Spin aria-label, Listen on Apple Music); headless Chrome screenshot of /sessions/29"
        status: pass
    human_judgment: false
  - id: D2
    description: "Release logic: rounds and BONUS, 3-person rounds, prompt splitting rules, arm walk 31 to 51 degrees (no NaN for one pick), position lines, Listen link allow-list, liner lines"
    requirement: SC-4
    verification:
      - kind: unit
        ref: "npx tsx lib/release.test.ts (24 cases)"
        status: pass
    human_judgment: false
  - id: D3
    description: "No audio anywhere, Listen opens externally with noopener noreferrer, no loading.tsx beside the route, generateStaticParams kept, no raw-HTML injection in Deck.tsx"
    requirement: SC-4
    verification:
      - kind: other
        ref: "acceptance greps: <audio count 0, dangerouslySetInnerHTML 0, loading.tsx absent, generateStaticParams 1"
        status: pass
    human_judgment: false
  - id: D4
    description: "Interactive feel: clicking rows walks the arm and swaps the centre label, Spin steps every 4 seconds and stops at the last pick, Space and arrow keys, the 1.1s arm ease, reduced-motion behaviour, light theme, phone widths"
    requirement: SC-4
    verification: []
    human_judgment: true
    rationale: "Verified by reading the state logic and by static renders only (headless screenshot at 1300px in the dark theme, initial state); the timer, keyboard handler and arm animation were not driven in a browser. Left for /gsd-verify-work."

duration: 35min
completed: 2026-12-08
status: complete
plan_head_before: 837e46a9298cf7be6acc520b8c6333ccce3b609d
plan_head_after: 73d1b2d42d7e515144c49020866daead616dbafb
commits: 4
---

# Phase 5 Plan 08: The record on the deck Summary

**Every session page is now the listening party: an SL-1210-style SVG turntable (JSX, no raw HTML) whose centre label is the current pick's cover, a tonearm that walks 31 to 51 degrees across the picks, and a running order grouped by round with prompts, repeats and a BONUS group; stepping never plays audio and Listen links open Apple Music or YouTube in a new tab**

## Performance

- **Duration:** ~35 min (start time not captured at launch; approximate)
- **Completed:** 2026-12-08
- **Tasks:** 2 (1 tracer, 1 TDD)
- **Files:** 10 (6 created, 4 modified)

## Accomplishments

- `Deck` ports sketch 004's `deckSVG()` as JSX on a 750x560 viewBox: plinth, strobe-dot platter (314,270), spinning record group, static sheen above it, controls, pitch fader, and the S-arm on a 1.1s ease. The centre label is the cover clipped to r=64, or a year-colour label with the catalogue number (and "YOUTUBE") when the pick has no art. Ids are scoped with `useId`.
- The session page body is replaced in place by `DeckClient`; the old sleeve hero and track list are gone. The server builds a `DeckSession`: derived sleeve title, catalogue, year colours, primary genre per artist (`buildArtistGenreMap`), cross-session repeats with pickers' initials, validated Listen links and per-round prompts. `dynamicParams = false` and `generateStaticParams` are kept; there is no `loading.tsx`.
- `RunningOrder` groups by round with `ROUND n [chips] prompt` headers, A1-D4 position labels on cover-less rows, a trailing BONUS group, `aria-current` on the current row, a two-line clamp with the full text in `title`, and natural page length.
- `NowPlaying`: 150px cover with a 6px picker-colour border, position line (`A1 · ROUND 1 · TRACK 1 OF 16`), prompt, repeat note (`↻ also picked in WMT 012 (JS)`, each number links to that session), picked-by chip, progress bar and controls. Mobile now-playing bar and liner notes are 05-09.
- Spin (visible "Spin", `aria-label="Spin through picks"`; "Pause" while spinning) advances one pick per 4 seconds and stops at the last; Space toggles, arrow keys step.
- `lib/release.ts`: 24 tests, written first and committed failing (24/24 against an empty stub), then implemented.

## Task Commits

1. **Task 1: The record on the deck (tracer)** - `cefd2c8` (feat)
2. **Task 2 RED: failing release tests** - `71a9567` (test)
3. **Task 2 GREEN: release logic implementation** - `14a29b6` (feat)
4. **Task 2 wiring: rounds, prompts, repeats, Spin timer, keyboard** - `73d1b2d` (feat)

**Plan metadata:** docs commit follows this summary.

## Tracer gate

`type="tracer"` with an automated-only `<verify>` and `HUMAN_VERIFY_MODE=end-of-phase`: after the tracer, `npm run typecheck`, scoped biome and the production build passed and `grep -c "NOW SPINNING" .next/server/app/sessions/29.html` returned 1. `Tracer verified end-to-end — expanding`; no checkpoint. The same checks were re-run after Task 2.

## TDD Gate Compliance

- **RED** (`71a9567`): `lib/release.test.ts` against an empty stub `lib/release.ts` (returns `[]`, `NaN`, `""`, a wrong link). `npx tsx lib/release.test.ts` exited 1 with 24 failing cases, every one an assertion failure on the planned behaviour (no load, syntax or import errors, no unexpected green). Semantic assessment: the failures are the intended ones, one per case. Not run through `gsd_run check tdd-red-evidence`: the harness is a self-running `node:assert` script (the repo convention), not a TAP/JUnit report the classifier reads, and `workflow.tdd_mode` is off.
- **GREEN** (`14a29b6`): after the implementation all 24 pass. One test case (unordered input) first failed because the first implementation grouped by array index; it was changed to group by position (see decisions) and passed.
- **REFACTOR:** none needed.

## Decisions Made

- Group rounds by position, matching `positionLabel`, so a round header and its A-D labels can never disagree.
- Spin from the run-out restarts from the first pick; otherwise pressing Spin on the last pick would do nothing visible.
- Same-type ternary for Spin/Pause so focus survives the toggle.
- m:ss for individual track lengths.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Scoped lint instead of `npm run lint`**
- **Found during:** Task 1 and 2 verification
- **Issue:** `npm run lint` (`biome check .`) fails on 244 known pre-existing errors in `.planning/sketches/**` and `.claude/skills/sketch-findings-*/sources/**`.
- **Fix:** Ran `npx biome check app components lib scripts db` (clean) as instructed; did not touch `biome.json`.
- **Commit:** n/a (verification only)

**2. [Rule 2 - Missing critical] Keyframes and reduced-motion backstop in `app/globals.css`**
- **Found during:** Task 1
- **Issue:** The spinning record needs a `deck-spin` keyframe, and inline `animation`/`transition` styles can only be overridden for `prefers-reduced-motion` with `!important`. `app/globals.css` was not in the plan's file list.
- **Fix:** Added the keyframe and a reduced-motion rule (with scoped `biome-ignore` comments for the `!important`). `Deck` also reads a `reducedMotion` prop, which `DeckClient` now feeds from `matchMedia`.
- **Files modified:** `app/globals.css`, `components/deck/Deck.tsx`, `components/deck/DeckClient.tsx`
- **Commit:** `cefd2c8`, `73d1b2d`

**3. [Rule 2 - Missing critical] `formatTrackDuration` (m:ss)**
- **Found during:** Task 1
- **Issue:** The only formatter, `formatDuration`, rounds to whole minutes ("4m"), which reads wrongly for a single track.
- **Fix:** Added `formatTrackDuration` to `lib/duration.ts` with assertions in `lib/duration.test.ts`.
- **Commit:** `cefd2c8`

**4. [Rule 2 - Missing critical] Attribution-pending line kept**
- **Found during:** Task 1
- **Issue:** The old page showed an "Attribution pending" notice for unattributed sessions; the new `DeckSession` shape in the plan had no place for it.
- **Fix:** Added `attributionPending` to `DeckSession` and a muted line under the running order header, next to the no-cover-art note.
- **Commit:** `cefd2c8`

**5. Progress bar fills with the current pick** (plan text says `index/n`). The bar uses `(index + 1) / n` so it reaches the end on the last pick; at index 0 it would otherwise read empty while a record is on.

**Total deviations:** 4 auto-fixed (1 blocking, 3 missing-critical) plus 1 small interpretation. **Impact:** none on scope; all are small supporting changes.

## Known Stubs

None. (`lib/release.ts` was an empty stub only between the RED and GREEN commits.)

## Threat Flags

None. The two registered threats are mitigated: no raw-HTML injection in `Deck.tsx` (0 occurrences) and all deck text is React-escaped (T-05-15); `listenLink` accepts only `/^\d+$/` Apple ids and https YouTube hosts on an allow-list with no credentials, links use `target="_blank" rel="noopener noreferrer"`, and 8 unsafe URL cases are tested (T-05-16).

## Issues Encountered

None blocking. Headless Chrome screenshot (1300px, dark theme) confirmed the layout, centre label, prompts, chips, m:ss durations and the inverted current row.

## Next Phase Readiness

Ready for 05-09: the liner notes can use `linerNoteLines` (already tested) and `DeckSession.description` / `dateLong`; the phone now-playing bar needs the cover, title and controls already in `DeckClient`; `<ViewTransition name="disc-{n}">` is not yet on the record group.

## Self-Check: PASSED

- Files exist: Deck.tsx, DeckClient.tsx, NowPlaying.tsx, RunningOrder.tsx, release.ts, release.test.ts, session page.
- Commits exist: `cefd2c8`, `71a9567`, `14a29b6`, `73d1b2d`.
- `npx tsx lib/release.test.ts` and every `lib/*.test.ts` pass; typecheck, scoped biome and production build pass.
