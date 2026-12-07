---
phase: quick-261207-jub
plan: 01
subsystem: import
tags: [apple-music, import, catalog, matching]
requires: []
provides:
  - "Apple catalog ID recovery on import (playParams.catalogId, then strict gb catalog search)"
  - "Dashboard review list of search-matched and still-missing tracks"
affects: [app/api/import/route.ts, components/ImportTriggerCard.tsx]
tech-stack:
  added: []
  patterns: ["pure helper with injected network deps", "assert-based tsx test harness"]
key-files:
  created:
    - lib/apple-catalog-match.ts
    - lib/apple-catalog-match.test.ts
    - .planning/quick/261207-jub-recover-missing-apple-music-catalog-ids-/apple-id-baseline.tsv
  modified:
    - lib/apple-music-client.ts
    - app/api/import/route.ts
    - components/ImportTriggerCard.tsx
key-decisions:
  - "Recovery applies only to Apple playlist items lacking a catalog relationship; catalog values always win via `catalogItem?.id ?? recovered?.appleId ?? null`"
  - "playParams IDs are used only after the gb catalog lookup confirms the song; otherwise the track falls through to search"
  - "Search matches need title (mix names kept), artist and duration within 5s; with unknown duration only the exact title tier is allowed"
status: complete
commits: 5
plan_head_before: c1088d4e1c2effe58e59949c07a95c30ae8cd702
plan_head_after: 7b26a996e02b7664d44cd435261fbd9a6b4559bc
actuals:
  tokens: 28000
  tasks: 3
  commits: 5
---

# Phase quick-261207-jub Plan 01: Recover missing Apple Music catalog IDs Summary

Import now recovers Apple catalog IDs for playlist tracks that come back without a catalog relationship, first via the library item's `playParams.catalogId` (confirmed against the gb catalog), then via a strict gb catalog search, and reports every recovery for review.

## What was built

- `lib/apple-catalog-match.ts` (new, pure): `normalizeForMatch`, `titleKeys` (exact/core, mix/remix/live/edit names preserved, remaster/feat/version noise stripped), `artistsMatch`, `pickCatalogMatch` (exact tier beats core, album then duration tie-breaks, 5s tolerance), `buildSearchTerm`, and `recoverCatalogIds` (never throws; each input key lands exactly once in recovered/unrecovered). Types `MissingCatalogTrack`, `CatalogRecovery`, `AppleIdRecoveryReport`.
- `lib/apple-music-client.ts`: `APPLE_STOREFRONT`, `AppleCatalogSong`, `fetchCatalogSongs` (deduped, chunks of 100), `searchCatalogSongs`.
- `app/api/import/route.ts`: per-playlist recovery only for items with no `relationships.catalog.data[0].id`; recovered isrc/genreNames/releaseYear feed the existing plan and `buildAppleTagRows`; per-track logging with method; summary log and review block; `appleIdRecovery` on the complete event. Still exactly 3 top-level exports.
- `components/ImportTriggerCard.tsx`: recovery counts line, collapsible review list of search matches (with Apple Music links) and of tracks still missing. All rendered as React text, hrefs are server-built numeric-ID URLs with `rel="noopener noreferrer"`.
- `apple-id-baseline.tsv`: 501 rows, 35 with empty apple_id (read-only dump of local.db).

## Verification run

- `npx tsx` over all 9 `lib/*.test.ts`: pass.
- `npm run typecheck`: clean. `npx biome check lib app components`: clean.
- Gates: merge expression grep = 1, `fetchCatalogSongs` and `searchCatalogSongs(` present in route, `/search?` present in client, no extra route exports, baseline 501 lines / 35 empty.
- Not verifiable by the executor: a real import (needs the user's MusicKit token). The Apple catalog endpoint shapes remain [ASSUMED] as in the plan.

## User verification (after re-import from /dashboard)

1. Review the "search-matched tracks" list on the dashboard (also in the server console under `[import] Review these search-matched tracks:`). Spot-check session 33 "Hurt You So (S&M Mix)".
2. Prove already-linked IDs did not change:

```bash
sqlite3 -separator $'\t' local.db "select s.session_number, st.position, t.title, t.artist_name, ifnull(t.apple_id,'') from session_tracks st join sessions s on s.id=st.session_id join tracks t on t.id=st.track_id order by 1,2" > after.tsv
awk -F'\t' 'NR==FNR{a[$1"|"$2]=$5;next} a[$1"|"$2]!="" && a[$1"|"$2]!=$5{c++; print "CHANGED",$0} END{print "changed=" c+0}' .planning/quick/261207-jub-recover-missing-apple-music-catalog-ids-/apple-id-baseline.tsv after.tsv
```

   It must print `changed=0`. Recovered rows are those empty in the baseline and filled in after.tsv.
3. Remaining Apple tracks with no link (26 before the re-import):

```bash
sqlite3 local.db "select count(*) from tracks where apple_id is null and youtube_url is null"
```

4. Publishing via `npm run db:snapshot` and committing `data/archive.db` stays the user's call.

## Deviations from Plan

### Process deviation

**1. [Commit guard] Committed on branch `gsd/quick-261207-jub` instead of `main`**
- **Found during:** first commit. The pre-commit protected-branch guard reported `main` as protected (`git.allow_default_branch_commits` is not set), so I did not commit to it.
- **Fix:** created the local branch `gsd/quick-261207-jub` from `c1088d4` and made all 5 commits there. Nothing pushed, `main` untouched. The orchestrator can merge it (fast-forward from `main` while `main` is unchanged), or the user can set `git.allow_default_branch_commits: true` if direct-to-main is the intended workflow.
- **Commit count:** 5 rather than 3 because Tasks 1 and 2 each got a RED test commit (the plan allows this).

No other deviations: plan executed as written. Biome reformatting was applied to touched files.

## Commits

| Commit | Message |
| --- | --- |
| f08b3a8 | test: RED harness for playParams recovery |
| c30559f | feat: recover Apple catalog IDs via playParams on import |
| 9b75736 | test: RED cases for strict catalog search matching |
| dcd10b9 | feat: strict gb catalog search fallback |
| 7b26a99 | feat: dashboard review list |

## Known Stubs

None.

## Self-Check: PASSED

- FOUND: lib/apple-catalog-match.ts, lib/apple-catalog-match.test.ts, apple-id-baseline.tsv
- FOUND commits: f08b3a8, c30559f, 9b75736, dcd10b9, 7b26a99 (all ancestors of HEAD)
