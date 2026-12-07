---
phase: quick-261207-lcc
plan: 01
type: execute
quick_id: 261207-lcc
description: "Manual Apple Music link overrides for tracks with no catalog match"
created: 2026-12-07
mode: quick
wave: 1
depends_on: []
files_modified:
  - db/schema.ts
  - lib/apple-link-overrides.ts
  - lib/apple-link-overrides.test.ts
  - lib/apple-music-client.ts
  - lib/artist-tags.ts
  - lib/artist-tags.test.ts
  - app/api/apple-link-overrides/route.ts
  - app/api/import/route.ts
  - components/AppleLinkOverridesCard.tsx
  - app/dashboard/page.tsx
autonomous: true
requirements: [QUICK-261207-lcc]

estimate:
  tokens: 65000
  raw_tokens: 65000
  tasks: 3
  confidence: low

must_haves:
  truths:
    - "On /dashboard an admin sees a 'Missing Apple Music links' card listing every track with apple_id NULL and youtube_url NULL (session number, title, artist). Pasting a music.apple.com song link, an album link carrying ?i=<songId>, or a bare numeric song ID and pressing Save links that track at once: tracks.apple_id is set, and the session page shows the Apple Music link without a re-import"
    - "Anything that is not https://music.apple.com/{2-letter store}/song/[slug/]{numericId}, https://music.apple.com/{store}/album/{slug}/{albumId}?i={numericId}, or a bare numeric ID is rejected with HTTP 400 and a readable reason, and nothing is stored"
    - "A song ID that the gb catalog lookup does not return is rejected with HTTP 422 and a message saying it is not in the UK catalogue (the session page always links music.apple.com/gb), and nothing is stored"
    - "Overrides survive a full re-import. The import matches each stored override by session_number + normalised title + normalised artist to an Apple playlist track that has no catalog-relationship ID, applies its apple_id/isrc/release_year/genres, skips automatic recovery for that track, and logs every applied and every unused override"
    - "A track whose apple_id comes from the Apple catalog relationship is never changed by an override (import precedence is catalog, then override, then automatic recovery; the save route answers 409), and the import never deletes apple_link_overrides rows"
    - "The dashboard lists existing overrides with a status (linked / catalog link now used / not applied / no matching track) and a Remove action. Remove deletes the override and clears the apple_id and isrc it set on the current track, so the track returns to the missing list"
    - "Saving a link adds apple-source genre tags for that artist only when the artist has none yet. lastfm rows and other artists' apple rows are untouched"
    - "data/archive.db and the db:snapshot script are unchanged"
  artifacts:
    - path: db/schema.ts
      provides: "appleLinkOverrides table (apple_link_overrides) with unique index on (session_number, title_key, artist_key) and no foreign keys"
    - path: lib/apple-link-overrides.ts
      provides: "pure parseAppleMusicSongInput, overrideKeyPart, overrideKey, indexOverrides, splitMissingByOverride, overrideTrackFields, catalogSongMetadata, classifyOverrides"
    - path: lib/apple-link-overrides.test.ts
      provides: "assert-based harness run with npx tsx"
    - path: lib/apple-music-client.ts
      provides: "fetchCatalogSong(id, devToken): single gb catalog song lookup using only the developer token, 404 -> null"
    - path: app/api/apple-link-overrides/route.ts
      provides: "admin-only POST (parse, verify in gb catalog, upsert override, update current track, add genre tags) and DELETE (remove override, clear the track fields it set)"
    - path: components/AppleLinkOverridesCard.tsx
      provides: "client card: missing-link rows with URL input + Save, existing overrides with status + Remove"
    - path: app/dashboard/page.tsx
      provides: "admin-only queries for missing tracks, overrides and statuses; renders the card"
    - path: lib/artist-tags.ts
      provides: "insertAppleTagsIfMissing(db, rows): inserts apple rows only for artists with no apple rows"
    - path: app/api/import/route.ts
      provides: "override application before automatic recovery, applied/unused override logging"
  key_links:
    - from: components/AppleLinkOverridesCard.tsx
      to: app/api/apple-link-overrides/route.ts
      via: "fetch POST { trackId, url } and DELETE ?id=<overrideId>, then router.refresh()"
    - from: app/api/apple-link-overrides/route.ts
      to: lib/apple-music-client.ts
      via: "fetchCatalogSong(appleId, generateAppleDeveloperToken()) verifies the ID in the gb catalog before anything is written"
    - from: app/api/apple-link-overrides/route.ts
      to: db/schema.ts
      via: "upsert into appleLinkOverrides with onConflictDoUpdate target [sessionNumber, titleKey, artistKey], plus update of the tracks row, in one transaction"
    - from: app/api/import/route.ts
      to: lib/apple-link-overrides.ts
      via: "indexOverrides(rows) once per import; splitMissingByOverride(parsed.sessionNumber, missing, index) per playlist; overrideTrackFields(override) in the rawAppleTracks merge"
    - from: app/dashboard/page.tsx
      to: lib/apple-link-overrides.ts
      via: "classifyOverrides(overrides, appleTracks) computes the status shown per override"
---

<objective>
Let the admin paste Apple Music links for the 6 Apple playlist tracks that automatic recovery cannot link, and keep those links across re-imports.

Purpose: 6 tracks sit in the user's Apple Music session playlists but come back with no catalog relationship, no usable playParams.catalogId and no strict gb search match: Cholera - The Rebel Wheel (S6), Walls of Jerusalem (Remastered) - Yabby You (S9), Весна - DakhaBrakha (S11), Under the Boardwalk - Tom Tom Club (S15), Inspiration (feat. Arnold Jarvis) - Kerri Chandler (S20), Yeke Yeke (Hardfloor Mix) - Mory Kanté (S29). local.db today has exactly these 6 rows with apple_id NULL and youtube_url NULL (track ids 6799, 6848, 6882, 6949, 7021, 7164; these ids change on every import). The 9 YouTube-only fallback picks (youtube_url set) are not on Apple Music and are excluded everywhere in this plan.

