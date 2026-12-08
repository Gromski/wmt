---
phase: 05-record-shop-redesign
plan: "14"
subsystem: ui
status: complete
tags: [analytics, year-shelf, trivia, show-filter, staff-picks-wall]

requires:
  - phase: 05-12
    provides: getWallRows / WallRow, genre families, StaffCard with data-person
  - phase: 05-13
    provides: HeadToHead data-pair rows, WildcardBin data-person rows
  - phase: 05-01
    provides: yearColors, .p-XX person scopes
  - phase: 05-07
    provides: components/ui/toggle-group.tsx
provides:
  - "lib/shelf-stats.ts: yearShelf, trendLine (under 3 years = holding steady), trivia, TriviaSticker (pure, tested)"
  - "YearShelf: year-colour tabs, per-person slots, focusable horizontal scroll region, trend lines"
  - "TriviaWall: rotated stickers linking to /sessions/{n}, person dot, motion-safe hover lift"
  - "ShowFilter: whitelisted ?show= chips mirrored onto html[data-show], with CSS that narrows the whole wall"
  - "The six Phase 4 analytics components deleted (D-16)"
affects: [phase-05 verification]

plan_head_before: 23a484d90c5d2ee66c905268db5b8d72866cfd55
plan_head_after: f834fd9f6f6add3b6cb50c1a164a729ab180118a

actuals:
  tokens: 12000
  tasks: 3
  commits: 5

tech-stack:
  added: []
  patterns:
    - "Filter by data attribute: the client mirrors ?show= onto <html data-show>; fixed CSS hides [data-person] / [data-pair] that do not match, so the page stays statically prerendered and no component knows about the filter"
    - "Trivia returns only facts the data supports, each with who / sessionNumber / big / head / body; only the closing wry line is templated"

key-files:
  created:
    - lib/shelf-stats.ts
    - lib/shelf-stats.test.ts
    - components/analytics/YearShelf.tsx
    - components/analytics/TriviaWall.tsx
    - components/analytics/ShowFilter.tsx
  modified:
    - app/analytics/page.tsx
    - app/globals.css
  deleted:
    - components/analytics/EraBarChart.tsx
    - components/analytics/OverlapHeatmap.tsx
    - components/analytics/TasteProfileRadar.tsx
    - components/analytics/TopArtistsBarChart.tsx
    - components/analytics/WildcardRanking.tsx
    - components/analytics/WrappedCard.tsx

key-decisions:
  - "Trivia repeats use lib/repeats repeatKey / buildRepeatIndex (stats unchanged; the sketch's stricter normaliser is not ported), so the most-replayed count is distinct sessions"
  - "Trivia stickers are emitted only when the data supports them: no repeats gives no replay/encore/cross/total-time sticker, no one-off artists gives no one-off share sticker"
  - "The Show filter lives in the URL (?show=, five whitelisted values) and on <html data-show>; the Suspense fallback renders the same chips with All selected so /analytics stays static"
  - "The cross-person repeat sticker reads 'the only song ...' only when exactly one such song exists; several become a count sticker"

requirements-completed: [SC-6]

coverage:
  - id: D1
    description: "yearShelf columns, per-person slots, rounded averages, 5-cover cap and the trend rule (1984 to 1991 getting newer, -5 digging further back, under 3 steady) are tested"
    requirement: SC-6
    verification:
      - kind: unit
        ref: "npx tsx lib/shelf-stats.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "trivia stickers are computed from the rows: a song in three sessions reports 3x, no repeats gives no repeat stickers, longest/shortest, span, gap, runtime, lead-offs and attendance are tested"
    requirement: SC-6
    verification:
      - kind: unit
        ref: "npx tsx lib/shelf-stats.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "/analytics prerenders the Show chips, year shelf and trivia wall in the specified order, and the six Phase 4 components are gone with every lib stats test still passing"
    requirement: SC-6
    verification:
      - kind: other
        ref: "all lib/*.test.ts; npm run typecheck; npx biome check app components lib scripts db types; npm run build; curl on next start (200 for /analytics, ?show=JS, ?show=evil)"
        status: pass
    human_judgment: true
    rationale: "Interactive filtering, day/night, 375px reflow, sideways scrolling of the year shelf and the final visual assembly of the wall need a browser"
