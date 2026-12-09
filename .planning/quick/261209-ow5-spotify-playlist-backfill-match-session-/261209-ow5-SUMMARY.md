---
phase: quick-261209-ow5
plan: 01
subsystem: data-import
tags: [spotify, backfill, matching, embed-scrape]
status: complete
requires: []
provides:
  - lib/spotify-playlists.ts (session -> public Spotify playlist ID map, 1..33)
  - lib/spotify-playlist-match.ts (embed parser + one-to-one matcher + write plan)
  - sessions.spotify_playlist_id (nullable schema column, NOT yet applied to any DB)
  - scripts/backfill-spotify.ts (dry run by default; --session, --write, --force, --probe)
affects: [db/schema.ts, lib/apple-catalog-match.ts]
tech-stack:
  added: []
  patterns: [pure matcher module + admin CLI, dynamic db import after dotenv]
key-files:
  created:
    - lib/spotify-playlists.ts
    - lib/spotify-playlist-match.ts
    - lib/spotify-playlist-match.test.ts
    - scripts/backfill-spotify.ts
  modified:
    - db/schema.ts
    - lib/apple-catalog-match.ts
decisions:
  - "Reuse the Apple matcher normaliser (titleKeys/artistKeys/artistsMatch/artistNameSet) instead of a second one"
  - "Duration never adds to the score; it only tiebreaks and gates confident"
  - "Hand-rolled typeof guards for embed JSON; no new dependencies"
metrics:
  tasks: 3
  commits: 3
  plan_head_before: 7b2d8ff08853a09b063cb007b8ffbcfb80fc8fc6
  plan_head_after: 4c25f4b702d1d5f6609ded7027b94781798c93fc
actuals:
  tokens: 24000
  tasks: 3
  commits: 3
completed: 2026-12-09
commits: 3
plan_head_before: 7b2d8ff08853a09b063cb007b8ffbcfb80fc8fc6
plan_head_after: 4c25f4b702d1d5f6609ded7027b94781798c93fc
---

# Phase quick-261209-ow5 Plan 01: Spotify playlist backfill Summary

Public-embed Spotify playlist scraper plus a conservative one-to-one matcher that fills `tracks.spotify_id` and a new `sessions.spotify_playlist_id`, as a reviewable dry run by default.

## Commits

| Task | Commit | Description |
| ---- | ------ | ----------- |
| 1 (tracer) | 111dc34 | Playlist map, `parseEmbedHtml`, `isSpotifyId`, `spotifyEmbedUrl`, schema column, script arg parsing + `--probe` |
| 2 | 1f92612 | `titleSimilarity`, `artistSimilarity`, `matchSessionTracks`, `planSpotifyWrites`; `artistNameSet` exported |
| 3 | 4c25f4b | Report + write path: per-session report, totals, `--write`, `--force`, polite delay |

Commits were made directly on `main` (this repo's config has `git.allow_default_branch_commits: true`, and the orchestrator dispatched a sequential run on the main tree). Nothing pushed. The plan's RED step was done in the working tree (test written and seen failing before each implementation) but not as separate commits.

## Verification run here

- All `lib/*.test.ts` pass, including the new `lib/spotify-playlist-match.test.ts`; `apple-catalog-match.test.ts` passes unchanged.
- `npm run typecheck` clean; `npx biome check db lib scripts` clean (73 files).
- Bad args (`--bogus`, `--session 0`, `--session abc`, `--session 99`) exit 1 before env load or DB access.
- `data/archive.db`, `package.json`, `package-lock.json` unchanged vs fork point. No new dependencies.
- `local.db` md5 identical before and after everything (including the dry runs below); `data/archive.db` untouched. No `--write` was run.

### `--probe --session 5` output (live network, worked)

```
"Warwick Massive Tunage 5": 4 tracks, 0 skipped
0 3MrRksHupTVEQ7YbA0FsZK The Final Countdown / Europe 5:10
1 2374M0fQpWi3dLnB54qaLX Africa / TOTO 4:55
2 3rbGTyoiQFj3sv5nCataXM America / London Grammar 4:05
3 1pKYYY0dkg23sQQXi0Q5zN Around the World / Daft Punk 7:10
```

### Read-only dry runs against the real local.db (bonus check)

The dry run only SELECTs and fetches, so I ran `--session 7` and `--session 15` against the existing local.db (hash unchanged afterwards).

- Session 7: 16 confident (OK), 0 `??`, 0 spotify-only, 0 apple-only.
- Session 15: 16 confident, S+ `A Family Christmas`, `And Anyway It's Christmas`, `Back Door Santa`, A- `Fruit Cake` (position 17). This matches the plan's expectation.
- Session 10 was not run (not needed; covered by unit fixtures).

## Deviations from Plan

- **Commit trailer:** used `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` (the attribution given for this run) rather than the plan's "Claude Opus 5.5" line.
- **Branch:** committed on `main` instead of creating `gsd/quick-261209-ow5`, per repo config (`allow_default_branch_commits: true`) and the sequential-on-main dispatch.
- **Live dry runs:** the plan assumed no local.db in an isolated worktree; since this ran on the main tree, I did a read-only dry run for sessions 7 and 15 (see above). No DB writes anywhere.

No auto-fix rule deviations (Rules 1-4) were needed. Authentication gates: none.

## Known Stubs

None.

## Threat Flags

None beyond the plan's threat model (all `mitigate` items implemented: `isSpotifyId` gate in parser and write plan, URL built only from repo-constant IDs, SQL NULL guard + dry-run default + per-session transaction, sequential fetch with 1.5s delay and 20s timeout).

## For the orchestrator (steps 1-4 from the plan)

1. Apply the column to the main DB:
   `sqlite3 local.db "ALTER TABLE sessions ADD COLUMN spotify_playlist_id text"`
   (or `npm run db:push` if it applies without drift prompts).
2. Dry run: `npx tsx scripts/backfill-spotify.ts`. Review every `??`, `S+`, `A-` line with the user. `--session N` re-checks one session.
3. `npx tsx scripts/backfill-spotify.ts --write`, then run `--write` again: the second run must report 0 new writes. Check:
   `sqlite3 local.db "select count(*), count(spotify_id) from tracks; select count(spotify_playlist_id) from sessions"`
4. Publishing is the user's call: `npm run db:snapshot`, then commit `data/archive.db`. App reads use column projections, so the extra column is harmless.

Rerun the script after any Apple re-import (the import wipes both spotify columns).

## Self-Check: PASSED

- FOUND: lib/spotify-playlists.ts, lib/spotify-playlist-match.ts, lib/spotify-playlist-match.test.ts, scripts/backfill-spotify.ts
- FOUND commits: 111dc34, 1f92612, 4c25f4b
