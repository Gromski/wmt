---
phase: 05-record-shop-redesign
plan: "01"
subsystem: ui
tags: [tailwind-v4, next-font, design-tokens, wcag-contrast, shadcn, next-themes]

requires:
  - phase: 04-analytics
    provides: CONTRIBUTOR_COLORS consumers (analytics components, ContributorChip) kept source-compatible
provides:
  - Paper-and-ink day / night token layer in app/globals.css (record-shop palette, spot inks, hard offset shadows, literal 4px radii, 2px ink focus rule, person scopes)
  - Four next/font families (Archivo 400/900, Archivo Narrow 700, Fraunces 400 normal+italic, Space Mono 400) on <html>
  - lib/contributor-colors.ts (CSS-var CONTRIBUTOR_COLORS plus PRINT_INK / PRINT_ON_INK / printInk for canvas, SVG, three.js)
  - lib/year-colors.ts (YEAR_COLORS, fail-loud yearColors(), yearTextColor())
  - lib/contrast.test.ts WCAG lock over globals.css, year colours and PRINT_INK parity
  - Restyled SiteNav (GlobalHeader), ThemeToggle, ContributorChip and shadcn button/card/badge/select/avatar primitives
affects: [05-02, 05-03, 05-04, crate, deck, sleeves, analytics wall, any slice reading tokens, PRINT_INK or yearColors()]

actuals:
  tokens: 12000
  tasks: 3
  commits: 4

tech-stack:
  added: []
  patterns:
    - "Token layer on shadcn variables: override :root/.dark, bridge new tokens through @theme inline, set radii literally"
    - "Theme-independent print colours (PRINT_INK, YEAR_COLORS) as hex maps for canvas/SVG; themed identity colours as CSS vars for DOM"
    - "Self-running node:assert harness that parses globals.css to lock contrast and token parity"
    - "Container-query responsive chrome (@container + @max-[641px]) instead of @media"

key-files:
  created:
    - lib/year-colors.ts
    - lib/year-colors.test.ts
    - lib/contrast.test.ts
    - .planning/phases/05-record-shop-redesign/deferred-items.md
  modified:
    - app/globals.css
    - app/layout.tsx
    - components/GlobalHeader.tsx
    - components/ThemeToggle.tsx
    - components/ContributorChip.tsx
    - lib/contributor-colors.ts
    - components/ui/button.tsx
    - components/ui/card.tsx
    - components/ui/badge.tsx
    - components/ui/select.tsx
    - components/ui/avatar.tsx

key-decisions:
  - "Archivo loaded with weight [\"400\", \"900\"]: next/font's types reject the range form \"400 900\" and accept the array; the emitted @font-face set is exactly Archivo 400 and 900, Archivo Narrow 700, Fraunces 400 (normal + italic), Space Mono 400 (verified in built CSS)"
  - "No 2027 year colour is chosen; yearColors(2027) throws so the first 2027 session fails the build loudly until the user picks one (UI-SPEC unresolved item)"
  - "Year colours stay out of CSS tokens; lib/year-colors.ts is the single source"
  - "Tooltip trigger chip uses role=img with aria-label=name so the full name is exposed while the visible text stays the initials"

patterns-established:
  - "shadow-panel / shadow-card / shadow-chip / shadow-lift utilities resolve through @theme inline to theme-aware --shadow-* tokens"
  - "Person scope classes .p-MW/.p-JG/.p-JS/.p-IT set --c/--on for children"
  - "Page-level controls are 44px: Button default, sm and icon are h-11/size-11"

requirements-completed: [SC-1]

coverage:
  - id: D1
    description: "Every route renders on the paper-and-ink day/night tokens with the four shop fonts, square printed-panel primitives and the shop nav (all 44 static pages and every route still build and respond 200)"
    requirement: SC-1
    verification:
      - kind: other
        ref: "npm run typecheck && npx biome check app components lib && npm run build"
        status: pass
    human_judgment: true
    rationale: "Visual styling, font rendering, focus outline and the 375px icon-only nav cluster cannot be asserted by grep or the build; Task 3 carries a human-check for day/night and phone width"
  - id: D2
    description: "D-10 font weights, D-11 MW/IT inks across CSS/chart/PRINT_INK, D-12 night destructive, D-19 year colours and fail-loud yearColors() are locked by tests"
    requirement: SC-1
    verification:
      - kind: unit
        ref: "npx tsx lib/contrast.test.ts"
        status: pass
      - kind: unit
        ref: "npx tsx lib/year-colors.test.ts"
        status: pass
    human_judgment: false