---

# Phase 5 Plan 14: Year shelf, trivia wall and Show filter Summary

**/analytics is now the full staff-picks shelf: a data-driven year shelf with trend lines, a trivia sticker wall computed from the wall rows, and a whitelisted `?show=` person filter driven by data attributes and fixed CSS, with the six Phase 4 analytics components retired.**

## Performance

- **Duration:** about 30 min (start to SUMMARY)
- **Tasks:** 3 of 3
- **Files:** 13 (5 created, 2 modified, 6 deleted)

## Accomplishments

- `lib/shelf-stats.ts`: `yearShelf(rows)` (one column per session year ascending, slots only for people who picked that year, top genre family, rounded average release year, up to 5 covers), `trendLine(rows, initials)` (first vs last active year; under 3 years of change is "holding steady"), and `trivia(rows)` with the `TriviaSticker` type.
- `YearShelf`: columns in `yearColors(year)` tabs inside a focusable `overflow-x-auto` region labelled "Year shelf"; slots carry the person spine, initials and first name (never colour alone), italic top family and `{n} picks · avg '{yy}`; a trend line per person ("Jon is getting newer: '84 → '91").
- `TriviaWall`: rotated stickers (alternating -1.2 and +1.2deg), links to `/sessions/{n}` built only from integer session numbers, a person dot, big number, headline, italic line; hover and focus straighten and lift only under `motion-safe:`.
- `ShowFilter`: `ToggleGroup` All / MW / JG / JS / IT, `?show=` whitelist, `router.replace` (All removes the param), effect sets and cleans `document.documentElement.dataset.show`. Rendered under the sign in `<Suspense>` so the route stays statically prerendered (`○ /analytics`).
- `app/globals.css`: per-person `html[data-show]` rules hide non-matching `[data-person]` and `[data-pair]`, and a single remaining card is `grid-template-columns: 1fr; max-width: 720px` (`staff-grid` added to the card grid).
- Deleted EraBarChart, OverlapHeatmap, TasteProfileRadar, TopArtistsBarChart, WildcardRanking and WrappedCard; `lib/analytics.ts`, `similarity.ts`, `wrapped.ts`, `repeats.ts` and their tests stay (D-16).
- Real archive output (prerendered): "Life on Mars" replayed 3x (sessions 12, 17, 27), 4/4 for Prince, longest pick 18:34, widest session 81 years (session 27), 209-day gap before session 26, Jon missed sessions 25, 28 and 32.

## Task Commits

1. Task 1 (tracer): `74ce116` feat(05-14): year shelf with trend lines on /analytics
2. Task 2 RED: `b2c57a5` test(05-14): failing tests for the trivia stickers
3. Task 2 GREEN: `4012b8f` feat(05-14): implement trivia facts from the wall rows
4. Task 2 UI: `f175856` feat(05-14): trivia sticker wall on /analytics
5. Task 3: `f834fd9` feat(05-14): Show filter, and retire the six Phase 4 analytics components

## TDD / RED evidence

- RED (`b2c57a5`): `npx tsx lib/shelf-stats.test.ts` exited 1 with `AssertionError [ERR_ASSERTION]: other facts still exist without repeats` from `runTrivia`, after the year-shelf and trend assertions had passed. The RED commit carried a `trivia()` skeleton returning `[]` plus the `TriviaSticker` type so the test failed on the planned behaviour (no stickers) instead of on a missing export. Semantic assessment: the target test executed and failed on a planned assertion, not an import, syntax or fixture fault. The project's runner is a plain tsx script, so `gsd_run check tdd-red-evidence` (TAP/JUnit) was not applicable; the real console output is the evidence.
- GREEN (`4012b8f`): all assertions pass on the first implementation run. No refactor commit.
- Task 1 is `type="tracer"`, not `tdd="true"`: its tests and implementation went in one commit.

## Tracer gate

