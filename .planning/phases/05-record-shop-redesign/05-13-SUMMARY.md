---
phase: 05-record-shop-redesign
plan: "13"
subsystem: ui
status: complete
tags: [analytics, similarity, head-to-head, wildcard, shelf-divider]

requires:
  - phase: 05-12
    provides: familyShares / FAMILIES, getWallRows, the Staff Picks page structure
  - phase: 05-01
    provides: person scopes, shop-style Select, ContributorChip, shadow-panel
  - phase: 05-02
    provides: artworkUrl / ARTWORK_SIZES / isAppleArtworkTemplate
provides:
  - "lib/similarity.ts: D-18 overlap (0.4 genre + 0.3 era + 0.3 artist cosine), PairVectors, pairBreakdown, buildOverlapMatrix on the new blend"
  - "HeadToHead: shelf divider with split tab, inline person selects, overlap %, rank, three bars, bridge sentence, shared-artist sleeves, six pair rows"
  - "WildcardBin: dashed panel ranking the four from the wildcard to the centre of gravity"
  - "/analytics: shelf dividers replace the Phase 4 Group overview in place"
affects: [05-14, analytics wall]

plan_head_before: 4cf8870a097bce116aed30b2aaf73016328a398c
plan_head_after: cd67b17393435b941ca2a66bdbc36af1f7005e2f

actuals:
  tokens: 7000
  tasks: 2
  commits: 4

tech-stack:
  added: []
  patterns:
    - "Server builds the six pairs (score, breakdown, rank, bridge, shared artists); the client component only chooses which pair to show"
    - "Right-hand shelf column is passed to the client HeadToHead as children (a server WildcardBin), so selection state stays in one client component"

key-files:
  created:
    - components/analytics/HeadToHead.tsx
    - components/analytics/WildcardBin.tsx
  modified:
    - lib/similarity.ts
    - lib/similarity.test.ts
    - app/analytics/page.tsx

key-decisions:
  - "D-18 applied: pair overlap is now genre 0.4 / era 0.3 / artist 0.3; PROFILE_WEIGHTS, buildProfileVector and divergenceRanking are untouched and guarded by a test"
  - "Select choices are validated against the known initials and the server-built pair list; the same person twice is ignored; selection is client state only, never a URL (T-05-31)"
  - "Shared-artist sleeves are capped at 12 with a '+N more' note; the bridge sentence carries the full count and says '1 artist' in the singular"
  - "OverlapHeatmap.tsx and WildcardRanking.tsx are no longer imported but left on disk for 05-14 to retire"

requirements-completed: [SC-6]

coverage:
  - id: D1
    description: "D-18 overlap blend, extremes, symmetry, pairBreakdown and matrix are tested; wildcard weights guarded unchanged"
    requirement: SC-6
    verification:
      - kind: unit
        ref: "npx tsx lib/similarity.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "/analytics prerenders the head-to-head (six data-pair rows, bridge sentence, shared count) and the wildcard bin from the wildcard to the centre of gravity, with Group overview and WildcardRanking gone from the page"
    requirement: SC-6
    verification:
      - kind: other
        ref: "npm run typecheck; npx biome check app components lib scripts db types; npm run build; grep 'If you like' / 'centre of gravity' .next/server/app/analytics.html"
        status: pass
    human_judgment: true
    rationale: "Interactive selection (selects follow a row click, bars update) and the 980px / 375px shelf layout need a browser"
---

# Phase 5 Plan 13: Head-to-head and wildcard bin Summary

**Pair overlap moved to the D-18 genre/era/artist blend with tests in the same change, and /analytics now shows a shelf-divider head-to-head with six ranked pairs, bridge sentence, shared-artist sleeves and a dashed wildcard bin in place of the Group overview.**

## Performance

- **Duration:** about 25 min (start to SUMMARY)
- **Tasks:** 2 of 2
- **Files:** 5 (2 created, 3 modified)

## Accomplishments

