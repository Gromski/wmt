---
phase: 05-record-shop-redesign
plan: "03"
subsystem: ui
tags: [canvas-2d, sleeves, next-font, apple-artwork, intersection-observer]

requires:
  - phase: 05-01
    provides: yearColors(), PRINT_INK / printInk(), shop fonts as CSS variables on <html>
  - phase: 05-02
    provides: tracks.artwork_url templates, artworkUrl() / ARTWORK_SIZES
provides:
  - lib/sleeve-title.ts deriveSleeveTitle (D-06) and catalogueNumber, locked against all 33 real themes
  - lib/sleeve-layout.ts pure sleeve model, builder, geometry, positionLabel, wrapWords, fitTitle (never null), tileTreatment
  - components/sleeve/sleeve-cache.ts font gate, CORS image loader (6 in flight), Canvas 2D painter, per-session 512px canvas cache with subscribe
  - components/sleeve/SleeveCanvas.tsx SSR-sized canvas, optional lazy paint
  - Sleeves on every /sessions grid card and as the session page hero
affects: [05-04, 05-05, crate, gatefold, deck, shelf, any consumer of getSleeve()/SleeveSession]

actuals:
  tokens: 13400
  tasks: 3
  commits: 4

tech-stack:
  added: []
  patterns:
    - "Pure layout module (relative imports only) tested bare under tsx; DOM painter kept in a client-only cache module"
    - "Per-session cached 512px canvas shared by display canvases via drawImage plus a subscribe/notify repaint"
    - "Font gate reads next/font families from CSS variables rather than hard-coding names"
    - "Image loader with in-flight cap, crossOrigin set before src, failed URLs fall back to picker-colour tiles"

key-files:
  created:
    - lib/sleeve-title.ts
    - lib/sleeve-layout.ts
    - lib/sleeve-title.test.ts
    - lib/sleeve-layout.test.ts
    - components/sleeve/sleeve-cache.ts
    - components/sleeve/SleeveCanvas.tsx
  modified:
    - app/sessions/page.tsx
    - app/sessions/[sessionNumber]/page.tsx
    - components/SessionCard.tsx

key-decisions:
  - "Sleeve footer and spine are drawn in the year colours on a full-sleeve year-colour field (as in the validated sketch), with paper and ink used for the track-count stamp; the plan's 'paper and ink' wording is satisfied by the stamp and base fill"
  - "Month names come from a fixed MONTHS table shared by the title fallback and the date label; en-GB ICU prints September as SEPT"
  - "getSleeve() is synchronous and returns the cached canvas immediately; it paints as soon as fonts are ready (immediately if already loaded) and repaints through a rAF-coalesced notify as each cover resolves"
  - "SleeveCanvas size accepts number | string so the grid card can fill its width with '100%'"

requirements-completed: [SC-2]

coverage:
  - id: D1
    description: "deriveSleeveTitle maps all 33 real themes to the RESEARCH table (S29 Complete Nonsense, five prompt-first fallbacks, S26 Sex, S30, S4), always <= 45 chars"
    requirement: SC-2
    verification:
      - kind: unit
        ref: "npx tsx lib/sleeve-title.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "Pure sleeve model: builder (17-track, 3-picker, undated, 2027 throws), positionLabel, tileTreatment, wrapWords forced breaks, fitTitle never null and <= 2 lines"
    requirement: SC-2
    verification:
      - kind: unit
        ref: "npx tsx lib/sleeve-layout.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "Session pages prerender with the derived sleeve label; sleeves paint on the session page and the /sessions grid from real covers with the shop fonts, YouTube, missing-art and short-session treatments"
    requirement: SC-2
    verification:
      - kind: other
        ref: "npm run typecheck; biome check app components lib scripts db; DATABASE_URL=file:data/archive.db npm run build; grep 'Sleeve for WMT 029: Complete Nonsense' .next/server/app/sessions/29.html"
        status: pass
    human_judgment: true
    rationale: "Canvas painting, font readiness and image loading only happen in a real browser. Headless Chrome screenshots of /sessions grid, /sessions/5 and /sessions/29 were inspected and look right, but cross-browser behaviour, DevTools CORS/tainted-canvas errors and the no-layout-shift check were not observed; left for /gsd-verify-work"

duration: 55min
completed: 2026-12-08
status: complete
plan_head_before: 92733d6aea64a446209171caf7f1908b9fa9f5bc
plan_head_after: 18fc7a9ee4d2479ca76c2491c6521b3de4e84cc9
---

