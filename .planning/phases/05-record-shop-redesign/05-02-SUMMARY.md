---
phase: 05-record-shop-redesign
plan: "02"
subsystem: database
tags: [apple-music, artwork, drizzle, sqlite, backfill, mzstatic]

requires:
  - phase: 02-apple-music-import
    provides: Apple developer-token signing, catalog client, replace-all import route
provides:
  - tracks.artwork_url column (Apple artwork template with {w}x{h}) in local.db and the committed data/archive.db snapshot
  - lib/artwork.ts template allow-list, sizing (ARTWORK_SIZES 160/80/600) and artworkByAppleId
  - fetchCatalogSongsByIdDevToken and AppleHttpError in lib/apple-music-client.ts
  - Pure dependency-injected backfillArtwork core and the admin-only scripts/backfill-artwork.ts (--probe)
  - Import capture of artwork (catalog relationship, recovery, top-up) so re-imports keep covers
affects: [05-03, 05-04, sleeves, crate, deck, staff wall, any query reading tracks.artworkUrl]

actuals:
  tokens: 5400
  tasks: 3
  commits: 5

tech-stack:
  added: []
  patterns:
    - "Pure core with injected I/O ports (fetchChunk, write, sleep) for network-and-DB scripts, tested with fakes"
    - "Developer-token-only Apple catalog fetch (no Music-User-Token) for admin scripts"
    - "Write-time URL allow-list (https, *.mzstatic.com, both {w} and {h}) applied at backfill, import and recovery"
    - "Non-destructive UPDATE ... WHERE artwork_url IS NULL for idempotent backfills"

key-files:
  created:
    - lib/artwork.ts
    - lib/artwork-backfill.ts
    - lib/artwork.test.ts
    - lib/artwork-backfill.test.ts
    - scripts/backfill-artwork.ts
  modified:
    - db/schema.ts
    - lib/apple-music-client.ts
    - lib/apple-catalog-match.ts
    - lib/apple-catalog-match.test.ts
    - app/api/import/route.ts
    - data/archive.db

key-decisions:
  - "Backfill trigger is a local script, not a dashboard button: no network-reachable write endpoint, runs only where the admin's Apple key lives"
  - "Only the template is stored; 160/80/600 px URLs are built at render time from the Apple CDN (D-09), nothing is copied to our storage"
  - "Import artwork precedence is catalog relationship, then recovery; manual link overrides carry no artwork and are covered by one batched top-up (failure logs and leaves null)"
  - "Schema applied with drizzle-kit push (repo precedent for youtube_url), not generate"

patterns-established:
  - "artworkUrl(template, size) is the only place {w}/{h}/{c}/{f} are substituted"
  - "Scripts load .env.local with dotenv first, then dynamically import @/lib/db (it reads DATABASE_URL at module load)"

requirements-completed: [SC-2]

coverage:
  - id: D1
    description: "tracks.artwork_url holds a validated Apple template for every Apple-linked track in local.db and the committed snapshot (489 of 489; 501 rows intact)"
    requirement: SC-2
    verification:
      - kind: other
        ref: "sqlite3 data/archive.db count of mzstatic {w}x{h} templates = 489; local.db tracks = 501; DATABASE_URL=file:data/archive.db npm run build"
        status: pass
    human_judgment: false
  - id: D2
    description: "Backfill is non-destructive and idempotent: only fills NULL artwork, second run reports updated 0, 429s are retried with Retry-After backoff"
    requirement: SC-2
    verification:
      - kind: unit
        ref: "npx tsx lib/artwork-backfill.test.ts"
        status: pass
      - kind: other
        ref: "second run of scripts/backfill-artwork.ts printed updated 0"
        status: pass
    human_judgment: false
  - id: D3
    description: "Template validation rejects http, non-mzstatic and look-alike hosts, missing {h} and javascript: URLs"
    requirement: SC-2
    verification:
      - kind: unit
        ref: "npx tsx lib/artwork.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "A replace-all re-import writes artwork_url for catalog-relationship, recovered and overridden tracks"
    requirement: SC-2
    verification:
      - kind: unit
        ref: "npx tsx lib/apple-catalog-match.test.ts (recovery carries artworkUrl); typecheck + build cover the route"
        status: pass
    human_judgment: true
    rationale: "The route's catalog-relationship capture and top-up pass need a live Apple Music import (MusicKit user token) to observe end to end; not exercised here, the import was not re-run"

duration: 15min
completed: 2026-12-08
status: complete
plan_head_before: feecbda6f4a92399df11b802c66d8e657f166778
plan_head_after: 33bfb76637443fdf8a1d06374ede569a1e280441
---

# Phase 5 Plan 02: Apple cover art in the archive Summary

**tracks.artwork_url filled for all 489 Apple-linked tracks by an idempotent developer-token-only backfill script, published in the data/archive.db snapshot, and captured by every future replace-all import**

## Performance

- **Duration:** ~15 min (start time not captured at launch; approximate)
- **Completed:** 2026-12-08T16:14Z
- **Tasks:** 3 (1 tracer, 2 TDD)
- **Files modified:** 11 (5 created, 6 modified)

## Accomplishments