Output: a new apple_link_overrides table, a pure override module with tests, a gb single-song catalog lookup, an admin API (POST/DELETE), a dashboard card, a tag helper, and import wiring that reapplies overrides after the replace-all.
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@.planning/STATE.md
@CLAUDE.md
@.planning/quick/261207-jub-recover-missing-apple-music-catalog-ids-/261207-jub-SUMMARY.md
@.planning/quick/261207-kpa-loosen-apple-catalog-matcher-for-known-m/261207-kpa-SUMMARY.md
@db/schema.ts
@app/api/import/route.ts
@app/api/sessions/[id]/attribution/route.ts
@app/dashboard/page.tsx
@components/AttributionErrorCard.tsx
@components/SessionDateTable.tsx
@lib/apple-music-client.ts
@lib/apple-catalog-match.ts
@lib/artist-tags.ts
@lib/artist-tags.test.ts

Design decisions (made by the planner, with reasons):
- Override key = session_number + overrideKeyPart(title) + overrideKeyPart(artist), not session_number + position. Positions come from buildSessionTrackPositions (playlist order plus where YouTube fallbacks land), so they shift whenever a playlist is edited or a fallback moves. Title and artist are the Apple library item's own strings. The import reads the same strings (item.attributes.name / artistName) that the tracks row stores, so save-time and import-time keys agree, and the key survives reordering. Two identical title+artist pairs in one session would be the same song, so one override is correct for both.
- overrideKeyPart is a dedicated, frozen normaliser: NFKC, lowercase, collapse whitespace, trim. Punctuation and qualifiers are kept. It deliberately does NOT reuse normalizeForMatch from lib/apple-catalog-match.ts, because that matcher keeps changing (quick 261207-kpa changed it) and every change would orphan stored keys.
- The override row stores the catalog metadata fetched at save time (isrc, release_year, genre_names as JSON). The import then applies overrides from the DB alone, with no extra Apple request, and the application step stays pure and testable.
- Overrides apply only to Apple playlist items with no catalog-relationship ID. Precedence in the import: catalog relationship, then override, then playParams/search recovery. Overridden items skip recovery entirely, so an override always beats a search match. An override never replaces a catalog ID. The save route returns 409 for a track that already has a non-override apple_id.
- gb only. The session page builds https://music.apple.com/gb/song/{id} (appleLink in app/sessions/[sessionNumber]/page.tsx), so the save route verifies the ID with GET /v1/catalog/gb/songs/{id} and rejects it if gb does not return it. The URL's storefront segment is accepted but ignored, since only the numeric ID matters. When the pasted storefront is not gb, the 422 message names it and asks for the UK link. No "save anyway" option: an unverified ID would publish a dead link. Under the Boardwalk was US-only in earlier probes, so it may legitimately be refused.
- Snapshot: apple_link_overrides is NOT added to the db:snapshot dump. Production is a static build that reads only tracks.apple_id, which already carries every override value (written immediately on save and again on every import). Admin and import never run in production (docs/DEPLOY.md), so the table has no consumer there, and data/archive.db stays limited to the five music tables.
- Genre tags on save: the existing all-apple-rows writer in lib/artist-tags.ts deletes EVERY apple-source row before inserting, and genreNames are not stored on tracks, so it cannot be called with one track's rows. A new helper, insertAppleTagsIfMissing, inserts apple rows only for artists that have none. The next import rebuilds all apple rows from scratch, including the override genres.
- Schema rollout: the project does not use drizzle-kit push/generate for app tables. drizzle/0000_slippery_albert_cleary.sql only has the auth tables, so the migration history is stale. push prompts on drift. Quick 261206-vex set the precedent of applying DDL that matches drizzle's output with sqlite3. This change only adds a table, so the executor applies it to local.db directly. data/archive.db is never touched.

