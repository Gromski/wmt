---
phase: quick-261206-vex
plan: 01
subsystem: import / analytics / artist genres
tags: [artist_tags, genres, apple-music, lastfm, import]
status: complete
requirements: [QUICK-261206-vex]
key-files:
  created:
    - lib/artist-tags.ts
    - lib/artist-tags.test.ts
    - lib/lastfm-client.test.ts
    - scripts/backfill-apple-genres.ts
  modified:
    - db/schema.ts
    - lib/genre-whitelist.ts
    - lib/analytics.ts
    - lib/analytics.test.ts
    - lib/lastfm-client.ts
    - app/api/import/route.ts
    - .env.local.example
    - README.md
    - data/archive.db (schema ALTER only, committed in task 1; regenerated copy with Apple rows left UNCOMMITTED)
commits: 3
plan_head_before: 2e161c23f26ea5b2ea8560954cc72993beccffb0
plan_head_after: 91c2402d7ac48ddbdbaf3b16fcc063b2521f9202
actuals:
  tasks: 3
  commits: 3
decisions:
  - "Apple genre names live in an APPLE_GENRE_MAP overlay applied only to apple-source tags; GENRE_MAP unchanged (brazilian/caribbean collide with live Last.fm tags)"
  - "An artist with any lastfm row resolves only from lastfm rows; apple rows are consulted only for artists with zero lastfm rows"
  - "artist_tags is excluded from the import replace-all; writeArtistTags replaces lastfm rows only for artists with fresh non-empty tags"
  - "Last.fm is opt-in via LASTFM_ENABLED=true; errors warn once with code + message, never the key"
---

# Quick 261206-vex: Hybrid genre sourcing Summary

A re-import can no longer wipe artist genre tags, and artists with no Last.fm tags now get a primary genre from Apple Music catalog `genreNames`. Last.fm is opt-in.

## What was built

- **Task 1 (b2c8216)**: `artist_tags.source` column (`lastfm` | `apple`, default `lastfm`) in `db/schema.ts`, applied by idempotent `ALTER TABLE` to `local.db` and `data/archive.db` (1977 rows, all `lastfm`; archive still five music tables). `APPLE_GENRE_MAP` (17 entries), `APPLE_IGNORED_GENRES` ("music") and source-aware `resolveGenre(tag, source)` in `lib/genre-whitelist.ts`. `buildArtistGenreMap` is now exported and source-aware in `lib/analytics.ts`. Tests extended.
- **Task 2 (9a0bb96)**: `lib/artist-tags.ts` (`buildAppleTagRows`, preserving `writeArtistTags`) with temp-file-DB tests; `lib/lastfm-client.ts` gated by `isLastfmEnabled()` with once-only warnings (sentinel-key test proves no leak); import route carries `genreNames` per plan track, no longer deletes `artist_tags`, and calls `writeArtistTags(tx, ...)`.
- **Task 3 (91c2402)**: `scripts/backfill-apple-genres.ts` (idempotent, never touches lastfm rows), `.env.local.example` and README updates. Ran against `local.db`: 31 artists / 75 apple rows, identical on second run.

## Verification

- All 8 `lib/*.test.ts` pass; `npm run typecheck` clean; biome clean on `lib db app scripts` and the committed docs/config files.
- Unchanged-primary comparison vs `genre-baseline.json`: `checked 402 changed 0`; nulls 46 after Task 1, 16 after Task 3.
- `local.db`: 31 apple artists, none overlapping lastfm artists; 1977 lastfm rows intact. Regenerated `data/archive.db`: 75 apple rows, 1977 lastfm rows, tables exactly `artist_tags contributors session_tracks sessions tracks`.
- Static production-style build against the regenerated `data/archive.db` succeeded (43/43 pages). See deviation 2 for how it was run.
- No live import run; `.env.local` never read; nothing pushed.

## Deviations from Plan

**1. [Rule 3 - Blocking] `npm run lint` (biome check .) fails on a planner input file**
- **Found during:** Task 1 verify.
- **Issue:** `.planning/quick/.../apple-genres.json` (untracked orchestrator input) is not biome-formatted, so repo-wide `biome check .` errors. Not caused by this plan's code.
- **Fix:** Verified lint with `biome check lib db app scripts ...` (clean). Did not reformat the JSON input.

**2. [Rule 3 - Blocking] Build run in a scratch copy**
- **Issue:** `next build` would overwrite `.next` used by the running dev server on :3000, and the constraints forbid killing it.
- **Fix:** rsync'd the tree (without `.git`, `.planning`, `local.db`, `.env*`, `node_modules`) into the scratchpad, APFS-cloned `node_modules`, ran `DATABASE_URL=file:data/archive.db BETTER_AUTH_SECRET=local-build-check npm run build` there. Copy deleted afterwards.

**3. [Process] `next dev` not stopped before ALTERing `local.db`**
- Per the orchestrator constraint, the ALTER ran while dev was up; it succeeded without locking.

## Known Stubs

None.

## Threat Flags

None. T-261206-vex-01 (no key in logs), -02 (no table-wide delete) and -03 (archive.db tables) mitigations are covered by tests/verify gates.

## ACTION REQUIRED: publish the Apple-seeded data (user's call)

`data/archive.db` is regenerated from `local.db` (now includes 75 Apple-source rows) and is left as an **unstaged modification**. To publish (docs/DEPLOY.md):

```bash
git add data/archive.db && git commit -m "data: refresh archive snapshot" && git push
```

(`npm run db:snapshot` has already been run; re-run it first if `local.db` changes again.)

## Self-Check: PASSED

- Files: lib/artist-tags.ts, lib/artist-tags.test.ts, lib/lastfm-client.test.ts, scripts/backfill-apple-genres.ts all present.
- Commits b2c8216, 9a0bb96, 91c2402 are ancestors of HEAD; `rev-list --count` from `plan_head_before` = 3.