- [BLOCKING] probe passed before the schema push: `GET /v1/catalog/gb/songs/{id}` returned `artwork.url` = `https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/.../{w}x{h}bb.jpg` (host `is1-ssl.mzstatic.com`, `{w}x{h}` present, plus bgColor and 1400x1400 dimensions). RESEARCH assumption A1 confirmed.
- Added `tracks.artwork_url` and applied it with `npm run db:push` (no interactive prompt); confirmed in `PRAGMA table_info(tracks)`.
- Backfill run: requested 484 distinct Apple ids, updated 489 track rows (some ids appear on more than one track row), 0 not in catalog, 0 invalid, 0 failed chunks. Second run: requested 0, updated 0. `tracks` count stayed 501.
- `npm run db:snapshot` rewrote data/archive.db: 489 tracks carry a `https://*mzstatic.com/*{w}x{h}*` template (threshold was 470). `DATABASE_URL=file:data/archive.db BETTER_AUTH_SECRET=local-build-check npm run build` succeeds.
- Tests pin the allow-list (look-alike host `mzstatic.com.evil.example`, `http:`, `javascript:`, missing `{h}`), sizing, 100-id sequential chunking, 429 backoff (1s then 2s, 3 attempts, chunk reported in failedChunks), notInCatalog and invalid-template handling.
- Import route: `ImportPlan` tracks carry `artworkUrl`; capture from catalog relationship then recovery; one batched `fetchCatalogSongs` top-up for overrides and gaps (failure logged, tracks stay null); `trackRows` writes it; summary log line `[import] artwork: N from catalog relationship, M recovered, K topped up, J still missing`.

## Task Commits

1. **Task 1: Probe, column, push, backfill, snapshot (tracer)** - `e2c09ef` (feat)
2. **Task 2: Artwork and backfill tests**
   - RED: `9ffef01` (test)
   - GREEN: `120ee6f` (feat, `artworkByAppleId`)
3. **Task 3: Re-imports keep cover art**
   - RED: `758b1a5` (test)
   - GREEN: `33bfb76` (feat)

**Plan metadata:** docs commit follows this summary.

## Tracer gate

`type="tracer"` with an automated-only verify and `HUMAN_VERIFY_MODE=end-of-phase`: the verify command was re-run after the commit and passed (`TRACER_OK`), so expansion proceeded with no checkpoint.

## TDD Gate Compliance

- Task 3: RED `758b1a5` failed on `AssertionError: playParams path carries artwork` (undefined vs the template); GREEN `33bfb76`. Valid.
- Task 2: the plan places the artwork and backfill modules in the Task 1 tracer, so their tests could not be RED. The only new behaviour in Task 2 was `artworkByAppleId`: `lib/artwork.test.ts` failed at that call (`TypeError: artworkByAppleId is not a function`, every earlier assertion passing) in `9ffef01`, then went green in `120ee6f`. `lib/artwork-backfill.test.ts` passed on first run against the tracer code (unexpected green by construction, not a wrong test: backfill chunking, backoff and write-port behaviour were written in Task 1). Not run through `gsd_run check tdd-red-evidence`: these are plain `node:assert` harnesses (repo convention), not a TAP/JUnit report, and `workflow.tdd_mode` is off.

## Files Created/Modified

- `lib/artwork.ts` - Template allow-list, sizing, `artworkByAppleId`
- `lib/artwork-backfill.ts` - Pure backfill core (chunk, retry, notInCatalog, invalidTemplate)
- `scripts/backfill-artwork.ts` - Admin-only `--probe` and default backfill; prints counts only
- `lib/apple-music-client.ts` - `artwork` attributes, `AppleHttpError`, `fetchCatalogSongsByIdDevToken`
- `lib/apple-catalog-match.ts` - `CatalogRecovery.artworkUrl`
- `app/api/import/route.ts` - Artwork capture, top-up pass, insert
- `db/schema.ts` - `artworkUrl` column
- `data/archive.db` - Re-snapshotted with the column and values
- `lib/artwork.test.ts`, `lib/artwork-backfill.test.ts`, `lib/apple-catalog-match.test.ts` - Specification harnesses

## Decisions Made

See `key-decisions` in the frontmatter.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Scoped lint instead of `npm run lint`**
- **Found during:** Task 3 verify
- **Issue:** `npm run lint` (`biome check .`) fails on 244 pre-existing errors in `.planning/sketches/**` and `.claude/skills/sketch-findings-*/sources/**` (logged in deferred-items.md by 05-01); not caused by this plan.
- **Fix:** Verified with `npx biome check app components lib scripts db` (clean). biome.json untouched, as instructed.
- **Files modified:** none

**Total deviations:** 1 (tooling scope only). **Impact:** none on shipped code.

## Authentication Gates

None. The local Apple developer key was already configured; the probe and backfill ran without prompts. The token and private key were never printed (the script prints counts and the probe prints only `{ id, artwork }`).

## Issues Encountered

None.

## Known Stubs

None.

## Threat Flags

None. No HTTP route was added (T-05-02); the script is the only trigger.

## Next Phase Readiness

`tracks.artworkUrl` is available to queries now. Per D-09 render sizes come from `artworkUrl(template, ARTWORK_SIZES.mosaic | row | hero)`. The 12 YouTube-only tracks have no artwork (null) by design. The route-level capture and top-up were typechecked and built but not exercised by a live re-import; the next real import will print the `[import] artwork:` summary line to confirm.

## Self-Check: PASSED

- Files exist: lib/artwork.ts, lib/artwork-backfill.ts, scripts/backfill-artwork.ts, lib/artwork.test.ts, lib/artwork-backfill.test.ts, data/archive.db
- Commits e2c09ef, 9ffef01, 120ee6f, 758b1a5, 33bfb76 are ancestors of HEAD
