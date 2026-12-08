---
phase: 05-record-shop-redesign
plan: "07"
subsystem: ui
tags: [shelf, masthead, toggle-group, search, prerender, shadcn, tailwind-container-queries]

requires:
  - phase: 05-05
    provides: ArchiveClient view state (crate default, fallback notice), lib/crates.ts groupIntoCrates
  - phase: 05-03
    provides: SessionCardPayload.sleeve (catalogue, title, dateLabel, year) and SleeveCanvas lazy
  - phase: 05-04
    provides: restyled table header and printed-panel conventions
  - phase: 05-01
    provides: yearColors, ContributorChip, font and shadow tokens
provides:
  - Masthead (display title, 2px ink rule, Fraunces strapline) with a data-built strapline (lib/strapline.ts)
  - ShelfView, a server-renderable sleeve grid used as the Suspense fallback, so prerendered /sessions is a working shelf of links
  - SessionCard restyled as the shelf sleeve tile
  - shop-styled toggle, toggle-group, skeleton and input primitives
  - ArchiveClient with segmented view switcher, ?q= search, shop empty states and restyled table
  - SessionTimeline with year-coloured divider tabs and sleeve panels
affects: [05-08, analytics-masthead, gatefold]

actuals:
  tokens: 9500
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns:
    - "Prerendered fallback: the Suspense fallback of a useSearchParams island is the same server-renderable view (ShelfView), so the static HTML is usable before JS"
    - "Search-driven view memory without extra state: the chosen view stays in ?view=, the rendered view is derived (crate + non-empty query = grid), so clearing the query restores it"
    - "Container-query grid: page main is an @container, columns follow @[640px]/@[900px]/@[1040px]"

key-files:
  created:
    - components/Masthead.tsx
    - components/shelf/ShelfView.tsx
    - components/ui/toggle.tsx
    - components/ui/toggle-group.tsx
    - components/ui/skeleton.tsx
    - components/ui/input.tsx
    - lib/strapline.ts
    - lib/strapline.test.ts
  modified:
    - app/sessions/page.tsx
    - components/ArchiveClient.tsx
    - components/SessionCard.tsx
    - components/SessionTimeline.tsx

key-decisions:
  - "shadcn registry files were written by hand, not installed by the CLI: the CLI (4.11) tried `npm install cn` because the registry source imports `cn` from a placeholder module `cn`; that package is not in package.json, so per T-05-SC it was declined and the official registry source was added with the import pointed at the repo's `@/lib/utils`"
  - "View memory is derived, not stored: ?view= keeps the visitor's choice and a non-empty query only changes what is rendered, so no extra state can drift"
  - "Table and timeline use the sleeve's own catalogue/title/dateLabel, so every view reads the same WMT number, title and date format"
  - "Strapline built by lib/strapline.ts (testable, singular/plural aware) rather than inline in the page"

patterns-established:
  - "Shop empty state: printed panel (2px ink border, shadow-panel), Archivo 900 uppercase heading, muted body, optional ghost action"
  - "Segmented control: ToggleGroup spacing 0, items share 1.5px ink borders, pressed = ink fill with paper text, icons hidden under sm"

requirements-completed: [SC-3, SC-1]

coverage:
  - id: D1
    description: "Prerendered /sessions is a shelf of links: masthead strapline 'Three crates. Six years. Dig in.' and links to /sessions/1 through /sessions/33 are in the static HTML"
    requirement: SC-3
    verification:
      - kind: other
        ref: "grep -c 'Dig in.' .next/server/app/sessions.html == 1; 33 href=/sessions/N links in curl of next start"
        status: pass
    human_judgment: false
  - id: D2
    description: "Strapline is built from data (crate count and distinct years, number words, singular/plural, fourth crate for 2027)"
    requirement: SC-3
    verification:
      - kind: unit
        ref: "npx tsx lib/strapline.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "Typecheck, scoped biome and production build pass; all four views, search and empty states render (headless Chrome screenshots at 1280 and a 375px iframe)"
    requirement: SC-1
    verification:
      - kind: other
        ref: "npm run typecheck; npx biome check app components lib scripts db; DATABASE_URL=file:data/archive.db BETTER_AUTH_SECRET=local-build-check npm run build; headless Chrome screenshots of grid, table, timeline, ?q=zzzz, ?q=nonsense in crate view"
        status: pass
    human_judgment: false
  - id: D4
    description: "Interactive flows: switcher feel, typing in the crate jumping to the shelf and clearing returning to the crate, no-JS rendering with blank sleeve canvases, dark and light themes"
    requirement: SC-3
    verification: []
    human_judgment: true
    rationale: "Typing/clearing was verified by reading the derived-view logic and by loading ?q= URLs (grid shown for a crate-view query), not by driving the input in a browser; visual sign-off and keyboard feel are left for /gsd-verify-work"

