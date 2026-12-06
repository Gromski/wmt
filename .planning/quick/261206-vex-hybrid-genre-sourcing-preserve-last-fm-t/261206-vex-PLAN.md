---
phase: quick-261206-vex
plan: 01
type: execute
quick_id: 261206-vex
description: "Hybrid genre sourcing: preserve Last.fm tags, Apple genreNames fallback"
created: 2026-12-06
mode: quick
wave: 1
depends_on: []
files_modified:
  - db/schema.ts
  - lib/genre-whitelist.ts
  - lib/analytics.ts
  - lib/analytics.test.ts
  - data/archive.db
  - lib/artist-tags.ts
  - lib/artist-tags.test.ts
  - lib/lastfm-client.ts
  - lib/lastfm-client.test.ts
  - app/api/import/route.ts
  - scripts/backfill-apple-genres.ts
  - .env.local.example
  - README.md
autonomous: true
requirements: [QUICK-261206-vex]

estimate:
  tokens: 75000
  raw_tokens: 75000
  tasks: 3
  confidence: low

must_haves:
  truths:
    - "A re-import never deletes existing artist_tags rows: an empty or failed Last.fm result leaves that artist's lastfm rows exactly as they were"
    - "Every artist that has Last.fm tags in local.db resolves to the same analytics primary genre as before the change (402 of 402 match genre-baseline.json)"
    - "Artists with no Last.fm tags get a primary genre from Apple Music catalog genreNames (generic 'Music' ignored), resolved through the Apple genre map"
    - "Last.fm is never called unless LASTFM_ENABLED=true, and a Last.fm error body logs a one-time console.warn with error code and message, never the API key"
    - "The committed data/archive.db has the artist_tags.source column, so the static Netlify build keeps working against it"
  artifacts:
    - path: db/schema.ts
      provides: "artist_tags.source column, values lastfm | apple, default lastfm"
    - path: lib/genre-whitelist.ts
      provides: "APPLE_GENRE_MAP overlay and source-aware resolveGenre(tag, source)"
    - path: lib/analytics.ts
      provides: "exported buildArtistGenreMap: prefer lastfm rows, fall back to apple rows"
    - path: lib/artist-tags.ts
      provides: "buildAppleTagRows (pure) and writeArtistTags (preserving writer)"
    - path: lib/lastfm-client.ts
      provides: "isLastfmEnabled() opt-in flag and one-time error warnings"
    - path: scripts/backfill-apple-genres.ts
      provides: "one-off seed of apple-source rows from a probe JSON for artists lacking Last.fm tags"
  key_links:
    - from: app/api/import/route.ts
      to: lib/artist-tags.ts
      via: "writeArtistTags(tx, ...) inside db.transaction, replacing the wholesale artist_tags delete + insert"
    - from: app/api/import/route.ts
      to: lib/apple-music-client.ts
      via: "relationships.catalog.data[0].attributes.genreNames carried on each plan track into buildAppleTagRows"
    - from: lib/analytics.ts
      to: lib/genre-whitelist.ts
      via: "resolveGenre(tag, source) inside buildArtistGenreMap"
    - from: lib/analytics.ts
      to: db/schema.ts
      via: "select of schema.artistTags.source in getAnalyticsData"
---

<objective>
Stop re-imports from wiping artist genre tags, and add Apple Music genres as a fallback for artists that have no Last.fm tags.

Purpose: Last.fm artist.gettoptags now returns error 33 "Pro Required". Because the import is a replace-all and fetchArtistTags turns every error into [], the 2026-12-06 re-import deleted all 1,977 artist_tags rows (restored by hand in commit 2e161c2). Any later import would delete them again. Under the user-approved "hybrid" approach, the Last.fm tags already stored stay the primary source and are never lost. Apple catalog genreNames, which the import already fetches through ?include=catalog, fill in the artists Last.fm never covered. That's about 35 today (session 33 and every future session). Last.fm becomes opt-in.

Output: an artist_tags.source column (in local.db and the committed data/archive.db); a source-aware genre resolver and analytics; a preserving tag writer used by the import; a Last.fm opt-in flag with safe warnings; and a one-off backfill that seeds Apple genres for the untagged artists into local.db. After the backfill, data/archive.db is regenerated and left uncommitted so the user can publish it.

