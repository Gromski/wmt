---
phase: 05-record-shop-redesign
plan: "12"
subsystem: ui
tags: [analytics, staff-picks, recharts, radar, genre-families, templated-copy]

requires:
  - phase: 05-01
    provides: person scopes (--c/--on), shadow-panel, shop fonts, CONTRIBUTOR_COLORS
  - phase: 05-07
    provides: Skeleton primitive
provides:
  - "lib/genre-families.ts: canonical genre to 8 radar families + Other, familyShares, shopAverage, sharedMax"
  - "lib/wall-data.ts: getWallRows() per-pick display query (session date, position, duration, artwork, genre)"
  - "lib/staff-card.ts: pure tested staff-card facts, templated note, round stickers, most-likely line, footer"
  - "TasteRadar (Recharts, shared-max scale, dashed shop average) and StaffCard components"
  - "/analytics as the Staff Picks wall: shop sign, data-built strapline, four staff cards, empty state"
affects: [05-13, 05-14, analytics wall]

actuals:
  tokens: 42000
  tasks: 2
  commits: 4

tech-stack:
  added: []
  patterns:
    - "Radar axis = family share / sharedMax across all people, with PolarGrid rings passed in px and PolarRadiusAxis domain fixed [0,1]"
    - "Client chart renders a same-size Skeleton until mounted and measured (no layout shift on a prerendered page)"
    - "Notes as arrays of text segments ({text, bold}) rendered as React text, never HTML"

key-files:
  created:
    - lib/genre-families.ts
    - lib/genre-families.test.ts
    - lib/wall-data.ts
    - lib/staff-card.ts
    - lib/staff-card.test.ts
    - components/analytics/TasteRadar.tsx
    - components/analytics/StaffCard.tsx
  modified:
    - app/analytics/page.tsx

key-decisions:
  - "Shape row sits side by side only for a card 641-979px wide (single column); in the 2-column desktop grid (card about 500px) the radar takes the full row so its 10px Space Mono axis labels fit"
  - "Radar outer radius = min(0.8 * plot radius, width/2 - 72) so 'Electronic' never clips; compact label mode (first word of the family) under 300px"
  - "Sticker conditions NEW RELEASES and LEAD-OFFS fire only for the person holding the archive maximum (sketch rule), OLDEST IN SHOP / LONGEST PICK for the archive holder"
  - "Genre family shares use all of a person's picks as the denominator (Other and Unspecified included)"
  - "Sticker text is paper on --shop-accent-text by day and ink-dark on it by night to keep contrast"

patterns-established:
  - "Facts then copy: buildStaffFacts computes every number, noteSentences/roundStickers/mostLikelyTo/cardFooter only template from facts; test asserts every digit in a note is in the facts"

requirements-completed: [SC-6]

coverage:
  - id: D1
    description: "Genre families cover every canonical genre from GENRE_MAP and APPLE_GENRE_MAP; shares, shop average and shared max are correct"
    requirement: SC-6
    verification:
      - kind: unit
        ref: "npx tsx lib/genre-families.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "Staff-card facts, sticker priority and cap, templated note (every number from facts, no repeat sentence without repeats), most-likely line and footer"
    requirement: SC-6
    verification:
      - kind: unit
        ref: "npx tsx lib/staff-card.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "/analytics shows the Staff Picks sign, data-built strapline and four staff cards whose radars share one scale against the dashed shop average; stats modules unchanged"
    requirement: SC-6
    verification:
      - kind: other
        ref: "npm run typecheck; npx biome check app components lib scripts db types; npm run build; grep 'Ask at the counter.' .next/server/app/analytics.html; git diff --quiet eac642b -- lib/analytics.ts lib/wrapped.ts"
        status: pass
    human_judgment: true
    rationale: "Composition, rotation, colour contrast in day and night, Recharts rendering and the 375px layout need a browser; only a night-theme desktop headless screenshot was inspected"

duration: 40min
completed: 2026-12-08
status: complete
plan_head_before: 70572e82b0625a5ed8f320abb03d2f1e7089e3ac
plan_head_after: 7927e2fb0dae8032c4943d8c7386c4d222eefa7b
---

# Phase 5 Plan 12: Staff Picks wall Summary

**/analytics is now the Staff Picks wall: an ink shop sign with a strapline built from the data, and a staff card per friend with a templated note, round stickers, covers, genre tags, a shared-scale taste-shape radar against the dashed shop average and a decade strip.**

## Accomplishments