- `lib/similarity.ts`: `SIMILARITY_WEIGHTS = { genre: 0.4, era: 0.3, artist: 0.3 }` (supersedes Phase 4's 0.7/0.3 artist weighting for overlap only), `PairVectors`, `pairBreakdown` and `pairwiseSimilarity(a, b)` on `PairVectors`; `buildOverlapMatrix` keeps its symmetric, diagonal-1 contract. Wildcard maths is byte-for-byte unchanged.
- Published overlap on the current archive: Jon/Iwan 67%, Jack/Jon 63%, Jack/Iwan 63%, Mark/Jon 61%, Mark/Iwan 61%, Mark/Jack 58%. Wildcard order: Mark (0.06), Jack, Iwan, Jon.
- `HeadToHead`: tab split in both people's colours, "If you like [x] try [y]" with shop Selects, big overlap % with "n of 6", genre / era / artists bars, bridge sentence from the radars' family shares, up to 12 shared-artist sleeves with real covers, and six `data-pair` buttons (chips, meter, %) with the selected row inverted and motion-safe hover.
- `WildcardBin`: 2px dashed panel, ranking order from `divergenceRanking`, `← the wildcard` / `← centre of gravity` labels, `data-person` per row.
- `/analytics`: the two-column shelf (one column under a 980px container) replaces the Group overview section, its heading and the ranking component.

## Task Commits

1. RED: `8ce4b24` test(05-13): failing tests for the D-18 overlap blend
2. GREEN: `a4d387a` feat(05-13): D-18 overlap blend in lib/similarity.ts
3. Task 1: `b1b09eb` feat(05-13): head-to-head shelf divider on the D-18 overlap (tracer)
4. Task 2: `cd67b17` feat(05-13): pair list, bridge sentence, shared artists and the wildcard bin

## TDD / RED evidence

- RED: `npx tsx lib/similarity.test.ts` exited 1 with `AssertionError: Expected values to be strictly deep-equal` on `SIMILARITY_WEIGHTS` (actual `{artist: 0.7, genre: 0.3}`, expected `{genre: 0.4, era: 0.3, artist: 0.3}`). Semantic assessment: the target assertion for the planned behaviour failed, not an import or syntax fault. The project's test runner is a plain tsx script, so the `gsd_run check tdd-red-evidence` classifier was not applicable (no TAP/JUnit report); the real console output is the evidence.
- GREEN: all assertions pass. No refactor commit.

## Tracer gate

After Task 1, `<verify>` re-ran clean (similarity tests, typecheck, scoped biome, build, `If you like` present in the prerendered HTML) so the tracer was logged as verified end-to-end and expansion proceeded.

## Deviations from Plan

**1. [Verification scope] Lint run scoped, not `npm run lint`**
- `npm run lint` (`biome check .`) fails repo-wide on pre-existing errors in `.planning/sketches/**` and `.claude/skills/sketch-findings-*/sources/**`, as recorded in the phase notes. Verified with `npx biome check app components lib scripts db types` (clean) and did not touch biome.json.

**2. [Rule 3 - Blocking] Biome reformatting would have broken a plan acceptance grep**
- Biome split `SIMILARITY_WEIGHTS = { genre: 0.4, era: 0.3, artist: 0.3 }` across lines (82 chars), failing `grep -c "genre: 0.4, era: 0.3, artist: 0.3"`. Added a `biome-ignore format` line so the weights stay on one greppable line. Commit `a4d387a`.

**3. [Rule 1 - Bug] Nested component would remount the Selects**
- The first draft defined the person Select as a component inside `HeadToHead`, which gets a new identity every render. Switched to a render helper before committing. Commit `b1b09eb`.

**Total deviations:** 3 (1 verification scope, 1 blocking, 1 bug). **Impact:** none on scope.

Also of note: biome flagged an `aria-label` on a bare `<p>` (invalid ARIA); replaced with sr-only text.

## Known Stubs

None. `bridge` and `shared` were empty placeholders only between Task 1 and Task 2 and are now computed from real data.

## Threat Flags

None. No new endpoints, auth paths or schema. T-05-26 (formula and tests change in the same commit chain, wildcard weights guarded, full lib test suite passes) and T-05-31 (selects limited to known initials and the server-built pair list; same-person ignored; no URL state) are mitigated. No packages installed.

## Verification

- `for f in lib/*.test.ts; do npx tsx "$f"; done`: all pass
- `npm run typecheck`: pass
- `npx biome check app components lib scripts db types`: pass
- `DATABASE_URL=file:data/archive.db BETTER_AUTH_SECRET=local-build-check npm run build`: pass
- Prerendered `/analytics`: `If you like` x1, `centre of gravity` x1, six `data-pair` buttons; `next start` on a spare port returned 200
- Acceptance greps: weights line 1, `artist: 0.7` 0, `PROFILE_WEIGHTS = { genre: 0.5, era: 0.5 }` 1, `OverlapHeatmap` in page 0, `pairBreakdown` in page 2, `data-pair` in HeadToHead 1, `centre of gravity` in WildcardBin 1, `WildcardRanking` in page 0, `Group overview` in page 0

## Outstanding for a human

Task 2's `<human-check>` (interactive selects, row click, day/night, 375px, one column under 980px) was not run in a browser; it is left for end-of-phase verification.

## Next

Ready for 05-14 (year shelf, trivia, Show filter, retire OverlapHeatmap and WildcardRanking).

## Self-Check: PASSED

- FOUND: components/analytics/HeadToHead.tsx, components/analytics/WildcardBin.tsx, lib/similarity.ts, lib/similarity.test.ts, app/analytics/page.tsx
- FOUND commits: 8ce4b24, a4d387a, b1b09eb, cd67b17
