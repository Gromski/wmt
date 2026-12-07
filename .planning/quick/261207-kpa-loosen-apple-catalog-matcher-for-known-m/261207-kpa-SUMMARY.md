---
quick_id: 261207-kpa
status: complete
subsystem: import / apple catalog matching
tags: [apple-music, matcher, import]
key-files:
  modified:
    - lib/apple-catalog-match.ts
    - lib/apple-catalog-match.test.ts
commits: 2
plan_head_before: 0a84306
plan_head_after: 7e0b5a3
branch: gsd/quick-261207-kpa
---

# Quick 261207-kpa: Loosen Apple catalog matcher for known misses

Matcher in `lib/apple-catalog-match.ts` now recovers four tracks the strict gb search rejected (Hurt You So, Magic Number, Strangers, Blake's 7), without loosening the already-unrecoverable cases.

## Scope change (from user, mid-task)

YouTube-fallback tracks are not on Apple Music, so Task 2 (searching fallback tracks in `app/api/import/route.ts`, session page changes) was dropped entirely. Nothing in route.ts or the session page was touched. R5 (fallback search) and R6 (compact title equality + artist-subset rule, which only existed for Open Book / Fruit Cake) were also dropped; their tests were removed. Expected newly linked tracks after re-import: 4, not 6.

## Rules implemented

- R1: exact normalised title + artist accepted with 30s duration tolerance (`EXACT_TITLE_DURATION_TOLERANCE_MS`); core tier stays at 5s. Candidates with `[Mixed]` / `(Mixed)` / "DJ Mix" in title or album are refused unless the track itself carries the marker.
- R2: one leading article (the/a/an) ignored in both exact and core title keys.
- R3: `artistsMatch` true when credited-name sets are equal in any order.
- R4: new `album` tier (lowest preference): same artist, equal non-empty album, both durations known and within 1s. Added a conservative guard (not in plan): if the album tier yields candidates with different titles, return null.

## Deviations

- [Rule 1] Existing test "6s away rejected" for an exact-title match now accepts (deliberate R1 widening); replaced with 6s accepted / 37s rejected.
- Commits landed on local branch `gsd/quick-261207-kpa` (main is protected by the commit guard), for the orchestrator to fast-forward.
- Test commit (0b050dd) contains R5/R6 RED cases; they were removed in the feat commit (7e0b5a3) after the scope change, so the tests are not strictly RED-only at that commit.

## Verification

- All `lib/*.test.ts` pass, `npm run typecheck` clean, `npx biome check lib app components` clean.
- Tests use real gb probe data; negatives for Yeke Yeke, Весна, Walls of Jerusalem, Inspiration, Under the Boardwalk (gb candidates) all stay unmatched.

## Commits

- 0b050dd test(quick-261207-kpa): RED cases for loosened Apple catalog matching
- 7e0b5a3 feat(quick-261207-kpa): loosen Apple catalog matcher for known misses

## Self-Check: PASSED