- `lib/genre-families.ts` files the app's canonical genres into the 8 radar families (Other for Classical and Unspecified); the test walks every value of `GENRE_MAP` and `APPLE_GENRE_MAP`, so a new genre fails loudly (mutation check: removing Latin failed the test naming it).
- `lib/wall-data.ts` adds a read-only per-pick query; `getAnalyticsData` is untouched.
- `TasteRadar` plots share / shared-max for the person (filled, ink dots) over the shop average (dashed, no fill), 8 axes from 12 o'clock, rings at .33/.66/1, `aria-label` naming the top three families, and a same-size skeleton until mounted. All-zero shares render `No genre data yet`.
- `lib/staff-card.ts` computes facts (picks, artists, minutes, repeats, fresh picks, lead-offs, oldest/longest in the shop, exclusive genres, top artists with covers, decade counts) and templates the note, up to three stickers, the "Most likely to..." line and the footer.
- `StaffCard` completes the UI-SPEC anatomy; the page replaces the Phase 4 taste-profile and Wrapped sections, keeps "Group overview" for 05-13, and shows `No staff picks yet` when empty.
- Built page: `Four staff, 501 recommendations, 33 sessions since 2021. Ask at the counter.`

## Task Commits

1. **Task 1 (tracer): sign, staff cards, radar** - `90c426b` (feat). Tracer gate: `<verify>` automated-only, re-run passed (typecheck, scoped lint, build, strapline grep = 1), expansion continued.
2. **Task 2 (TDD): full anatomy**
   - RED: `e7dbbd0` (test)
   - GREEN: `2a7fd50` (feat, lib/staff-card.ts)
   - UI: `7927e2f` (feat, StaffCard + page)

## TDD Gate Compliance

- RED (`e7dbbd0`): `staff-card.test.ts` failed with `Cannot find module './staff-card'` (a load failure; the suites are self-running `node:assert` harnesses whose output is not a format `gsd_run check tdd-red-evidence` supports, so this RED is self-attested, as in 05-01). `genre-families.test.ts` passed at once because `lib/genre-families.ts` already existed from the tracer; a mutation check (deleting `Latin`) proved it bites, then reverted.
- GREEN (`2a7fd50`): both suites pass. One test-fixture edit rode with GREEN: artist names renamed to digit-free names because the number-in-facts check regex-matched digits inside names like "Art9".
- No REFACTOR commit.

## Deviations from Plan

**1. [Rule 3 - Blocking] Verification lint scoped**
- `npm run lint` (`biome check .`) fails repo-wide on pre-existing sketch files; verified with `npx biome check app components lib scripts db types` (clean) as the phase notes instruct.

**2. [Design adaptation] Shape row stacking**
- Plan/UI-SPEC: radar beside the decade strip, stacking under 640px. In the 2-column desktop grid the card is about 500px and the 80px sticker gutter leaves about 230px for the radar column, too narrow for 10px labels ("Electronic" clipped). The row is side by side only at 641-979px page width and stacked otherwise. Files: components/analytics/StaffCard.tsx. Commit `7927e2f`.

**3. [Rule 2 - Security] Render-time artwork allow-list**
- Covers are additionally guarded with `isAppleArtworkTemplate` before `artworkUrl()` (T-05-23).

**genre-families change in Task 2:** none needed; the coverage test passed against Task 1's map.

**Total deviations:** 1 blocking (lint scope), 1 design adaptation, 1 hardening. No scope creep.

## Issues Encountered

- Headless Chrome enforces a minimum window of about 500px, so a true 375px render was not inspected; the 3-cover and stacked layouts show at that width.

## Known Stubs

None.

## Threat Flags

None beyond the plan's register: notes are React text segments (T-05-23), `lib/analytics.ts` and `lib/wrapped.ts` are byte-identical to eac642b (T-05-24), no packages installed (T-05-SC).

## Verification Run

- `npx tsx` over every `lib/*.test.ts`: all pass (including genre-families, staff-card, wrapped, analytics).
- `npm run typecheck`, `npx biome check app components lib scripts db types`, `DATABASE_URL=file:data/archive.db BETTER_AUTH_SECRET=local-build-check npm run build`: pass; `/analytics` prerenders statically.
- Acceptance greps: Staff Picks >= 1, TasteProfileRadar 0, WrappedCard 0, sharedMax >= 1, strokeDasharray >= 1, APPLE_GENRE_MAP in test >= 1, REPEATS >= 1, MOST LIKELY TO >= 1; stats-module guard exit 0.
- Not run: the Task 2 human-check (day theme, 375px, contrast on JS yellow in both themes); left for `/gsd-verify-work`. A night-theme desktop screenshot showed four coloured cards, covers, radars, strips and stickers as intended.

## Next Phase Readiness

05-13 can replace "Group overview" (still present) with the head-to-head and wildcard bin. 05-14 deletes the now-unused Phase 4 chart/card components.

## Self-Check: PASSED

- Files exist: lib/genre-families.ts, lib/genre-families.test.ts, lib/wall-data.ts, lib/staff-card.ts, lib/staff-card.test.ts, components/analytics/TasteRadar.tsx, components/analytics/StaffCard.tsx.
- Commits present: 90c426b, e7dbbd0, 2a7fd50, 7927e2f.