# Phase 5 Plan 03: Label-house mosaic sleeves Summary

**Every session now has a Canvas 2D mosaic sleeve built from its real Apple covers, with a theme-derived vertical spine title, shop fonts behind a load gate, and a per-session canvas cache, shown on the /sessions grid and as the session page hero**

## Performance

- **Duration:** ~55 min (start time not captured at launch; approximate)
- **Completed:** 2026-12-08
- **Tasks:** 3 (1 tracer, 1 TDD, 1 auto)
- **Files:** 9 (6 created, 3 modified)

## Accomplishments

- `deriveSleeveTitle` (D-06) implemented from the RESEARCH reference and asserted against all 33 real themes, with the named S29, S11/17/18/27/33, S26, S30 and S4 cases explicit. No `sleeve_title` column exists (D-05).
- Pure `sleeve-layout.ts`: builder keeps every track while the mosaic draws the first 16, round size from the distinct pickers (3 for S25/S28/S32), `positionLabel` with a bonus E side, `fitTitle` ported from the sketch but never null (falls back to minSize with an ellipsis on the last line, Pitfall 7).
- Client `sleeve-cache.ts`: font gate over Archivo 900 / Archivo Narrow 700 / Space Mono 400 read from the CSS variables, loader capped at 6 in flight with `crossOrigin = "anonymous"` before `src`, painter (tiles first, 4-unit picker strips, YouTube tile, picker-colour position-label tile for pending/failed art, 25% accent empty tiles, "{n} TRACKS" stamp, spine, footer), and the cached 512px canvas per session with `subscribeSleeve`.
- `SleeveCanvas` renders an SSR-sized fixed-aspect canvas, paints only in effects, and with `lazy` waits for an `IntersectionObserver` (rootMargin 200px) before touching the cache.
- /sessions grid cards lead with a lazy sleeve; the session page has a 320px sleeve hero beside the title block and a muted "Cover art isn't available for this session yet." note when no track has artwork.
- Browser check via headless Chrome against `next start`: S29 reads "Complete Nonsense" with all 16 real covers; S5 shows 4 covers, 12 tinted tiles and a "4 TRACKS" stamp; S32 shows "12 TRACKS" and 3 pick squares; S33 shows a "YT" tile; the grid fills in with covers and no layout jump in the screenshot.

## Task Commits

1. **Task 1: One sleeve end to end (tracer)** - `4e3af0e` (feat)
2. **Task 2: 33-theme title tests and sleeve edge cases**
   - RED: `f8413ca` (test)
   - GREEN: `9cf3806` (fix)
3. **Task 3: Sleeves on every /sessions card, painted lazily** - `18fc7a9` (feat)

**Plan metadata:** docs commit follows this summary.

## Tracer gate

`type="tracer"` with an automated-only verify and `HUMAN_VERIFY_MODE=end-of-phase`: typecheck, scoped lint, build and the prerendered-label grep were re-run after the commit and passed (grep count 1), so expansion proceeded with no checkpoint.

## TDD Gate Compliance

- RED `f8413ca`: `lib/sleeve-title.test.ts` failed on `AssertionError: 'WMT 005\nSEPT 2023' !== 'WMT 005\nSEP 2023'` (a planned assertion on the fallback month, not an import or load failure). GREEN `9cf3806` fixed it with a fixed month table. Valid cycle.
- `lib/sleeve-layout.test.ts` and the other 33-theme assertions passed on first run: the tracer (Task 1) wrote the pure modules and the painter edge cases whole, so those tests were unexpected-green by construction, not wrong tests. The suites are plain `node:assert` harnesses (repo convention), not a TAP/JUnit report, so `gsd_run check tdd-red-evidence` was not applicable and `workflow.tdd_mode` is off.

## Files Created/Modified

- `lib/sleeve-title.ts` - D-06 derive rule, `catalogueNumber`, shared `MONTHS`
- `lib/sleeve-layout.ts` - Types, builder, geometry constants, `positionLabel`, `wrapWords`, `fitTitle`, `tileTreatment`
- `components/sleeve/sleeve-cache.ts` - Font gate, image loader, painter, per-session cache
- `components/sleeve/SleeveCanvas.tsx` - Display canvas with optional lazy paint
- `lib/sleeve-title.test.ts`, `lib/sleeve-layout.test.ts` - Specification harnesses
- `app/sessions/page.tsx` - Per-session `buildSleeveSession` with titles, artwork, YouTube
- `components/SessionCard.tsx` - `sleeve` on the payload, sleeve-first card
- `app/sessions/[sessionNumber]/page.tsx` - Sleeve hero and the no-cover-art note