User story: as the archive admin, I want to re-run the import without losing any artist genre tags, and I want new artists to get a genre even though Last.fm no longer answers, so that the analytics genre breakdowns stay correct and complete.
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@.planning/STATE.md
@CLAUDE.md
@app/api/import/route.ts
@lib/lastfm-client.ts
@lib/genre-whitelist.ts
@lib/analytics.ts
@lib/analytics.test.ts
@lib/apple-music-client.ts
@db/schema.ts
@lib/db.ts
@scripts/backfill-session-themes.ts
@docs/DEPLOY.md

Planner findings (grounded against the tree and local.db at HEAD 2e161c2):

- Tests: no runner is configured. Each lib/*.test.ts is a standalone node:assert script run with `npx tsx lib/<name>.test.ts`, and on success it prints a final "...all assertions passed" line. New test files follow the same pattern. At HEAD all six existing test files pass, and `npm run typecheck` and `npm run lint` (biome check .) are clean.
- Schema workflow: the project uses `drizzle-kit push`, not migrations. drizzle/0000_slippery_albert_cleary.sql is stale (it has no youtube_url, though db/schema.ts does), and nothing runs migrate. Production is a static build that reads data/archive.db (netlify.toml sets DATABASE_URL=file:data/archive.db). archive.db is a `.dump` of five music tables only, with no auth tables. `drizzle-kit push` against archive.db would try to create the auth tables, and against local.db it may prompt interactively on drift. So schema changes are applied with direct, idempotent sqlite3 ALTER statements that match the DDL drizzle would emit.
- The data: local.db and data/archive.db agree (artist_tags has 1977 rows across 403 artists; there are 33 sessions and 501 tracks). getAnalyticsData sees 437 attributed artists. 402 of them have Last.fm rows. 35 have none, and 46 artists currently resolve to a null primary genre.
- Collision check (requirement 3): adding the user's Apple keys to GENRE_MAP itself would change the primary genre of 5 artists that already have Last.fm tags. "brazilian" and "caribbean" are real Last.fm tags in local.db. The 5 changes would be Lord Kitchener null to Reggae, Maga Bo Chillout to Latin, Michel Teló Pop to Latin, Nação Zumbi Alternative to Latin, and Wilmoth Houdini World to Reggae. That breaks requirement 1. So the Apple names go in an APPLE_GENRE_MAP overlay in lib/genre-whitelist.ts that applies only to apple-source tags, and GENRE_MAP stays byte-identical. This honours the user's own condition ("verify none of these keys collide in a way that would change...") over the literal "extend GENRE_MAP".
- Baseline evidence, captured at HEAD by the planner: .planning/quick/261206-vex-hybrid-genre-sourcing-preserve-last-fm-t/genre-baseline.json maps each of the 437 attributed artist names to the primaryGenre that getAnalyticsData returned before any change.
- Apple probe input, copied durably from the session scratchpad: .planning/quick/261206-vex-hybrid-genre-sourcing-preserve-last-fm-t/apple-genres.json has the shape {storefront, tracks:[{title, artist, songGenres: string[]|null}], artists:{...}}. It has 466 tracks, and every track has songGenres, with "Music" included as Apple's generic second entry. 31 of the 35 untagged artists appear in it (the other 4 are YouTube-only fallback tracks). With the Apple map applied, 30 of those 31 resolve to a genre. "Rita Moreno, George Chakiris & West Side Story Chorus" (Musicals, Soundtrack) stays null. So after the backfill the null count drops from 46 to 16.
</context>

<tasks>

<task type="tracer">
  <name>Task 1: End-to-end source-aware genre read path (schema column, both DBs, resolver, analytics) with unchanged-primary proof</name>
  <files>db/schema.ts, lib/genre-whitelist.ts, lib/analytics.ts, lib/analytics.test.ts, data/archive.db</files>
  <action>
Wire one path end-to-end: the artist_tags.source column, then source-aware resolution, then analytics primary genre. Then prove against local.db that no Last.fm artist's primary genre moves.

1. db/schema.ts: in the artistTags table, add a column `source` defined as text("source", { enum: ["lastfm", "apple"] }), notNull, default "lastfm". Add a comment saying "lastfm" rows are the primary genre source and "apple" rows come from Apple Music catalog genreNames and are a fallback only (quick 261206-vex). Do not touch any other table.

2. Apply the column to the real databases with sqlite3. Do not use drizzle-kit push or generate: push prompts on drift and would add auth tables to archive.db, and the drizzle/ migration history is stale. Stop any running `next dev` first so local.db is not locked. For each of local.db and data/archive.db, first check `select count(*) from pragma_table_info('artist_tags') where name='source'`. Only when that returns 0, run ALTER TABLE artist_tags ADD COLUMN source text DEFAULT 'lastfm' NOT NULL, the DDL drizzle emits for that column, so a later db:push sees no diff. Existing rows become 'lastfm'. Row counts must stay at 1977 in both files. archive.db must still contain only its five music tables.

3. lib/genre-whitelist.ts: leave the GENRE_MAP object and its LOCKED header byte-identical. Add an exported type TagSource = "lastfm" | "apple". Below GENRE_MAP, add an exported APPLE_GENRE_MAP, with a header comment explaining it applies only to apple-source tags because two of its keys ("brazilian", "caribbean") are live Last.fm tags whose global mapping would flip 5 existing artists' primary genres. Its keys are normalized (lowercase) Apple genre names, and it holds exactly the user's 17 entries: "r&b/soul" Soul, "hip-hop/rap" Hip-Hop, "singer/songwriter" Singer-Songwriter, "worldwide" World, "brazilian" Latin, "salsa and tropical" Latin, "alternative rap" Hip-Hop, "underground rap" Hip-Hop, "african" World, "caribbean" Reggae, "prog-rock/art rock" Rock, "folk-rock" Rock, "traditional folk" Folk, "new age" Ambient, "electronica" Electronic, "hard rock" Rock, "roots reggae" Reggae. Add an exported set APPLE_IGNORED_GENRES containing "music" (Apple's generic genre that tags every song). Change resolveGenre to resolveGenre(tag: string, source: TagSource = "lastfm"). For lastfm it keeps today's exact lookup (GENRE_MAP only). For apple it returns null for ignored names, otherwise APPLE_GENRE_MAP, then GENRE_MAP, then null. Keep normalizeTag unchanged. The default parameter keeps every existing call site's behaviour.

4. lib/analytics.ts: export the ArtistTagRow type with a new `source: TagSource` field, and export buildArtistGenreMap. New logic, per artist: if the artist has at least one lastfm row, the primary is the first non-null resolveGenre(tag, "lastfm") over its lastfm rows in rank order, or null if none resolves. Apple rows are not consulted for that artist, even when the lastfm result is null. This is the strict reading of requirement 1: "primary genre for every artist that currently has Last.fm tags must NOT change". Only when the artist has zero lastfm rows does the primary come from its apple rows in rank order via resolveGenre(tag, "apple"). Sort each source's rows by rank and do not rely on query order. In getAnalyticsData, add `source: schema.artistTags.source` to the artist_tags select (keep the ordering), and update the comment on that query.

5. lib/analytics.test.ts: extend run() (keep the existing assertions and the final "all assertions passed" line). Import buildArtistGenreMap from ./analytics and resolveGenre from ./genre-whitelist. Add these assertions:
   (a) Each of the 17 Apple names in Apple's original casing resolves under "apple" to its target: "R&B/Soul" to Soul, "Hip-Hop/Rap" to Hip-Hop, "Singer/Songwriter" to Singer-Songwriter, "Worldwide" to World, "Brazilian" to Latin, "Salsa and Tropical" to Latin, "Alternative Rap" to Hip-Hop, "Underground Rap" to Hip-Hop, "African" to World, "Caribbean" to Reggae, "Prog-Rock/Art Rock" to Rock, "Folk-Rock" to Rock, "Traditional Folk" to Folk, "New Age" to Ambient, "Electronica" to Electronic, "Hard Rock" to Rock, "Roots Reggae" to Reggae.
   (b) resolveGenre("Music", "apple") is null. "Rock" and "Dance" under apple resolve to Rock and Dance (falling back to GENRE_MAP).
   (c) Last.fm scope is unchanged: resolveGenre("brazilian"), resolveGenre("caribbean") and resolveGenre("hip-hop/rap") are all null, and resolveGenre("soul") is Soul.
   (d) buildArtistGenreMap fixtures:
       - Last.fm only, [calypso #1, soul #2], gives Soul.
       - Last.fm wins: lastfm [rock #1] plus apple [R&B/Soul #1] gives Rock.
       - Apple fallback: apple only, [Musicals #1, R&B/Soul #2], gives Soul.
       - Last.fm present but unresolved plus apple present, lastfm [calypso] and apple [Reggae], gives null.
       - The Lord Kitchener shape, lastfm [calypso, all, trinidad, soca, caribbean], gives null.
       - Apple only and unmapped, [Soundtrack], gives null.
       - Rows passed out of rank order still resolve by rank.
  </action>
  <verify>
    <automated>npx tsx lib/analytics.test.ts && npm run typecheck && npm run lint && test "$(sqlite3 local.db "select count(*) from pragma_table_info('artist_tags') where name='source'")" = 1 && test "$(sqlite3 data/archive.db "select count(*) from pragma_table_info('artist_tags') where name='source'")" = 1 && test "$(sqlite3 local.db "select count(*) from artist_tags where source='lastfm'")" = 1977 && test "$(sqlite3 data/archive.db "select count(*) from artist_tags where source='lastfm'")" = 1977 && DATABASE_URL=file:local.db EXPECT_NULLS=46 npx tsx -e 'import { readFileSync } from "node:fs"; import { createClient } from "@libsql/client"; import { getAnalyticsData } from "./lib/analytics"; (async () => { const base: Record<string, string | null> = JSON.parse(readFileSync(".planning/quick/261206-vex-hybrid-genre-sourcing-preserve-last-fm-t/genre-baseline.json", "utf8")); const c = createClient({ url: "file:local.db" }); const lf = new Set((await c.execute({ sql: "select distinct artist_name from artist_tags where source = ?", args: ["lastfm"] })).rows.map((r) => String(r.artist_name))); const d = await getAnalyticsData(); const after: Record<string, string | null> = {}; for (const r of d.attributedRows) after[r.artistName] = r.primaryGenre; const keys = Object.keys(base).filter((a) => lf.has(a)); const bad = keys.filter((a) => after[a] !== base[a]); const nulls = Object.values(after).filter((v) => v === null).length; console.log("checked", keys.length, "changed", bad.length, bad.slice(0, 10), "nulls", nulls); process.exit(keys.length === 402 && bad.length === 0 && nulls === Number(process.env.EXPECT_NULLS) ? 0 : 1); })();' && DATABASE_URL=file:data/archive.db npx tsx -e 'import { getAnalyticsData } from "./lib/analytics"; getAnalyticsData().then((d) => { console.log("archive rows", d.attributedRows.length); process.exit(d.attributedRows.length === 501 ? 0 : 1); });'</automated>
  </verify>
  <done>
- The artist_tags.source column exists in db/schema.ts, local.db and data/archive.db. Every one of the 1977 existing rows has source='lastfm' in both databases. archive.db still lists only artist_tags, contributors, session_tracks, sessions and tracks under `.tables`.
- GENRE_MAP is unchanged (`git diff lib/genre-whitelist.ts` shows only additions after GENRE_MAP and the resolveGenre signature/body). APPLE_GENRE_MAP holds the 17 user entries.
- Gates, with baselines recorded against HEAD:
  - `grep -c 'text("source"' db/schema.ts` [HEAD=0 EXPECT==1]
  - `grep -c APPLE_GENRE_MAP lib/genre-whitelist.ts` [HEAD=0 EXPECT>=2]
  - `grep -c 'export function buildArtistGenreMap' lib/analytics.ts` [HEAD=0 EXPECT==1]
- The comparison command prints "checked 402 changed 0 ... nulls 46" against local.db. getAnalyticsData also runs against data/archive.db (501 attributed rows).
- Commit with feat(quick-261206-vex), including data/archive.db. The plan says explicitly that this commit carries data/archive.db: it holds only the schema ALTER, with identical row data, and is needed so that HEAD's code (which selects artist_tags.source) still builds on Netlify against the committed snapshot. This is not a data publish. The commit message ends with the Co-Authored-By trailer for Claude Opus 5.5 (noreply@anthropic.com in angle brackets, exactly as in recent commits). Do not push.
  </done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: Import write path that preserves tags, stores Apple genres, and makes Last.fm opt-in with safe warnings</name>
  <files>lib/artist-tags.ts, lib/artist-tags.test.ts, lib/lastfm-client.ts, lib/lastfm-client.test.ts, app/api/import/route.ts</files>
  <behavior>
    - buildAppleTagRows([{artistName:"Culture", genreNames:["Reggae","Music","Roots Reggae"]}]) gives [{artistName:"Culture", tag:"Reggae", rank:1, source:"apple"}, {artistName:"Culture", tag:"Roots Reggae", rank:2, source:"apple"}], because "Music" is dropped
    - Two tracks for one artist, ["Electronic","Music","Dance"] and ["Dance","Music","House"], rank Dance 1 (2 tracks), then Electronic 2, then House 3. Ties break by lowest within-track position, then by first seen
    - Duplicate names inside one track, such as Richie Havens' "Singer/Songwriter" listed twice, count once. Matching is case-insensitive through normalizeTag, and the first-seen casing is kept as the tag value
    - At most 5 ranks per artist. An artist whose only genres are "Music", null or empty produces no rows
    - writeArtistTags with an empty lastfm list for artist A leaves A's lastfm rows untouched, byte for byte
    - writeArtistTags with non-empty tags for artist B replaces only B's lastfm rows (ranks 1..n) and leaves every other artist's lastfm rows alone
    - writeArtistTags deletes all existing apple rows, including a stale apple row for an artist missing from the current import, and inserts the supplied apple rows
    - writeArtistTags with an empty map and no apple rows leaves the whole lastfm set intact (1977-style preservation)
    - fetchArtistTags with LASTFM_ENABLED unset returns [] and never calls fetch. isLastfmEnabled() is true only for the exact string "true"
    - With LASTFM_ENABLED=true and a body of {error:33, message:"Pro Required"}, fetchArtistTags returns [] and console.warn fires exactly once, with "33" and "Pro Required" in the message and the API key absent. A second identical error adds no warning
    - A successful toptags body returns at most 5 lowercased tag names. A rejected fetch returns [] without throwing, and its warning does not contain the key
  </behavior>
  <action>
1. Create lib/artist-tags.ts, a server-side helper with no import of @/lib/db, so tests can run it against a temp database. Imports: and, eq from drizzle-orm; schema from @/db/schema; type BaseSQLiteDatabase from drizzle-orm/sqlite-core; type ResultSet from @libsql/client; normalizeTag and APPLE_IGNORED_GENRES from @/lib/genre-whitelist. Export:
   - type AppleTagRow = { artistName: string; tag: string; rank: number; source: "apple" }.
   - Pure function buildAppleTagRows(tracks: ReadonlyArray<{ artistName: string; genreNames?: readonly string[] | null }>): AppleTagRow[]. It implements the behavior block exactly: per-track case-insensitive dedupe, drop APPLE_IGNORED_GENRES and blank names, score by number of tracks (descending), tie-break by minimum within-track index and then first-seen order, cap at 5, rank from 1, artists in first-seen order.
   - Async function writeArtistTags(db: BaseSQLiteDatabase<"async", ResultSet, typeof schema>, input: { lastfmTagsByArtist: ReadonlyMap<string, readonly string[]>; appleRows: readonly AppleTagRow[] }). It returns { lastfmArtistsReplaced: number; appleRowsWritten: number }. Both the libsql db and the transaction inside db.transaction satisfy that parameter type, since LibSQLDatabase and SQLiteTransaction both extend BaseSQLiteDatabase. Semantics (requirement 5): for each map entry whose tag list is non-empty, delete that artist's rows where source = 'lastfm' (an and(eq) on source and artistName), then insert its tags as ranks 1..n with source 'lastfm'. Entries with an empty list are skipped and never delete anything. Then delete every row where source = 'apple' and insert appleRows if there are any. That is the "Apple fallback rows are refreshed from the current import" rule. No other deletes.

2. Create lib/artist-tags.test.ts as a standalone node:assert script, in the same style as lib/analytics.test.ts and run by `npx tsx lib/artist-tags.test.ts`. The buildAppleTagRows cases are pure. For writeArtistTags, make a temp-file database: mkdtempSync under os.tmpdir(), then drizzle(createClient({ url: "file:" + path }), { schema }). Use a temp file, not ":memory:", because a libsql in-memory database loses its data across transaction(). Create artist_tags with a raw execute of the same DDL the live table now has (id integer primary key autoincrement, artist_name, tag, rank, source text default 'lastfm' not null). Seed lastfm rows for A and B, plus an apple row for a stale artist C. Run writeArtistTags inside db.transaction (mirroring the route) and assert the behavior bullets. Also run an empty-input call and assert every lastfm row is still present. Remove the temp directory at the end, and print "artist-tags.test.ts: all assertions passed".

3. lib/lastfm-client.ts:
   - Add an exported isLastfmEnabled() that returns process.env.LASTFM_ENABLED === "true", read at call time. When it is false, fetchArtistTags returns [] before any network call.
   - Replace the silent error branch. When the body carries an error field, console.warn once per distinct error code (a module-level Set of numbers), quoting the method, the numeric code and Last.fm's message text, and saying that existing artist tags are kept. Then return [].
   - In the catch branch, console.warn once per process with only the error's name (err instanceof Error ? err.name : "unknown"), and return [].
   - No log line may interpolate the request URL, its search params or the apiKey variable, because the URL carries api_key. Keep the missing-key warning as it is.
   - Update the doc comment to describe the opt-in flag and the warn-once behaviour. Add a "message?: string" field to the response type.

4. Create lib/lastfm-client.test.ts, same harness style. Stub globalThis.fetch and console.warn, recording calls, and restore both at the end. Set process.env.LASTFM_API_KEY to a sentinel value such as "test-key-SENTINEL". Run the behavior cases in this order: disabled, then the error-33 body twice, then the success body, then the rejected fetch. The once-flags are module-level and must be respected. Assert that no captured warning string contains the sentinel. Print "lastfm-client.test.ts: all assertions passed".

5. app/api/import/route.ts:
   - Add `genreNames: string[]` to the ImportPlan track type. Set it from catalogItem?.attributes?.genreNames ?? [] in the rawAppleTracks map, and to [] for fallback (YouTube) tracks. Do not add it to trackRows, which list their columns explicitly, because the tracks table has no such column.
   - After uniqueArtists, compute the Apple rows with buildAppleTagRows over plan.sessionPlans.flatMap((sp) => sp.tracks).
   - Replace the artistTagRows array with a lastfmTagsByArtist Map. Only when isLastfmEnabled() is true, keep the existing enriching loop (progress events, fetchArtistTags, 250ms delay) and store an artist's tags only if the list is non-empty. Otherwise send one progress event (stage "enriching", current 0, total 0) with a message that Last.fm enrichment is disabled, set LASTFM_ENABLED=true to enable it, existing artist genre tags are kept, and Apple Music genres are used as the fallback.
   - Inside the transaction, remove the statement that unconditionally empties the artist_tags table. Remove the trailing bulk insert of artist tag rows. In place of that insert, call writeArtistTags(tx, { lastfmTagsByArtist, appleRows }) and console.log its two counts with an "[import]" prefix.
   - Rewrite the "Replace-all (D-04)" comment so it says artist_tags is deliberately excluded from the replace-all and preserved, like the session dates: Last.fm can fail or return nothing, and wiping the table then loses every genre (quick 261206-vex).
   - Keep the transaction and the "no network I/O inside the transaction" rule (C3) intact.

Run `npx biome format --write` on the changed and new files before linting.
  </action>
  <verify>
    <automated>npx tsx lib/artist-tags.test.ts && npx tsx lib/lastfm-client.test.ts && npx tsx lib/analytics.test.ts && npm run typecheck && npm run lint && test "$(grep -v '^\s*//' app/api/import/route.ts | grep -c 'tx.delete(schema.artistTags)')" = 0 && test "$(grep -c writeArtistTags app/api/import/route.ts)" -ge 2 && test "$(grep -c genreNames app/api/import/route.ts)" -ge 2 && test "$(grep -c LASTFM_ENABLED lib/lastfm-client.ts)" -ge 1</automated>
  </verify>
  <done>