duration: 28min
completed: 2026-12-08
status: complete
plan_head_before: fa1cb389d00bf3dfdcb4c3cc42626c2dcfd7b8d2
plan_head_after: 8f262acb9b706e137a5a0168b8892c24eb4520e2
---

# Phase 5 Plan 07: Shelf, masthead and search Summary

**/sessions keeps crate, grid, table and timeline behind a segmented switcher, with a Masthead and data-built strapline, a sleeve-tile ShelfView that doubles as the prerendered Suspense fallback (33 real links before JS), `?q=` search that jumps from the crate to the shelf, and shop empty states**

## Performance

- **Duration:** ~28 min (start time not captured at launch; approximate)
- **Completed:** 2026-12-08
- **Tasks:** 2 (1 tracer, 1 auto)
- **Files modified:** 12 (8 created, 4 modified)

## Accomplishments

- `Masthead` and `lib/strapline.ts`: "Three crates. Six years. Dig in." from `groupIntoCrates` and the distinct years, with number words to twenty, singular nouns and an automatic "Four crates. Seven years." once a 2027 session exists. Tested.
- `ShelfView` (no hooks, no "use client", wrapped in its own `TooltipProvider` so the chips work on the server) is the Suspense fallback of `ArchiveClient`; the built `sessions.html` contains the strapline and links for all 33 sessions, with sized but blank sleeve canvases until hydration. The old "Loading sessions…" text is gone.
- `SessionCard` is the shelf tile: lazy sleeve with `shadow-chip`, hover lift and tilt (disabled under reduced motion), `WMT nnn · date` in Space Mono, the sleeve title, two-line Fraunces theme with the full text in `title`, length and picker chips.
- Segmented `ToggleGroup` view switcher (44px items, ink-pressed state, repeat-press ignored, icons hidden under `sm`); toggle, toggle-group, skeleton and input primitives in the shop style.
- Search: shadcn `Input`, query initialised from and mirrored to `?q=`, matches theme, person, artist and now the sleeve title. A query typed in the crate view shows the matches on the shelf; clearing returns to the crate because the chosen view stays in `?view=`.
- Empty states: "The crates are empty" (signed-in body mentions the dashboard sync, signed-out body says check back; no canvas mounted) and "No records match" with "Clear search".
- Table in the printed panel with WMT numbers, sleeve titles over Fraunces themes, Mono dates and lengths, 44px sort buttons with the active sort in ink. Timeline with `yearColors` divider tabs, printed panels, 64px sleeves and a square ink rail dot.

## Task Commits

1. **Task 1: Shelf view, masthead, prerendered fallback and view switcher (tracer)** - `e78bd9b` (feat)
2. **Task 2: Table and timeline in the shop style, ?q= search, shop empty states** - `8f262ac` (feat)

**Plan metadata:** docs commit follows this summary.

## Tracer gate

`type="tracer"` with an automated-only `<verify>` and `HUMAN_VERIFY_MODE=end-of-phase`: typecheck, scoped biome and the production build were run after the tracer work and `grep -c "Dig in." .next/server/app/sessions.html` returned 1, with links to /sessions/33 and /sessions/1 present. `Tracer verified end-to-end — expanding`; no checkpoint.

## Decisions Made

