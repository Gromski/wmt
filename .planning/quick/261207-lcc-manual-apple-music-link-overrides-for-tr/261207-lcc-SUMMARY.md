---
phase: quick-261207-lcc
plan: 01
subsystem: apple-music-import
tags: [apple-music, overrides, drizzle, dashboard, import]
status: complete
requires:
  - quick-261207-jub
  - quick-261207-kpa
provides:
  - apple_link_overrides table and admin API for manual Apple Music links
  - import reapplies overrides after the replace-all
affects:
  - app/api/import/route.ts
  - app/dashboard/page.tsx
tech-stack:
  added: []
  patterns:
    - pure override module with assert-based tsx test
    - override key = session_number + frozen normalised title/artist (no FKs)
key-files:
  created:
    - lib/apple-link-overrides.ts
    - lib/apple-link-overrides.test.ts
    - app/api/apple-link-overrides/route.ts
    - components/AppleLinkOverridesCard.tsx
  modified:
    - db/schema.ts
    - lib/apple-music-client.ts
    - lib/artist-tags.ts
    - lib/artist-tags.test.ts
    - app/api/import/route.ts
    - app/dashboard/page.tsx
decisions:
  - "Override key is session_number + overrideKeyPart(title) + overrideKeyPart(artist); overrideKeyPart is frozen (NFKC, lowercase, collapse whitespace) and independent of normalizeForMatch"
  - "Precedence in the import: catalog relationship, then override, then playParams/search recovery"
  - "gb only: the save route verifies the song in the gb catalog and rejects (422) otherwise"
  - "apple_link_overrides is not part of db:snapshot; tracks.apple_id already carries the values to production"
  - "Genre tags on save use insert-only insertAppleTagsIfMissing, never the full-import writer"
metrics:
  commits: 3
  plan_head_before: ece76bd0d39eb1e5d6f1f2d95a7cfb0dec371783
  plan_head_after: 87b414fa51b8b19863b7060e92e7f92dab128643
  actuals:
    tokens: 13000
    tasks: 3
    commits: 3
completed: 2026-12-07
---

# Phase quick-261207-lcc Plan 01: Manual Apple Music link overrides Summary

Admin-pasted Apple Music links (song URL, album URL with ?i=, or bare ID) for the 6 tracks automatic recovery cannot link, verified against the gb catalogue, stored in a new `apple_link_overrides` table keyed by session + normalised title/artist, and reapplied by every import ahead of automatic recovery.

## What was built