- Both new test scripts print "all assertions passed". The analytics test, typecheck and lint stay green.
- Gates, with baselines recorded against HEAD:
  - `grep -v '^\s*//' app/api/import/route.ts | grep -c 'tx.delete(schema.artistTags)'` [HEAD=1 EXPECT==0]
  - `grep -c writeArtistTags app/api/import/route.ts` [HEAD=0 EXPECT>=2]
  - `grep -c genreNames app/api/import/route.ts` [HEAD=0 EXPECT>=2]
  - `grep -c LASTFM_ENABLED lib/lastfm-client.ts` [HEAD=0 EXPECT>=1]
- No live import is run, because it needs the user's browser Apple sign-in. The preservation semantics are proven by the temp-database test.
- Commit with feat(quick-261206-vex). The message ends with the Co-Authored-By trailer for Claude Opus 5.5 (noreply@anthropic.com in angle brackets, exactly as in recent commits). Do not push.
  </done>
</task>

<task type="auto">
  <name>Task 3: Backfill Apple genres for the untagged artists into local.db, refresh the snapshot (uncommitted), document the flag</name>
  <files>scripts/backfill-apple-genres.ts, .env.local.example, README.md</files>
  <action>
1. Create scripts/backfill-apple-genres.ts, modelled on scripts/backfill-session-themes.ts (it uses db from @/lib/db and the same main().then/catch exit pattern).
   - Usage: npx tsx scripts/backfill-apple-genres.ts PATH_TO_PROBE_JSON. Exit 1 with a usage line if the argument is missing.
   - Read the file and validate it with a zod schema: tracks is an array of objects with artist (string) and songGenres (array of strings, or null). Map it to { artistName: artist, genreNames: songGenres } and run buildAppleTagRows from @/lib/artist-tags.
   - Query the distinct artistName values that have source = 'lastfm' rows. Keep only the Apple rows whose artist has none, per the user's backfill scope ("for artists lacking Last.fm tags").
   - In one db.transaction, delete existing apple rows only for the artists being seeded (an and of the source = 'apple' condition with inArray on artistName). That makes re-runs idempotent and never touches apple rows a real import wrote for other artists. Then insert the filtered rows.
   - Print the number of artists and rows seeded, and the names of probe artists that produced no rows.
   - Never touch lastfm rows. No network calls and no credentials needed.