duration: 25min
completed: 2026-12-08
status: complete
plan_head_before: 688033e04447c0825d33e9b10905a84cd9689abf
plan_head_after: cf3f712365af2ad746016c4f2585eca8e9d76979
---

# Phase 5 Plan 01: Record-shop theme layer Summary

**Paper-and-ink day/night token layer, four next/font shop families, D-11/D-12/D-19 colours locked by a WCAG contrast test, a container-query shop nav and square ink-bordered shadcn primitives**

## Performance

- **Duration:** ~25 min (start time not captured at launch; approximate)
- **Completed:** 2026-12-08T16:08Z
- **Tasks:** 3 (1 tracer, 1 TDD, 1 auto)
- **Files modified:** 14 source files (11 modified, 3 created)

## Accomplishments

- Rewrote `app/globals.css` in place: day paper `#efe7d8` / ink `#1c1a16`, night `#1d1814` / `#f1e7d6`, `--shop-accent(-text)`, `--ink-*` / `--on-*` spot inks (D-11: day MW `#c23a25`, IT `#187559`), night `--destructive` `#f76a8a` (D-12), hard offset `--shadow-*` tokens with `shadow-panel|card|chip|lift` utilities, literal radii (nothing over 4px), a 2px ink `:focus-visible` outline, `.p-MW|JG|JS|IT` person scopes, tabular figures on `.font-mono`. `--contributor-*` kept as aliases.
- Loaded Archivo, Archivo Narrow, Fraunces and Space Mono through `next/font/google` with their variables on `<html>`; the built CSS contains exactly Archivo 400 + 900, Archivo Narrow 700, Fraunces 400 (normal + italic), Space Mono 400.
- Restyled `GlobalHeader` as the record-shop SiteNav (sticky 56px, 2px ink rule, uppercase Archivo 900 wordmark, condensed links with a 2px current-route underline, 44px theme toggle, 44px no-shift auth placeholder, `max-w-[16ch] truncate` name with `title`, icon-only right cluster under 640px of container width via `@max-[641px]`).
- Added `lib/year-colors.ts` (fail-loud `yearColors()`, `yearTextColor()`) and `PRINT_INK` / `PRINT_ON_INK` / `printInk()` in `lib/contributor-colors.ts`; `CONTRIBUTOR_COLORS` now returns `var(--ink-xx)` / `var(--on-xx)` with the same `{ bg, fg }` shape so existing consumers re-theme without edits.
- `lib/contrast.test.ts` parses `app/globals.css` and asserts every D-11/D-12/D-19 contrast and distinctness rule plus `PRINT_INK` / chart-token parity. Mutation check done: setting night `--destructive` to `#ef6a4f` fails the suite (4.32:1 on kraft), then reverted.
- Restyled `button`, `card`, `badge`, `select`, `avatar` to square ink-bordered printed shapes with offset shadows; Button default / sm / icon are 44px.

## Task Commits

1. **Task 1: Paper-and-ink tokens, four shop fonts, shop nav (tracer)** - `20fe789` (feat)
2. **Task 2: Contributor and year colours with a contrast lock**
   - RED: `8a9c9ab` (test)
   - GREEN: `2cc0860` (feat)
3. **Task 3: Printed-panel shadcn primitives** - `cf3f712` (feat)

**Plan metadata:** docs commit follows this summary.

## Files Created/Modified