## Decisions Made

See `key-decisions` in the frontmatter.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Scoped lint and explicit build env instead of bare `npm run lint` / `npm run build`**
- **Found during:** Task 1 and Task 3 verify
- **Issue:** `npm run lint` fails on 244 pre-existing errors in `.planning/sketches/**` and `.claude/skills/sketch-findings-*/sources/**` (deferred-items.md, from 05-01). A bare `npm run build` needs `DATABASE_URL` and `BETTER_AUTH_SECRET`.
- **Fix:** Used `npx biome check app components lib scripts db` and `DATABASE_URL=file:data/archive.db BETTER_AUTH_SECRET=local-build-check npm run build`. biome.json untouched.

**2. [Rule 1 - Bug] September fallback month rendered "SEPT"**
- **Found during:** Task 2 (RED test)
- **Issue:** `toLocaleDateString("en-GB", { month: "short" })` yields "Sept", disagreeing with the date label and the intended 3-letter style.
- **Fix:** Fixed `MONTHS` table, shared by the title fallback and `dateLabel`.
- **Files modified:** lib/sleeve-title.ts, lib/sleeve-layout.ts
- **Committed in:** 9cf3806

**3. [Rule 3 - Blocking] `"letterSpacing" in ctx` narrowed the context to `never`**
- **Found during:** Task 1 (typecheck)
- **Fix:** Cast the context to `object` for the feature test, keeping the per-character fallback.
- **Committed in:** 4e3af0e

### Sequencing note

The painter edge cases the plan lists under Task 2 (YouTube tile, empty-tile tint, "{n} TRACKS" stamp, per-picker squares) and the `lazy` IntersectionObserver the plan lists under Task 3 were written in the Task 1 painter/component rather than as later edits; Tasks 2 and 3 added tests and wiring only.

---

**Total deviations:** 3 auto-fixed (1 bug, 2 blocking) plus 1 sequencing note
**Impact on plan:** None on scope; the RESEARCH title table was matched exactly, with no changes to any expected string.

## Issues Encountered

- Cosmetic, from the validated sketch design: in 2021 sessions the JG pick square (`#2747b0`) is the same colour as the 2021 sleeve background, so only its initials show (S5). Not changed; flagged for design review.
- The "{n} TRACKS" stamp sits at the centre of the empty rows, so for sessions with 13-15 tracks (S26 has 15) it overlaps the last row of art slightly.
- The grid markup is not in the prerendered `/sessions` HTML (the existing `ArchiveClient` is inside a `Suspense` with `useSearchParams`, so the static HTML is the "Loading sessions" fallback); sleeves appear on hydration. Pre-existing structure, unchanged here.

## Known Stubs

None.

## Threat Flags

None beyond the plan's register. T-05-07: image URLs are built only by `artworkUrl()` from allow-listed templates and assigned to `Image.src`; titles reach the DOM only as React-escaped `aria-label` text. T-05-09: `crossOrigin` set before `src`, 6-in-flight cap, lazy painting, failed images fall back to picker tiles.

## Next Phase Readiness

`getSleeve()` / `subscribeSleeve()` and `SleeveSession` (with every track) are ready for the crate textures, gatefold and shelf. Human-check items for `/gsd-verify-work`: DevTools Network/Console in a real browser (no CORS or tainted-canvas errors, 160px mzstatic requests), first-paint font behaviour, S6 track 4 missing-art tile, and S25 3-square pick order.

## Self-Check: PASSED

- Files exist: lib/sleeve-title.ts, lib/sleeve-layout.ts, lib/sleeve-title.test.ts, lib/sleeve-layout.test.ts, components/sleeve/sleeve-cache.ts, components/sleeve/SleeveCanvas.tsx.
- Commits 4e3af0e, f8413ca, 9cf3806, 18fc7a9 present on main.
- All `lib/*.test.ts` suites pass; typecheck, scoped biome and the production build pass; acceptance greps (buildSleeveSession, crossOrigin, sleeve_title == 0, prerendered "Sleeve for WMT 029: Complete Nonsense", SleeveCanvas in SessionCard, artworkUrl in sessions page, IntersectionObserver, cover-art note, TRACKS) all PASS.

---
*Phase: 05-record-shop-redesign*
*Completed: 2026-12-08*