2. Run it against local.db: DATABASE_URL=file:local.db npx tsx scripts/backfill-apple-genres.ts .planning/quick/261206-vex-hybrid-genre-sourcing-preserve-last-fm-t/apple-genres.json. Expect 31 artists seeded. Run it a second time and confirm the apple row count in local.db is unchanged (idempotent).

3. Run `npm run db:snapshot` to regenerate data/archive.db from local.db. Do NOT commit the regenerated data/archive.db. Publishing the Apple-seeded data is the user's call. Leave it as an unstaged modification, and say so in the SUMMARY with the exact publish steps from docs/DEPLOY.md.

4. .env.local.example: add a commented block next to the other keys. Last.fm genre enrichment is off by default because artist.gettoptags now returns error 33 "Pro Required" for the current key. To opt in, set LASTFM_ENABLED=true and LASTFM_API_KEY. Apple Music genres are used as the fallback either way. Leave the values empty or commented, and add no real values. Do not open .env.local itself.

5. README.md: update line 5 ("enriched with Last.fm genre tags") to say Last.fm tags are kept as the primary source with Apple Music genres as the fallback. Update line 27 ("require the Apple + Last.fm keys") to say only the Apple keys are required and Last.fm is opt-in through LASTFM_ENABLED=true. Add one sentence saying a re-import never deletes existing artist genre tags.