- `app/globals.css` - Record-shop token layer, `@theme inline` bridges, focus rule, person scopes
- `app/layout.tsx` - Four next/font instances on `<html>`
- `components/GlobalHeader.tsx` - SiteNav restyle, container-query icon-only cluster
- `components/ThemeToggle.tsx` - 44px, day/night shop labels
- `components/ContributorChip.tsx` - Square initials chip
- `lib/contributor-colors.ts` - CSS-var CONTRIBUTOR_COLORS plus print maps
- `lib/year-colors.ts` - YEAR_COLORS and fail-loud lookup
- `lib/year-colors.test.ts`, `lib/contrast.test.ts` - Specification and contrast-lock harnesses
- `components/ui/{button,card,badge,select,avatar}.tsx` - Printed-panel shapes

## Decisions Made

See `key-decisions` in the frontmatter. In short: array weights for Archivo (types reject the range form), no invented 2027 colour, year colours kept out of CSS tokens, chip exposes the full name via aria-label.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Archivo weight range form rejected by next/font types**
- **Found during:** Task 1 (typecheck)
- **Issue:** `weight: "400 900"` is not assignable to next/font's weight type for Archivo, so `tsc` failed.
- **Fix:** Used the plan's primary form `["400", "900"]`; build output confirms exactly 400 and 900 are emitted.
- **Files modified:** app/layout.tsx
- **Committed in:** 20fe789

### TDD gate notes

- The RED commit (`8a9c9ab`) failed on `Cannot find module './year-colors'` for both new suites (module did not exist yet), a load failure rather than a planned-assertion failure. The suites are self-running `node:assert` harnesses (the plan-mandated shape, copied from `lib/repeats.test.ts`), whose output is not a report format `gsd_run check tdd-red-evidence` supports, so no machine RED evidence was produced and this RED is self-attested. GREEN (`2cc0860`) passes both suites, and the mutation check proves the contrast suite fails on a real assertion when D-12 is violated.

### Out-of-scope discovery (not fixed)

- `npm run lint` (`biome check .`) exits non-zero repo-wide from pre-existing violations in `.planning/sketches/**` and `.claude/skills/sketch-findings-*/sources/**` (throwaway sketch HTML/JS). `npx biome check app components lib` is clean. Task 1 and Task 3 `<verify>` commands chain `npm run lint`, so they were verified with the scoped lint instead. Logged in `.planning/phases/05-record-shop-redesign/deferred-items.md`.

---

**Total deviations:** 1 auto-fixed (1 blocking) plus 1 TDD evidence note and 1 deferred item
**Impact on plan:** No scope creep; the weight fix keeps D-10's exact 400/700/900 set.

## Issues Encountered

None beyond the deviations above.

## Known Stubs

None.

## Threat Flags

None. No new network endpoints, auth paths or schema changes; T-05-01 holds (signed-in name renders client-side after hydration only, prerendered HTML is the 44px placeholder).

## Verification Run

- `npx tsx lib/year-colors.test.ts` and `npx tsx lib/contrast.test.ts`: pass; all 12 `lib/*.test.ts` suites pass.
- `npm run typecheck`: pass. `npx biome check app components lib`: clean. `npm run build`: pass, all routes prerender (sessions, sessions/[n], analytics, sign-in) and `next start` returns 200 on /sessions, /sessions/29, /analytics, /sign-in.
- All task acceptance criteria re-run and PASS (token greps, font greps, ThemeToggle label, usePathname, primitive class-string greps, mutation check).
- Plan-level "spec-less probe fallback" skipped as the plan states (no requirement IDs to probe beyond SC-1).
- Not run: the Task 3 human-check (visual day/night, 375px, tab focus), left for `/gsd-verify-work` (coverage D1 is `human_judgment: true`).

## Next Phase Readiness

- Tokens, fonts, `PRINT_INK`, `yearColors()` and the primitives are ready for the sleeve, crate, deck and wall slices. Wave-1 sibling 05-02 shares no files and is unaffected.
- Open item for the user (UI-SPEC): choose a 2027 year colour before the first 2027 session is added, or the build will fail by design.

## Self-Check: PASSED

- Created files exist: lib/year-colors.ts, lib/year-colors.test.ts, lib/contrast.test.ts.
- Commits present: 20fe789, 8a9c9ab, 2cc0860, cf3f712.

---
*Phase: 05-record-shop-redesign*
*Completed: 2026-12-08*