- Hand-added shadcn registry source instead of the CLI install (see deviation 1).
- View memory is derived from `?view=` and the query rather than stored, which cannot go stale.
- The strapline lives in a tested helper rather than inline in the page.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] shadcn CLI proposed installing an npm package `cn`**
- **Found during:** Task 1 (`npx shadcn add toggle-group skeleton`; Task 2's `input` had the same item shape)
- **Issue:** The CLI (4.11) failed with `npm install cn`: the official registry items import `cn` from a bare placeholder module `cn` and list `cn` as a dependency instead of rewriting it to the project's utils alias. `cn` is not in package.json. T-05-SC says to decline any package the CLI proposes that is not already present and report it.
- **Fix:** Declined (nothing was installed; package.json and the lockfile are unchanged). Read the exact official registry source with `npx shadcn view toggle toggle-group skeleton input` and wrote the four files by hand with `import { cn } from "@/lib/utils"` (what the CLI normally rewrites it to), restyled per the plan. No `shadcn init`.
- **Files modified:** components/ui/toggle.tsx, toggle-group.tsx, skeleton.tsx, input.tsx
- **Verification:** typecheck, biome and build pass; `git diff` shows no package.json change.
- **Committed in:** e78bd9b (Task 1; input.tsx added there too since all four primitives were created together)

**2. [Rule 3 - Blocking] Scoped biome instead of `npm run lint`**
- **Found during:** Tasks 1 and 2 verify
- **Issue:** `npm run lint` fails on 244 pre-existing errors in `.planning/sketches/**` and `.claude/skills/sketch-findings-*/sources/**` (logged in deferred-items.md).
- **Fix:** Verified with `npx biome check app components lib scripts db` (clean). biome.json untouched.

**3. [Plan wording] Reduced-motion class and input file placement**
- The plan's `motion-reduce:transform-none` does not cancel Tailwind v4's `translate`/`rotate` properties, so the tile uses `motion-reduce:group-hover:translate-y-0` and `motion-reduce:group-hover:rotate-0`. `components/ui/input.tsx` was created in the Task 1 commit rather than Task 2 (same registry batch); Task 2 uses it.

---

**Total deviations:** 3 (2 blocking-issue fixes, 1 wording adjustment)
**Impact on plan:** None on outcome. No dependency added; the registry source is the official one with only the import path and the shop styling changed.

## Issues Encountered

- A 375px headless Chrome screenshot is cropped from a ~500px layout (Chrome's minimum window width), which briefly looked like an overflow; re-checked in a 375px iframe and the layout is correct.
- The first `sed -i` (BSD) call failed and short-circuited the timeline rewrite in the same command; the timeline was rewritten with the Write tool.

## Known Stubs

None. `components/ui/skeleton.tsx` is added per the plan but not yet used by any view (the sleeve grid's loading state is the prerendered shelf itself).

## Threat Flags

None. The `?q=` value is only compared as a string and rendered as escaped React text (T-05-14); no new endpoints or trust boundaries.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- `/sessions` is complete for D-15: all four views live and restyled, SC-3's flat accessible fallback in place.
- `Masthead` takes `{ title, strapline }` and can be reused for the analytics "Staff Picks" sign.
- Visual sign-off of the switcher feel and the type-in-crate flow in a real browser is left for `/gsd-verify-work`.

## Self-Check: PASSED

- Files exist: components/Masthead.tsx, components/shelf/ShelfView.tsx, components/ui/{toggle,toggle-group,skeleton,input}.tsx, lib/strapline.ts, lib/strapline.test.ts
- Commits `e78bd9b` and `8f262ac` are ancestors of HEAD; `git rev-list --count` from the plan base is 2.
- Acceptance greps: Masthead in page.tsx >= 1, "Loading sessions…" == 0, ToggleGroup in ArchiveClient >= 1, fallback={<ShelfView in page >= 1, "The crates are empty" / "No records match" / get("q") / yearColors all >= 1, input.tsx and toggle-group.tsx exist, prerendered sessions.html has /sessions/33 and /sessions/1 links.

---
*Phase: 05-record-shop-redesign*
*Completed: 2026-12-08*