After Task 1, `<verify>` re-ran clean (shelf-stats tests, typecheck, scoped biome, build, `aria-label="Year shelf"` present in `.next/server/app/analytics.html`), so the tracer was logged as verified end-to-end and expansion proceeded.

## Deviations from Plan

**1. [Verification scope] Lint run scoped, not `npm run lint`**
- `npm run lint` (`biome check .`) fails repo-wide on pre-existing errors in `.planning/sketches/**` and `.claude/skills/sketch-findings-*/sources/**` (recorded in the phase notes). Verified with `npx biome check app components lib scripts db types` (clean); biome.json untouched.

**2. [Rule 3 - Blocking] Year shelf scroll region needed `section` plus attribute-level biome-ignore**
- Biome rejects `role="region"` on a `div` (`useSemanticElements`) and `tabIndex` on a non-interactive element. Used `<section aria-label="Year shelf">` with the same `noNoninteractiveTabindex` ignore the Gatefold liner-notes region already uses, since UI-SPEC requires a focusable scroll region. Commit `74ce116`.

**3. [Rule 3 - Blocking] RED commit carried a skeleton `trivia()`**
- Without a `trivia` export the RED run would have failed on an import error (INVALID_RED). The skeleton returns no stickers and was replaced in GREEN. Commit `b2c57a5`.

**4. [Scope detail] Gap sticker links to the later session, and the wry lines are conditional where a flat claim could be false**
- The "only ever appear once" line says "A group that does not like to repeat itself." only at 50% or more (88% on the real data) and "The rest keep coming back." otherwise; the total-time sticker drops the sketch's "more than a whole session's worth" claim. Every number is still computed.

**Total deviations:** 4 (1 verification scope, 2 blocking, 1 copy detail). **Impact:** none on scope.

## Known Stubs

None. The `trivia()` skeleton existed only between `b2c57a5` and `4012b8f`.

## Threat Flags

None. No new endpoints, auth paths or schema. T-05-25 (`?show=` whitelisted to All/MW/JG/JS/IT, anything else is All, value only lands in a data attribute matched by fixed selectors; `?show=evil` returns 200 and renders All) and T-05-32 (sticker links only from integer session numbers, React-escaped text, covers only through `artworkUrl()` on `isAppleArtworkTemplate` values) are mitigated. No packages installed.

## Verification

- `for f in lib/*.test.ts; do npx tsx "$f"; done`: all pass
- `npm run typecheck`: pass
- `npx biome check app components lib scripts db types`: pass
- `DATABASE_URL=file:data/archive.db BETTER_AUTH_SECRET=local-build-check npm run build`: pass, `/analytics` still `○` static
- Acceptance: `holding steady` in lib/shelf-stats.ts, `aria-label="Year shelf"` in YearShelf (1) and in the prerendered HTML (1), `repeatKey` and `TriviaSticker` in lib/shelf-stats.ts, the six deleted files 0, `data-show` in globals.css (10), `useSearchParams` in ShowFilter (2), similarity / wrapped / analytics / repeats tests present
- `next start` on port 3917 (stopped afterwards): `/analytics`, `/analytics?show=JS` and `/analytics?show=evil` all 200

## Outstanding for a human

Task 3's `<human-check>` was not run in a browser: day and night, 375px, picking pairs in the head-to-head, clicking each Show chip, loading `/analytics?show=JS` directly, Tab order, sideways scroll and focus on the year shelf, sticker links. It rolls into the phase-level manual checklist across all plans. Two things to look at there: with one person shown the head-to-head's selected pair may be one that does not involve them (only the pair list is narrowed, as planned), and a year column with no slot left after filtering shows only its tab.

## Next

Phase 05 is complete (14 of 14 plans); ready for phase verification.

## Self-Check: PASSED

- FOUND: lib/shelf-stats.ts, lib/shelf-stats.test.ts, components/analytics/YearShelf.tsx, components/analytics/TriviaWall.tsx, components/analytics/ShowFilter.tsx, app/analytics/page.tsx, app/globals.css
- Deleted as intended: the six Phase 4 components
- FOUND commits: 74ce116, b2c57a5, 4012b8f, f175856, f834fd9