Facts the executor needs (verified at planning time):
- No test runner. Tests are lib/*.test.ts files using node:assert/strict, run with `npx tsx lib/<name>.test.ts`. Copy the header and async run() style from lib/artist-tags.test.ts, which also shows the temp-file libsql database pattern (mkdtempSync + createClient + drizzle + raw `create table`).
- Auth pattern for route handlers (app/api/import/route.ts, app/api/sessions/[id]/attribution/route.ts): `auth.api.getSession({ headers: await headers() })`, 401 when there is no session, then 403 when `session.user.role !== "admin"`, before the body is parsed. The dashboard renders admin cards only when `isAdmin`.
- Next.js route modules may only export HTTP handlers and route config, so all helpers go in lib/. app/api/import/route.ts has exactly 3 top-level exports (maxDuration, buildSessionTrackPositions, POST) and must keep exactly those.
- lib/apple-catalog-match.ts already exports isCatalogSongId (/^\d+$/), appleSongUrl(id) (https://music.apple.com/gb/song/{id}) and artistsMatch(a, b). Reuse them.
- appleGet in lib/apple-music-client.ts always sends a Music-User-Token. The dashboard has no MusicKit user token, so the new fetchCatalogSong sends only the developer token. Catalog endpoints need only that. [ASSUMED] Response shape: GET /v1/catalog/gb/songs/{id} returns `{ data: [song] }`, and HTTP 404 when gb lacks the ID.
- The existing all-apple-rows writer is `writeArtistTags` in lib/artist-tags.ts. It must not be called from the overrides route.
- A `next dev` server is running on :3000 against local.db. Do not run `next build` and do not touch .next. An unauthenticated POST to http://127.0.0.1:3000/api/import returns 401 at HEAD, and the live gates use the same check on the new route. If the server is not reachable (curl code 000), the gate prints a WARN line and the executor notes that in the SUMMARY. Do not start another dev server.
- Do not read .env.local. Do not modify data/archive.db. Do not push. local.db is gitignored.
- Lint gate: `npx biome check db lib app components` (clean at HEAD). Biome may reformat touched files; apply its fixes.
- Commits: the commit guard blocks main, so create and use the local branch gsd/quick-261207-lcc. Messages follow `feat(quick-261207-lcc): ...` (a `test(quick-261207-lcc): ...` RED commit is fine) and end with the line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

Orchestrator design coverage: new Drizzle table that the import does not delete (Task 1, Task 3 guard); stable key, with session_number + normalised title/artist chosen and justified above (Task 1); import applies overrides after/over recovery, catalog IDs untouched, each applied override logged (Task 3); dashboard card with missing list + Save and overrides list + Remove (Task 2); strict URL parsing for song/album?i=/bare id (Task 1); dev-token gb catalog verification, override stored, current track updated immediately with apple_id/isrc/release_year-if-null (Task 1); genre tags written through lib/artist-tags.ts (Task 3); POST/DELETE handlers with admin auth (Tasks 1-2); snapshot decision (above, guarded in Task 3); pure logic in lib/apple-link-overrides.ts with an npx tsx test (Task 1).
</context>

<tasks>

<task type="tracer" tdd="true">
  <name>Task 1: End-to-end save path: pasted Apple Music URL -> parsed + gb-verified ID -> stored override -> linked tracks row</name>
  <files>db/schema.ts, lib/apple-link-overrides.ts, lib/apple-link-overrides.test.ts, lib/apple-music-client.ts, app/api/apple-link-overrides/route.ts</files>
  <precondition>local.db exists at the repo root and has no apple_link_overrides table (sqlite_master count 0)</precondition>
  <behavior>
    - parseAppleMusicSongInput("https://music.apple.com/gb/song/cholera/1234567890") -> { ok: true, appleId: "1234567890", storefront: "gb" }
    - parseAppleMusicSongInput("https://music.apple.com/gb/song/1234567890") (no slug) -> ok, appleId "1234567890"
    - parseAppleMusicSongInput("https://music.apple.com/gb/album/whores-breakfast/987654321?i=1234567890") -> ok, appleId "1234567890" (the song, not the album)
    - parseAppleMusicSongInput("https://music.apple.com/us/album/tom-tom-club/123?ls=1&i=456") -> ok, appleId "456", storefront "us"; a trailing slash on a song URL is accepted
    - parseAppleMusicSongInput("  1234567890  ") -> ok, appleId "1234567890", storefront null
    - Each of these returns ok false with a non-empty error: "" ; "i.AbC123" ; "12345678901234567890" (20 digits) ; "https://music.apple.com/gb/album/whores-breakfast/987654321" (no i) ; the same with "?i=abc" ; "https://music.apple.com/gb/song/cholera/abc" ; "http://music.apple.com/gb/song/x/1" ; "https://music.apple.com.evil.example/gb/song/x/1" ; "https://evil.example/gb/song/x/1" ; "https://geo.music.apple.com/gb/song/x/1" ; "https://user:pw@music.apple.com/gb/song/x/1" ; "https://music.apple.com:8443/gb/song/x/1" ; "https://music.apple.com/gb/playlist/x/pl.123" ; "https://music.apple.com/gb/artist/x/123" ; "https://music.apple.com/GBR/song/x/1" ; "https://music.apple.com/gb/song/a/b/123" ; "javascript:alert(1)" ; a 501-character string
    - overrideKeyPart("  Walls  of Jerusalem (Remastered) ") === "walls of jerusalem (remastered)"; overrideKeyPart("Весна") === "весна"; overrideKeyPart("Mory Kanté") written precomposed equals overrideKeyPart of "Mory Kante" + U+0301; overrideKeyPart("Walls of Jerusalem (Remastered)") !== overrideKeyPart("Walls of Jerusalem")
    - overrideKey(6, "Cholera", "The Rebel Wheel") === overrideKey(6, " cholera ", "THE REBEL WHEEL") and !== overrideKey(7, "Cholera", "The Rebel Wheel")
    - splitMissingByOverride(29, [{ key: 3, title: "Yeke Yeke (Hardfloor Mix)", artistName: "Mory Kanté", ... }, { key: 7, title: "Other", artistName: "X", ... }], indexOverrides([override for 29/"yeke yeke (hardfloor mix)"/"mory kanté", override for 30 with the same title/artist])) -> overridden [{ key: 3, override: the S29 row }], remaining [the key 7 item] (input order kept, extra fields preserved); the S30 override never matches in S29
    - overrideTrackFields({ appleId: "1", isrc: "GBX", releaseYear: 1989, genreNames: "[\"Dance\",\"Music\"]", ... }) -> { appleId: "1", isrc: "GBX", releaseYear: 1989, genreNames: ["Dance","Music"] }; genreNames "not json", "{\"a\":1}" -> []; "[1,\"Pop\"]" -> ["Pop"]; never throws
    - catalogSongMetadata({ id: "1", attributes: { isrc: "GBX", releaseDate: "1989-05-01", genreNames: ["Dance"] } }) -> { isrc: "GBX", releaseYear: 1989, genreNames: ["Dance"] }; { id: "1" } -> { isrc: null, releaseYear: null, genreNames: [] }; releaseDate "abc" -> releaseYear null
    - classifyOverrides: an override whose session/title/artist matches a track with the same appleId -> "applied"; matching track with a different non-null appleId -> "superseded"; matching track with appleId null -> "not-applied"; no track with that key in that session -> "no-matching-track"
  </behavior>
  <action>
Write lib/apple-link-overrides.test.ts first, covering the behavior list (RED: the module does not exist yet), then implement in this order.

1. db/schema.ts: append `export const appleLinkOverrides = sqliteTable("apple_link_overrides", {...}, (t) => [uniqueIndex("apple_link_overrides_key_idx").on(t.sessionNumber, t.titleKey, t.artistKey)])`, importing uniqueIndex from drizzle-orm/sqlite-core. Columns: id integer primaryKey autoIncrement; sessionNumber integer("session_number") notNull; titleKey text("title_key") notNull; artistKey text("artist_key") notNull; title text notNull (display copy); artistName text("artist_name") notNull; appleId text("apple_id") notNull (numeric catalog song ID, text like tracks.apple_id); isrc text nullable; releaseYear integer("release_year") nullable; genreNames text("genre_names") notNull default "[]" (JSON array of Apple genreNames); sourceUrl text("source_url") notNull (the trimmed input as pasted; never rendered as a link); createdAt integer("created_at", { mode: "timestamp_ms" }) with the same unixepoch default and notNull as the auth tables. Add a comment that it deliberately has NO references() to sessions or tracks, because the import's replace-all deletes and rebuilds those (track IDs change), so the key is session_number + normalised title/artist (quick 261207-lcc).

2. Apply the table to local.db only. Run `npx drizzle-kit export`, which prints SQL from db/schema.ts and connects to no database. Copy out the apple_link_overrides CREATE TABLE and CREATE UNIQUE INDEX statements, add IF NOT EXISTS to both, and execute them with sqlite3 against local.db, preceded by `.timeout 5000` because the dev server holds the file open. If export fails, use the DDL drizzle emits for this schema: CREATE TABLE `apple_link_overrides` with `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL, `session_number` integer NOT NULL, `title_key` text NOT NULL, `artist_key` text NOT NULL, `title` text NOT NULL, `artist_name` text NOT NULL, `apple_id` text NOT NULL, `isrc` text, `release_year` integer, `genre_names` text DEFAULT '[]' NOT NULL, `source_url` text NOT NULL, `created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL; then CREATE UNIQUE INDEX `apple_link_overrides_key_idx` ON `apple_link_overrides` (`session_number`,`title_key`,`artist_key`). Do not run db:push or db:generate (see context: push prompts on drift; the migration history is stale). Never touch data/archive.db. Put the exact DDL used in the SUMMARY so the user can repeat it on another machine.

3. lib/apple-music-client.ts: add `export async function fetchCatalogSong(id: string, devToken: string): Promise<AppleCatalogSong | null>`. It throws Error("Invalid catalog song id") unless isCatalogSongId-style /^\d+$/ holds (guards the URL path). It does a plain fetch of `${AM_BASE}/catalog/${APPLE_STOREFRONT}/songs/${id}` with only the `Authorization: Bearer <devToken>` header and no Music-User-Token (the dashboard has none; catalog endpoints need only the developer token). 404 returns null. Any other non-ok status throws Error(`Apple Music API <status> on /catalog/<storefront>/songs/<id>`) (status and path only, never a token). ok returns `data?.[0] ?? null`. Mark the response shape [ASSUMED] like the neighbouring interfaces. Leave every existing function unchanged.

4. lib/apple-link-overrides.ts (new, pure). Header comment in the style of lib/artist-tags.ts: no import of @/lib/db or @/lib/auth. It may import isCatalogSongId/appleSongUrl from @/lib/apple-catalog-match and the AppleCatalogSong type from @/lib/apple-music-client. Exports:
   - `type ParsedAppleSongInput = { ok: true; appleId: string; storefront: string | null } | { ok: false; error: string }` and `parseAppleMusicSongInput(input: string)`. Trim. Empty or longer than 500 chars -> error. /^\d{1,15}$/ -> ok with storefront null. Otherwise parse with `new URL` in try/catch and require all of: protocol "https:", hostname exactly "music.apple.com", empty port, empty username and password. Path segments are pathname split on "/" with empties dropped. Segment 0 must match /^[a-z]{2}$/ (storefront). If segment 1 is "song", there must be 3 or 4 segments and the last must match /^\d{1,15}$/. If segment 1 is "album", there must be 3 or 4 segments and searchParams "i" must match /^\d{1,15}$/. With "i" missing, the error explains that this is an album link and the song's own link (or an album link with ?i=) is needed. Anything else gets the error "Only Apple Music song links are supported: music.apple.com/<store>/song/... or music.apple.com/<store>/album/...?i=<song id>, or a numeric song ID." Errors never echo the input.
   - `overrideKeyPart(s)`: normalize("NFKC"), toLowerCase, collapse every whitespace run to one space, trim. Frozen: do not reuse normalizeForMatch (see context).
   - `overrideKey(sessionNumber, title, artistName)`: JSON.stringify([sessionNumber, overrideKeyPart(title), overrideKeyPart(artistName)]).
   - `type OverrideLike = { sessionNumber: number; titleKey: string; artistKey: string; appleId: string; isrc: string | null; releaseYear: number | null; genreNames: string }`. The Drizzle select row type is assignable to it.
   - `indexOverrides<O extends OverrideLike>(rows: O[]): Map<string, O>`, keyed by JSON.stringify([sessionNumber, titleKey, artistKey]), i.e. the same string overrideKey builds from raw values.
   - `splitMissingByOverride<T extends { key: number; title: string; artistName: string }, O extends OverrideLike>(sessionNumber: number, missing: T[], index: Map<string, O>): { overridden: Array<{ key: number; override: O }>; remaining: T[] }`. Input order is kept and every item lands in exactly one list.
   - `overrideTrackFields(o: OverrideLike): { appleId: string; isrc: string | null; releaseYear: number | null; genreNames: string[] }`. Safe JSON.parse of genreNames: non-arrays and bad JSON give [], and non-string entries are dropped.
   - `catalogSongMetadata(song: AppleCatalogSong): { isrc: string | null; releaseYear: number | null; genreNames: string[] }`. releaseYear = Number(releaseDate.slice(0, 4)) || null, the same rule as the import.
   - `type OverrideStatus = "applied" | "superseded" | "not-applied" | "no-matching-track"` and `classifyOverrides<O extends OverrideLike & { id: number }>(overrides: O[], tracks: Array<{ sessionNumber: number; title: string; artistName: string; appleId: string | null }>): Map<number, OverrideStatus>`, with the rules from the behavior list. When several tracks share the key, "applied" wins if any one has the override's appleId.

5. app/api/apple-link-overrides/route.ts (new): `export async function POST(request: Request)` only in this task. Steps, in order: (a) auth exactly as app/api/import/route.ts (401, then 403). (b) Parse the body with `request.json().catch(() => ({}))`. trackId must be a positive integer and url a string, else 400. (c) parseAppleMusicSongInput(url); on failure return 400 with its error. (d) Load the track: tracks inner-joined with session_tracks and sessions where tracks.id = trackId, selecting id, title, artistName, appleId, isrc, releaseYear, youtubeUrl and sessions.sessionNumber. None -> 404. youtubeUrl non-null -> 400 "YouTube-only picks are not on Apple Music". (e) Compute titleKey/artistKey with overrideKeyPart and select any existing override for (sessionNumber, titleKey, artistKey). If track.appleId is non-null and not equal to that existing override's appleId, return 409 "This track already has an Apple Music link from the catalogue." (f) Get the developer token with generateAppleDeveloperToken() in try/catch (500 "Apple developer token is not configured"), then call fetchCatalogSong in try/catch (502 "Apple Music lookup failed, try again", with the error logged server-side only). If it returns null, return 422 `Apple Music song <id> is not in the UK (gb) catalogue, so the link on the session page would not work.` When the parsed storefront is non-null and not "gb", append ` The link you pasted is from the "<storefront>" store; find the song in the UK store and copy that link instead.` (g) metadata = catalogSongMetadata(song). In one db.transaction: upsert appleLinkOverrides with values { sessionNumber, titleKey, artistKey, title, artistName, appleId, isrc, releaseYear, genreNames: JSON.stringify(genres), sourceUrl: trimmed input } and onConflictDoUpdate target [sessionNumber, titleKey, artistKey], setting every field except id and createdAt. Then update that tracks row: appleId, isrc = metadata.isrc, and releaseYear = metadata.releaseYear only when the row's releaseYear is null. (h) console.log `[apple-link-override] saved S<n> "<title>" - <artist> -> <appleSongUrl(id)>`. (i) Return 200 JSON { override: { sessionNumber, title, artistName, appleId, url: appleSongUrl(appleId) }, matched: { title, artistName, albumName } taken from the song attributes (null when absent), warning }. warning is a string such as `Apple lists this song as "<name>" by <artist>; check it is the right one.` when artistsMatch(track.artistName, song artistName) is false, else null; the save still happens. No other top-level exports.
  </action>
  <verify>
    <automated>npx tsx lib/apple-link-overrides.test.ts && npm run typecheck && npx biome check db lib app components && test "$(sqlite3 -readonly local.db "select count(*) from sqlite_master where name in ('apple_link_overrides','apple_link_overrides_key_idx')")" -eq 2 && test "$(sqlite3 -readonly local.db 'select count(*) from tracks')" -eq 501 && git diff --quiet -- data/archive.db && test "$(grep -c '^export async function POST' app/api/apple-link-overrides/route.ts)" -eq 1 && code=$(curl -s -o /dev/null -w '%{http_code}' -m 60 -X POST http://127.0.0.1:3000/api/apple-link-overrides -H 'content-type: application/json' -d '{}' || true) && { [ "$code" = 401 ] || { [ "$code" = 000 ] && echo "WARN: dev server not reachable, live 401 check skipped"; }; }</automated>
    Baselines: test file [HEAD=absent EXPECT==present]; table+index in local.db via sqlite_master [HEAD=0 EXPECT==2]; tracks rows [HEAD=501 EXPECT==501 @ece76bd GUARD MUTATION: DDL applied to local.db deletes or rewrites track data]; data/archive.db git-diff exit status [HEAD=0 EXPECT==0 @ece76bd GUARD MUTATION: executor writes the new table into data/archive.db]; POST export [HEAD=absent EXPECT==1]; live unauthenticated POST status [HEAD=404 EXPECT==401] (the same probe against /api/import returns 401 at HEAD).
  </verify>
  <done>
    Tests, typecheck and biome pass. local.db has the new table and unique index and still has 501 tracks. The new route answers 401 to an unauthenticated POST. A signed-in admin POST with a valid gb link sets apple_id on that track and stores the override.
  </done>
</task>

<task type="auto">
  <name>Task 2: Dashboard card: paste-and-save for missing links, list of overrides with status and Remove</name>
  <files>app/api/apple-link-overrides/route.ts, components/AppleLinkOverridesCard.tsx, app/dashboard/page.tsx</files>
  <action>
1. app/api/apple-link-overrides/route.ts: add `export async function DELETE(request: Request)`. Use the same auth gate (401, then 403). Read id from `new URL(request.url).searchParams.get("id")`; it must be a positive integer, else 400. Load the override, 404 if missing. In one db.transaction: remove that override row by id. Then select the current Apple tracks of that session (tracks join session_tracks join sessions, where sessions.sessionNumber = override.sessionNumber and tracks.youtubeUrl is null and tracks.appleId = override.appleId), keep those whose overrideKeyPart(title)/overrideKeyPart(artistName) equal the override's titleKey/artistKey, and set appleId and isrc to null on them. Leave releaseYear and artist_tags alone; the next import recomputes both. Only a track still carrying the override's own appleId is cleared, so a catalog-sourced ID is never wiped. Log `[apple-link-override] removed S<n> "<title>" - <artist> (<appleId>), cleared <k> track(s)` and return { ok: true, clearedTracks: k }. The route still exports only POST and DELETE.

2. app/dashboard/page.tsx: inside the existing isAdmin branch (do not query for members), add three reads.
   - missingLinks: trackId, sessionNumber, position, title, artistName from tracks inner join session_tracks inner join sessions, where tracks.appleId IS NULL AND tracks.youtubeUrl IS NULL (isNull from drizzle-orm), ordered by sessionNumber, then position.
   - overrideRows: all appleLinkOverrides ordered by sessionNumber, then title.
   - Only when overrideRows is non-empty: appleTracks (sessionNumber, title, artistName, appleId for tracks with youtubeUrl IS NULL), then statuses = classifyOverrides(overrideRows, appleTracks).
   Map the overrides to props { id, sessionNumber, title, artistName, appleId, url: appleSongUrl(appleId), status }. Pass plain serialisable props only: no Date objects, and no sourceUrl. Render a new `<section>` after the ImportTriggerCard section, preceded by a Separator like the other sections, holding `<AppleLinkOverridesCard missing={...} overrides={...} />`. Render it only when either list is non-empty.

3. components/AppleLinkOverridesCard.tsx (new, "use client"): use the shadcn Card, CardHeader, CardTitle, CardDescription and CardContent already in components/ui/card.tsx, plus Button and Badge. Title "Missing Apple Music links". Description: "Tracks the import could not link. Paste the song's Apple Music link from the UK store (Share > Copy Link), an album link with ?i=, or a numeric song ID."
   - One row per missing track: `S<sessionNumber> · <title> — <artistName>`, a text input (type "text", inputMode "url", placeholder "https://music.apple.com/gb/album/…?i=…", aria-label `Apple Music link for <title>`, classes copied from the SessionDateTable date input), and a Save button. Save is disabled while that row is saving or its input is blank, and Enter in the input also saves. Save POSTs JSON { trackId, url } to /api/apple-link-overrides. On 401/403 use the same toasts as AttributionErrorCard. On any other non-ok, toast.error(body.error ?? "Could not save the link — try again."). On success, toast.success(`Linked "<title>" to <matched.title> — <matched.artistName>`), plus toast.warning(warning) when warning is present, then useRouter().refresh() from next/navigation so the row moves to the overrides list.
   - When overrides is non-empty, a second block headed "Manual links". Each row shows `S<sessionNumber> · <title> — <artistName>`, an anchor to the server-built url (target "_blank", rel "noopener noreferrer", underline), a Badge for the status (applied -> "Linked", superseded -> "Catalogue link now used", not-applied -> "Not applied — re-run import", no-matching-track -> "No matching track in archive"), and a Remove button. Remove sends DELETE `/api/apple-link-overrides?id=<id>`, uses the same error toasts, then toast.success("Link removed") and router.refresh().
   - Render every string as JSX text, never as raw HTML. The only hrefs are the server-built numeric-ID gb URLs. Follow the Tailwind conventions of the neighbouring cards (text-sm, text-muted-foreground, space-y-*). No new shadcn components or packages.
  </action>
  <verify>
    <automated>npm run typecheck && npx biome check db lib app components && test "$(grep -c '^export async function DELETE' app/api/apple-link-overrides/route.ts)" -eq 1 && test -z "$(grep '^export' app/api/apple-link-overrides/route.ts | grep -vE 'async function (POST|DELETE)')" && test "$(grep -vE '^\s*(//|\*)' app/dashboard/page.tsx | grep -c 'AppleLinkOverridesCard')" -ge 2 && test "$(grep -c 'noopener noreferrer' components/AppleLinkOverridesCard.tsx)" -ge 1 && code=$(curl -s -o /dev/null -w '%{http_code}' -m 60 -X DELETE 'http://127.0.0.1:3000/api/apple-link-overrides?id=1' || true) && { [ "$code" = 401 ] || { [ "$code" = 000 ] && echo "WARN: dev server not reachable, live 401 check skipped"; }; }</automated>
    Baselines: DELETE export [HEAD=absent EXPECT==1]; route exports other than POST/DELETE [HEAD=absent EXPECT==0]; AppleLinkOverridesCard in dashboard (import + JSX) [HEAD=0 EXPECT>=2]; rel noopener in card [HEAD=absent EXPECT>=1]; live unauthenticated DELETE [HEAD=absent EXPECT==401].
  </verify>
  <done>
    Typecheck and biome are clean. An admin on /dashboard sees the 6 missing tracks with a link input each. Saving a valid link moves the track into "Manual links" with status Linked. Remove puts it back in the missing list.
  </done>
</task>

<task type="auto" tdd="true">
  <name>Task 3: Overrides survive re-import, and saved links feed Apple genre tags</name>
  <files>lib/artist-tags.ts, lib/artist-tags.test.ts, app/api/apple-link-overrides/route.ts, app/api/import/route.ts</files>
  <behavior>
    - insertAppleTagsIfMissing on the temp DB seeded as in the existing test (A/B lastfm rows, C apple "Reggae"), with rows built by buildAppleTagRows([{ artistName: "C", genreNames: ["Dub"] }, { artistName: "D", genreNames: ["Dance", "Electronic", "Music"] }]): C keeps exactly its single "Reggae" apple row, D gains apple rows Dance rank 1 and Electronic rank 2, every lastfm row is unchanged, and the call resolves to 2 (rows inserted)
    - insertAppleTagsIfMissing with [] resolves to 0 and changes nothing
  </behavior>
  <action>
Extend lib/artist-tags.test.ts with the behavior cases first (RED), then implement. Keep every existing assertion passing.

1. lib/artist-tags.ts: add `export async function insertAppleTagsIfMissing(db: TagsDb, rows: readonly AppleTagRow[]): Promise<number>`. Group rows by artistName. For each artist, count existing apple-source rows (source = "apple" and artist_name = artist). Insert that artist's rows only when the count is 0. Return the number of rows inserted. It never deletes anything. JSDoc: this is the single-track path used when a manual Apple link is saved, because the full-import writer replaces all apple rows and cannot take a partial set (quick 261207-lcc).

2. app/api/apple-link-overrides/route.ts (POST): inside the existing save transaction, after the tracks update, call `insertAppleTagsIfMissing(tx, buildAppleTagRows([{ artistName: track.artistName, genreNames: metadata.genreNames }]))`. Do not call the full-import writer from this route (see context).

3. app/api/import/route.ts:
   - Import appleLinkOverrides via the existing `schema` namespace, and indexOverrides, splitMissingByOverride, overrideTrackFields plus the OverrideLike type from @/lib/apple-link-overrides. Import appleSongUrl from @/lib/apple-catalog-match.
   - After `plan` is initialised and before the playlist loop, read all override rows with `db.select().from(schema.appleLinkOverrides)` (a read before the transaction; no network), build `overrideIndex = indexOverrides(rows)`, and keep `usedOverrideIds = new Set<number>()`.
   - In the per-playlist loop, after the existing `missing` list is built (items with no catalog-relationship ID, unchanged), call `splitMissingByOverride(parsed.sessionNumber, missing, overrideIndex)`. Build `overriddenByKey` as a Map from key to override. For each overridden item: add the override id to usedOverrideIds, console.log `[import] applied Apple link override: S<n> "<title>" - <artist> -> <appleSongUrl(appleId)>`, and send a progress event (stage "tracks", same current/total) with the message `Applied manual Apple Music link: <title> - <artist>`. Then run the existing recovery block over `remaining` instead of `missing`, including its length guard and its progress message count. Overridden items never reach recoverCatalogIds, so they are never searched and never reported as unrecovered.
   - In the rawAppleTracks map, add `const override = overriddenByKey.get(idx)` and `const overrideFields = override ? overrideTrackFields(override) : null`. Change the merges so the precedence is catalog relationship, then override, then recovery. Write the appleId line exactly as `appleId: catalogItem?.id ?? overrideFields?.appleId ?? recovered?.appleId ?? null` (a verify gate greps for it). isrc becomes `catalogItem?.attributes?.isrc ?? overrideFields?.isrc ?? recovered?.isrc ?? null`, genreNames `catalogItem?.attributes?.genreNames ?? overrideFields?.genreNames ?? recovered?.genreNames ?? []`, and releaseYear falls back to `overrideFields?.releaseYear ?? recovered?.releaseYear ?? null` when there is no catalog releaseDate. Override genres then reach the existing buildAppleTagRows call unchanged.
   - After the playlist loop, next to the existing recovery summary log, log `[import] Apple link overrides: <applied> applied, <unused> unused`. For each override row whose id is not in usedOverrideIds, log `[import] unused Apple link override: S<n> "<title>" - <artist> (<appleId>): no matching Apple track without a catalog link`.
   - The DB write transaction is unchanged. It deletes only session_tracks, tracks and sessions and must not remove rows from the overrides table. Add no top-level export to route.ts.

4. Final sweep: run every lib/*.test.ts, typecheck and biome. In the SUMMARY, include the user verification steps from the plan's verification section.
  </action>
  <verify>
    <automated>for f in lib/*.test.ts; do npx tsx "$f" || exit 1; done; npm run typecheck && npx biome check db lib app components && test "$(grep -cF 'catalogItem?.id ?? overrideFields?.appleId ?? recovered?.appleId ?? null' app/api/import/route.ts)" -ge 1 && test "$(grep -vE '^\s*(//|\*)' app/api/import/route.ts | grep -cF 'splitMissingByOverride(')" -ge 1 && test "$(grep -vE '^\s*(//|\*)' app/api/apple-link-overrides/route.ts | grep -cF 'insertAppleTagsIfMissing(')" -ge 1 && test "$(grep -vE '^\s*(//|\*)' app/api/apple-link-overrides/route.ts | grep -cF 'writeArtistTags')" -eq 0 && test "$(grep -vE '^\s*(//|\*)' app/api/import/route.ts | grep -cF 'delete(schema.appleLinkOverrides')" -eq 0 && test -z "$(grep '^export' app/api/import/route.ts | grep -vE 'const maxDuration|function buildSessionTrackPositions|function POST')" && test "$(grep -cF '.dump sessions tracks session_tracks contributors artist_tags' package.json)" -eq 1 && git diff --quiet -- data/archive.db</automated>
    Baselines: appleId precedence line [HEAD=0 EXPECT>=1]; splitMissingByOverride( in import route [HEAD=0 EXPECT>=1]; insertAppleTagsIfMissing( in overrides route [HEAD=absent EXPECT>=1]; full-import tag writer in overrides route [HEAD=absent EXPECT==0 GUARD MUTATION: calling it would wipe every other artist's apple tags]; override-table delete in import route [HEAD=0 EXPECT==0 @ece76bd GUARD MUTATION: replace-all transaction gains a delete of the overrides table]; unexpected import-route exports [HEAD=0 EXPECT==0 @ece76bd GUARD MUTATION: any new top-level export added to app/api/import/route.ts]; snapshot dump list in package.json [HEAD=1 EXPECT==1 @ece76bd GUARD MUTATION: db:snapshot script edited to dump the overrides table]; data/archive.db git-diff exit status [HEAD=0 EXPECT==0 @ece76bd GUARD MUTATION: executor modifies data/archive.db].
  </verify>
  <done>
    All lib test files pass (10 including the new one), and typecheck and biome are clean. A re-import reapplies every stored override to its track, logs applied and unused overrides, never searches overridden tracks, and leaves catalog-linked tracks and the overrides table intact. Saving a link gives a previously untagged artist Apple genre tags.
  </done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| admin browser -> /api/apple-link-overrides | Pasted URL text and track/override IDs cross into a DB-writing route |
| server -> Apple Music API | Server-built catalog request using the developer token; the response metadata is written to the DB |
| DB -> dashboard / session page | Stored titles, artists and IDs are rendered in the browser |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-261207-lcc-01 | Elevation of privilege | POST/DELETE /api/apple-link-overrides | high | mitigate | Same gate as /api/import: getSession -> 401, role !== "admin" -> 403, before the body is read. Live 401 curl gates in Tasks 1 and 2 |
| T-261207-lcc-02 | Tampering / injection | parseAppleMusicSongInput | medium | mitigate | Requires https, exact hostname music.apple.com, no port and no credentials, a 2-letter storefront and a 1-15 digit numeric ID; length capped at 500. Only the extracted numeric ID is used afterwards. Negative test cases cover look-alike hosts, http, javascript:, library IDs, playlists and artists |
| T-261207-lcc-03 | SSRF | fetchCatalogSong | medium | mitigate | The server never fetches the pasted URL. It requests only the fixed AM_BASE host with a path built from an ID re-checked against /^\d+$/ inside fetchCatalogSong |
| T-261207-lcc-04 | Tampering (data integrity) | catalog-linked tracks | medium | mitigate | The save route returns 409 when the track has a non-override apple_id. The import precedence line puts catalog before override (grep gate). DELETE clears only tracks still carrying the override's own appleId |
| T-261207-lcc-05 | Tampering / loss | apple_link_overrides vs replace-all import | medium | mitigate | No foreign keys to sessions/tracks, so no cascade. The import transaction deletes only its three tables (GUARD grep gate). Unused overrides are logged and shown as "No matching track in archive" |
| T-261207-lcc-06 | Tampering / loss | artist_tags on save | medium | mitigate | The save route uses insertAppleTagsIfMissing (insert-only, per artist with no apple rows). The all-rows writer is banned from the route (GUARD grep gate). The helper is tested against a temp DB |
| T-261207-lcc-07 | Spoofing / XSS | AppleLinkOverridesCard | low | mitigate | All strings render as React text. The hrefs are appleSongUrl(numeric ID) with a fixed gb prefix and rel="noopener noreferrer". sourceUrl is never sent to the client |
| T-261207-lcc-08 | Information disclosure | route errors and logs | low | mitigate | The developer token never appears in responses or logs. Thrown Apple errors carry only the status and path. Error detail stays in server logs. .env.local is never read |
| T-261207-lcc-09 | Spoofing (CSRF) | cookie-authenticated POST/DELETE | low | accept | Admin and import run only locally (docs/DEPLOY.md). Better Auth session cookies are SameSite=Lax, and POST uses a JSON body. Same posture as the existing PATCH/POST admin routes |
| T-261207-lcc-SC | Tampering | npm/pip/cargo installs | high | accept | No package installs. drizzle-orm, drizzle-kit, jose, sonner and the shadcn components are already present, so the legitimacy gate does not apply |
</threat_model>

<verification>
- All lib/*.test.ts pass (including the new lib/apple-link-overrides.test.ts and the extended lib/artist-tags.test.ts). `npm run typecheck` and `npx biome check db lib app components` are clean.
- local.db has apple_link_overrides plus apple_link_overrides_key_idx and still has 501 tracks. data/archive.db and the db:snapshot script are unchanged.
- Unauthenticated POST and DELETE on /api/apple-link-overrides return 401 from the running dev server.
- app/api/import/route.ts still has exactly 3 top-level exports, puts catalog before override before recovery, and never deletes override rows.
- User verification (the executor cannot do this; it needs the user's sign-in and Apple developer token):
  1. On /dashboard, paste a UK Apple Music link for each of the 6 tracks and press Save. Each one moves to "Manual links" with status Linked, and the matched title/artist toast confirms the right song. Under the Boardwalk may be refused as not in the UK catalogue; that refusal is correct, because a gb link would be dead.
  2. `sqlite3 local.db "select count(*) from tracks where apple_id is null and youtube_url is null"` prints 0 (or 1 if Under the Boardwalk was refused). Open each session page (S6, S9, S11, S15, S20, S29) and confirm the Apple Music link opens the right song.
  3. Optional survival check: re-import from /dashboard. The server log shows `[import] Apple link overrides: 6 applied, 0 unused` (or 5), the "still missing" list no longer names them, the count from step 2 is unchanged, and every override still shows Linked.
  4. Publishing stays the user's call: `npm run db:snapshot`, then commit data/archive.db. The snapshot carries the links through tracks.apple_id.
</verification>

<success_criteria>
- The admin can link each of the 6 tracks from /dashboard with a pasted URL, and the link shows on the session page with no re-import.
- Bad URLs, non-gb IDs, YouTube-only tracks and catalog-linked tracks are refused with clear messages, and nothing is written for them.
- Overrides persist in apple_link_overrides, are reapplied by every import ahead of automatic recovery, never override catalog IDs, and every applied/unused override is logged.
- Remove undoes an override cleanly. Genre tags are added without disturbing other artists.
- Three feat commits on local branch gsd/quick-261207-lcc (test RED commits allowed), each ending with the Co-Authored-By line. Nothing pushed. data/archive.db untouched.
</success_criteria>

<output>
Create `.planning/quick/261207-lcc-manual-apple-music-link-overrides-for-tr/261207-lcc-SUMMARY.md` when done. Include the DDL applied to local.db, any WARN from the live 401 checks, and the user verification steps above.
</output>