6. Final checks: every lib test, typecheck, lint, the unchanged-primary comparison (now expecting 16 nulls), the snapshot contents, and a production-style static build against the regenerated data/archive.db. That build is the user's requirement that the schema change works against archive.db.

7. Commit only scripts/backfill-apple-genres.ts, .env.local.example and README.md with git add on those three paths, never `git add -A`, as chore(quick-261206-vex). Confirm that data/archive.db is still an unstaged modification after the commit. The message ends with the Co-Authored-By trailer for Claude Opus 5.5 (noreply@anthropic.com in angle brackets, exactly as in recent commits). Do not push.
  </action>
  <verify>
    <automated>for f in lib/*.test.ts; do npx tsx "$f" || exit 1; done && npm run typecheck && npm run lint && test "$(sqlite3 local.db "select count(distinct artist_name) from artist_tags where source='apple'")" = 31 && test "$(sqlite3 local.db "select count(*) from artist_tags where source='lastfm'")" = 1977 && test "$(sqlite3 local.db "select count(*) from artist_tags a where a.source='apple' and exists (select 1 from artist_tags l where l.source='lastfm' and l.artist_name=a.artist_name)")" = 0 && DATABASE_URL=file:local.db EXPECT_NULLS=16 npx tsx -e 'import { readFileSync } from "node:fs"; import { createClient } from "@libsql/client"; import { getAnalyticsData } from "./lib/analytics"; (async () => { const base: Record<string, string | null> = JSON.parse(readFileSync(".planning/quick/261206-vex-hybrid-genre-sourcing-preserve-last-fm-t/genre-baseline.json", "utf8")); const c = createClient({ url: "file:local.db" }); const lf = new Set((await c.execute({ sql: "select distinct artist_name from artist_tags where source = ?", args: ["lastfm"] })).rows.map((r) => String(r.artist_name))); const d = await getAnalyticsData(); const after: Record<string, string | null> = {}; for (const r of d.attributedRows) after[r.artistName] = r.primaryGenre; const keys = Object.keys(base).filter((a) => lf.has(a)); const bad = keys.filter((a) => after[a] !== base[a]); const nulls = Object.values(after).filter((v) => v === null).length; console.log("checked", keys.length, "changed", bad.length, bad.slice(0, 10), "nulls", nulls); process.exit(keys.length === 402 && bad.length === 0 && nulls === Number(process.env.EXPECT_NULLS) ? 0 : 1); })();' && test "$(sqlite3 data/archive.db "select count(*) from artist_tags where source='apple'")" = "$(sqlite3 local.db "select count(*) from artist_tags where source='apple'")" && test "$(sqlite3 data/archive.db '.tables' | tr -s ' \n' ' ' | xargs)" = "artist_tags contributors session_tracks sessions tracks" && DATABASE_URL=file:data/archive.db BETTER_AUTH_SECRET=local-build-check npm run build</automated>
  </verify>
  <done>
- local.db has apple rows for exactly 31 artists, none of which has lastfm rows. All 1977 lastfm rows are intact.
- The comparison prints "checked 402 changed 0 ... nulls 16". Every Last.fm-tagged artist's primary genre is unchanged, and 30 previously Unspecified artists now resolve through Apple genres.
- data/archive.db is regenerated, with matching apple row counts and only the five music tables. `npm run build` against it succeeds. It is left uncommitted for the user to publish.
- scripts/backfill-apple-genres.ts, .env.local.example and README.md are committed. `git status --short data/archive.db` still shows it modified.
  </done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| server to Last.fm API | Outbound request whose URL carries api_key; the error bodies coming back are untrusted text |
| server to Apple Music API | genreNames on the catalog relationship are untrusted strings that end up stored in artist_tags |
| local.db to committed data/archive.db | Snapshot crosses into a public git repo and static site |
| admin browser to /api/import | Existing admin-only gate (unchanged) |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-261206-vex-01 | Information disclosure | lib/lastfm-client.ts warnings | medium | mitigate | Warnings quote only the error code, Last.fm's message, or err.name, never the URL or apiKey. lib/lastfm-client.test.ts asserts that a sentinel key never appears in captured warnings |
| T-261206-vex-02 | Tampering (data integrity) | app/api/import/route.ts replace-all | high | mitigate | The table-wide artist_tags delete is removed. writeArtistTags replaces lastfm rows only for artists with non-empty fresh tags. The temp-database test proves an empty or failed Last.fm result preserves rows |
| T-261206-vex-03 | Information disclosure | data/archive.db commit | medium | mitigate | Only an ALTER (Task 1) and the music-table-only db:snapshot (Task 3, uncommitted) touch it. The verify gate asserts `.tables` is exactly the five music tables |
| T-261206-vex-04 | Tampering | Apple genreNames stored as tags | low | accept | Stored as inert text through drizzle's parameterized inserts, and only ever looked up in a static map. Not rendered as HTML |
| T-261206-vex-05 | Elevation of privilege | /api/import auth gate | low | accept | The admin session and role check is unchanged by this plan |
| T-261206-vex-SC | Tampering | npm/pip/cargo installs | high | accept | No package installs in this plan. zod, drizzle-orm, @libsql/client and tsx are already present. The legitimacy gate does not apply |
</threat_model>

<verification>
- `for f in lib/*.test.ts; do npx tsx "$f" || exit 1; done` passes for all 8 test files (6 existing, 2 new).
- `npm run typecheck` and `npm run lint` are clean.
- Against local.db, all 402 Last.fm-tagged attributed artists keep their baseline primary genre (genre-baseline.json). Nulls go 46, then 46 after Task 1, then 16 after Task 3.
- artist_tags.source exists in db/schema.ts, local.db and the committed data/archive.db. The static build succeeds against data/archive.db.
- No live import is run. .env.local is never read. Nothing is pushed.
</verification>

<success_criteria>
- A future import can no longer delete artist genre tags: an empty or failed Last.fm result keeps them, and Apple rows refresh on every import.
- Analytics primary genre is unchanged for every artist with Last.fm tags, and artists without them fall back to Apple genres.
- Last.fm is off by default, opt-in through LASTFM_ENABLED=true, and its errors are logged once with code and message, never the key.
- Three atomic commits (feat, feat, chore). The Apple-seeded data/archive.db is left unstaged for the user to publish.
</success_criteria>

<output>
Create `.planning/quick/261206-vex-hybrid-genre-sourcing-preserve-last-fm-t/261206-vex-SUMMARY.md` when done
</output>