- **Task 1 (tracer, 39bff60):** `appleLinkOverrides` table (unique index on session_number, title_key, artist_key; no foreign keys). Pure `lib/apple-link-overrides.ts` (strict URL parser, frozen key normaliser, split/classify/metadata helpers) with `lib/apple-link-overrides.test.ts` (all plan behaviour cases pass). `fetchCatalogSong` (gb, developer token only, 404 -> null). Admin-only `POST /api/apple-link-overrides`: 401/403, 400 for bad input, 404 unknown track, 400 for YouTube-only picks, 409 for catalogue-linked tracks, 500/502 for token/lookup failures, 422 when gb does not return the ID, otherwise upserts the override and updates the track (apple_id, isrc, release_year only if null) in one transaction.
- **Task 2 (1eef78b):** `DELETE /api/apple-link-overrides?id=` (removes the override, clears apple_id/isrc only on tracks still carrying the override's own appleId). `AppleLinkOverridesCard` client component (missing-track rows with URL input + Save, "Manual links" with status badge, server-built gb link with `rel="noopener noreferrer"`, Remove). Dashboard queries (admin only) for missing tracks, overrides and statuses.
- **Task 3 (87b414f):** `insertAppleTagsIfMissing` (insert-only, per artist with no apple rows) with tests, called inside the save transaction. Import: reads overrides once, `splitMissingByOverride` per playlist, overridden items skip recovery, precedence line `catalogItem?.id ?? overrideFields?.appleId ?? recovered?.appleId ?? null`, per-override applied log, summary `[import] Apple link overrides: N applied, M unused` plus one line per unused override. Replace-all transaction is unchanged and never touches the overrides table.

## DDL applied to local.db

Backed up first to `local.db.bak-261207-lcc` (repo root, untracked, not gitignored: delete it or leave it out of commits). Output of `npx drizzle-kit export`, with IF NOT EXISTS added, executed with sqlite3 (`.timeout 5000`):

```sql
CREATE TABLE IF NOT EXISTS `apple_link_overrides` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`session_number` integer NOT NULL,
	`title_key` text NOT NULL,
	`artist_key` text NOT NULL,
	`title` text NOT NULL,
	`artist_name` text NOT NULL,
	`apple_id` text NOT NULL,
	`isrc` text,
	`release_year` integer,
	`genre_names` text DEFAULT '[]' NOT NULL,
	`source_url` text NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS `apple_link_overrides_key_idx` ON `apple_link_overrides` (`session_number`,`title_key`,`artist_key`);
```

local.db still has 501 tracks, the new table has 0 rows, and exactly 6 tracks have apple_id NULL and youtube_url NULL. data/archive.db and the db:snapshot script are untouched.

## Live checks

Dev server on :3000 was reachable. Unauthenticated `POST` and `DELETE` on `/api/apple-link-overrides` both returned 401. No WARN lines.

## Deviations from Plan

**1. [Rule 3 - Blocking] Biome vs. grep gate on the appleId precedence line.** Biome wraps the single-line chain `catalogItem?.id ?? overrideFields?.appleId ?? recovered?.appleId ?? null` (over 80 columns), which would break the plan's grep gate. Added a `// biome-ignore format:` comment on that property so the line stays on one line. File: app/api/import/route.ts. Commit 87b414f.

**2. Commit trailer.** The plan and task instructions asked for `Co-Authored-By: Claude Opus 5.5`; the runtime attribution rule for this session specifies `Claude Sonnet 5.5`, which is the model that did the work. All three commits use the Sonnet 5.5 trailer. The first commit was amended once, before anything else was built on it, to correct this.

Otherwise the plan was executed as written. The `test(...)` RED steps were run (module missing; `insertAppleTagsIfMissing` missing) but not committed separately.

## Verification performed

- All 10 `lib/*.test.ts` pass (including new `apple-link-overrides.test.ts` and extended `artist-tags.test.ts`); `npm run typecheck` and `npx biome check db lib app components` clean.
- Upsert (`onConflictDoUpdate` on the three-column target) exercised against a scratch copy of local.db: second save replaced the first row.
- All plan grep gates pass: precedence line, `splitMissingByOverride(` in import, `insertAppleTagsIfMissing(` in overrides route, no `writeArtistTags` in overrides route, no overrides-table delete in import, import route still has exactly 3 top-level exports, snapshot dump list unchanged, `git diff -- data/archive.db` empty.
- Not done by the executor (needs the user's sign-in and a live Apple developer token): the authenticated Save/Remove round trip and a real re-import.

## Known Stubs

None.

## Threat Flags

None beyond the plan's threat model. The new route reads no secrets other than via `generateAppleDeveloperToken()` and never logs or returns the token.

## User verification steps

1. On /dashboard, paste a UK Apple Music link for each of the 6 tracks (Cholera S6, Walls of Jerusalem S9, Весна S11, Under the Boardwalk S15, Inspiration S20, Yeke Yeke S29) and press Save. Each moves to "Manual links" with status Linked, and the matched title/artist toast confirms the song. Under the Boardwalk may be refused as not in the UK catalogue; that refusal is correct because a gb link would be dead.
2. `sqlite3 local.db "select count(*) from tracks where apple_id is null and youtube_url is null"` prints 0 (or 1 if Under the Boardwalk was refused). Open the session pages (S6, S9, S11, S15, S20, S29) and confirm the Apple Music link opens the right song.
3. Optional survival check: re-import from /dashboard. The server log shows `[import] Apple link overrides: 6 applied, 0 unused` (or 5), the "still missing" list no longer names them, the count from step 2 is unchanged and every override still shows Linked.
4. Publishing stays your call: `npm run db:snapshot`, then commit data/archive.db. The snapshot carries the links through tracks.apple_id.

## Self-Check: PASSED

- FOUND: lib/apple-link-overrides.ts, lib/apple-link-overrides.test.ts, app/api/apple-link-overrides/route.ts, components/AppleLinkOverridesCard.tsx
- FOUND commits on gsd/quick-261207-lcc: 39bff60, 1eef78b, 87b414f
