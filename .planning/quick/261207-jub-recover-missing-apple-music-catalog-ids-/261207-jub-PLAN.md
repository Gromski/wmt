---
phase: quick-261207-jub
plan: 01
type: execute
quick_id: 261207-jub
description: "Recover missing Apple Music catalog IDs on import (playParams.catalogId + catalog search fallback)"
created: 2026-12-07
mode: quick
wave: 1
depends_on: []
files_modified:
  - lib/apple-music-client.ts
  - lib/apple-catalog-match.ts
  - lib/apple-catalog-match.test.ts
  - app/api/import/route.ts
  - components/ImportTriggerCard.tsx
  - .planning/quick/261207-jub-recover-missing-apple-music-catalog-ids-/apple-id-baseline.tsv
autonomous: true
requirements: [QUICK-261207-jub]

estimate:
  tokens: 70000
  raw_tokens: 70000
  tasks: 3
  confidence: low

must_haves:
  truths:
    - "On re-import, an Apple playlist track with no catalog relationship gets its apple_id from attributes.playParams.catalogId when the gb catalog lookup returns that song, so its session page shows an Apple Music link"
    - "When there is no confirmed playParams ID, the import searches the gb catalog and stores an ID only for a confident match: same title (mix/remix names must be present on both sides), same artist, and duration within 5 seconds when both durations are known. With no confident match apple_id stays null"
    - "Tracks already linked through the catalog relationship keep exactly the same apple_id, isrc and genreNames; session dates and track positions are unchanged"
    - "Catalog genreNames of recovered tracks flow into buildAppleTagRows, so their artists gain apple-source genre tags"
    - "Every recovered track is logged with its method (playParams or search), and the dashboard import result lists every search-matched track (original title/artist -> matched title/artist/album with a link) plus the tracks still missing, for the user to review"
    - "A failed catalog lookup or search for one track never aborts the import"
  artifacts:
    - path: lib/apple-catalog-match.ts
      provides: "pure title/artist normalisation, pickCatalogMatch, buildSearchTerm, and recoverCatalogIds (network only through injected deps)"
    - path: lib/apple-catalog-match.test.ts
      provides: "assert-based harness run with npx tsx, covering matching rules and both recovery paths with fake deps"
    - path: lib/apple-music-client.ts
      provides: "APPLE_STOREFRONT, AppleCatalogSong, fetchCatalogSongs (batched ids lookup), searchCatalogSongs"
    - path: app/api/import/route.ts
      provides: "per-playlist recovery for tracks lacking a catalog relationship, logging, and appleIdRecovery on the complete event"
    - path: components/ImportTriggerCard.tsx
      provides: "recovery summary plus review lists of search matches and still-missing tracks"
  key_links:
    - from: app/api/import/route.ts
      to: lib/apple-catalog-match.ts
      via: "recoverCatalogIds(missing, deps) called per playlist only for items whose relationships.catalog.data[0].id is absent"
    - from: app/api/import/route.ts
      to: lib/apple-music-client.ts
      via: "fetchCatalogSongs and searchCatalogSongs injected as recoverCatalogIds deps with devToken + musicUserToken"
    - from: app/api/import/route.ts
      to: lib/artist-tags.ts
      via: "recovered genreNames carried on plan tracks into the existing buildAppleTagRows call"
    - from: components/ImportTriggerCard.tsx
      to: app/api/import/route.ts
      via: "appleIdRecovery field on the SSE complete event, typed by AppleIdRecoveryReport from lib/apple-catalog-match.ts"
---

<objective>
Recover the Apple Music catalog IDs that the import currently drops, so the session pages show Apple Music links for those tracks.

Purpose: 35 of 501 tracks in local.db have a null apple_id. 26 of them are Apple playlist tracks for which `/me/library/playlists/{id}/tracks?include=catalog` returns no catalog relationship (for example "Hurt You So (S&M Mix)" by Jonny L in session 33, "Billie Jean" by Michael Jackson, "I Wanna Be Adored" by The Stone Roses). The route maps `appleId` from that relationship alone, and `appleLink()` in app/sessions/[sessionNumber]/page.tsx renders a link only when appleId is set. Two fallbacks fix this during import: first the library item's `attributes.playParams.catalogId` (already typed in lib/apple-music-client.ts, never read), then a strict gb catalog search.

Scope note (planner discretion): the other 9 null-apple_id tracks are YouTube fallback picks parsed from playlist descriptions. They have no library item, no playParams and no duration, and they are YouTube-only by design, so recovery applies only to Apple playlist items. The playParams ID is used once the gb catalog lookup returns that song. If the lookup omits it (not in the gb storefront, so the link would 404) or fails, the track goes on to the search step.

Output: a new pure matching/recovery module with tests, two catalog API helpers, route wiring with logging and a recovery report on the complete event, a dashboard review list, and a baseline snapshot of current apple_ids that the user can diff against after re-importing.
</objective>

<execution_context>
@~/.claude/gsd-core/workflows/execute-plan.md
@~/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@.planning/STATE.md
@CLAUDE.md
@.planning/quick/261206-vex-hybrid-genre-sourcing-preserve-last-fm-t/261206-vex-SUMMARY.md
@app/api/import/route.ts
@lib/apple-music-client.ts
@lib/artist-tags.ts
@lib/duration.test.ts
@components/ImportTriggerCard.tsx

Facts the executor needs (verified at planning time):
- No test runner. Tests are `lib/*.test.ts` files using `node:assert/strict`, run directly with `npx tsx lib/<name>.test.ts` (tsx resolves the `@/` tsconfig alias). See lib/duration.test.ts for the header and style, and lib/artist-tags.test.ts for the async `run()` pattern.
- tracks.apple_id has no unique constraint, and four apple_ids already appear on more than one track, so a recovered ID that duplicates another track's is legal.
- Only app/sessions/[sessionNumber]/page.tsx reads appleId (link `https://music.apple.com/gb/song/{id}`). Nothing reads isrc outside the import.
- app/api/import/route.ts currently has exactly 3 top-level `export` lines (maxDuration, buildSessionTrackPositions, POST). Next.js route modules restrict value exports, so all new code goes in lib/ and the route gains no exports.
- Apple catalog endpoints ([ASSUMED], same as the existing client comments): `GET /v1/catalog/{storefront}/songs?ids=a,b,c` returns `{ data: [...] }`; `GET /v1/catalog/{storefront}/search?types=songs&limit=N&term=...` returns `{ results: { songs?: { data: [...] } } }`, with `results` empty when nothing matches; the term's words are joined with `+`. The existing `appleGet` sends both the developer token and the Music-User-Token. Its error message contains only status and path, never a token.
- The executor cannot run a real import, because it needs the user's MusicKit token in the browser. Verification is tests, typecheck and biome; the user re-imports from /dashboard. Do not read .env.local. Do not push.
- Lint gate: `npx biome check lib app components`. It is clean at HEAD; repo-wide `biome check .` can trip on untracked planning JSON. Do not run `next build` in place while a dev server may be using `.next`.
</context>

<tasks>

<task type="tracer" tdd="true">
  <name>Task 1: End-to-end playParams recovery: catalog lookup -> recovery module -> plan track -> stored apple_id</name>
  <files>lib/apple-music-client.ts, lib/apple-catalog-match.ts, lib/apple-catalog-match.test.ts, app/api/import/route.ts</files>
  <behavior>
    - recoverCatalogIds with one track whose playParamsCatalogId is "111" and a fake fetchSongs that returns song 111 (isrc "USSM19902990", releaseDate "1982-11-30", genreNames ["Pop","Music"], name "Billie Jean", artistName "Michael Jackson", albumName "Thriller") returns one recovery: method "playParams", appleId "111", isrc "USSM19902990", releaseYear 1982, genreNames ["Pop","Music"], matchedTitle "Billie Jean", url "https://music.apple.com/gb/song/111", and an empty unrecovered list
    - Three tracks, two of them sharing playParams ID "111" and one with "222": fetchSongs is called exactly once, with the deduplicated ids ["111","222"]
    - No track has a playParams ID: fetchSongs is never called and every track comes back in unrecovered
    - fetchSongs returns [] for an ID (not in the gb catalog): that track comes back in unrecovered and log receives a line naming the ID
    - fetchSongs throws: recoverCatalogIds resolves (does not reject), the affected tracks come back in unrecovered, and log receives the error message
    - A non-numeric playParams ID (for example "i.AbC123") is never sent to fetchSongs and is never returned as an appleId
    - Every input key appears exactly once across recovered and unrecovered; no key appears that was not in the input
    - buildAppleTagRows fed { artistName, genreNames } from a playParams recovery yields an apple row tagged "Pop" ("Music" dropped), which proves the genre path
  </behavior>
  <action>
Write lib/apple-catalog-match.test.ts first, covering the behavior list (RED: the module does not exist yet), then implement.

1. lib/apple-music-client.ts. Add `export const APPLE_STOREFRONT = "gb"`; it must match the gb links that appleLink() renders. Add `export interface AppleCatalogSong` with `id: string` and optional `attributes` { name, artistName, albumName, durationInMillis, isrc, releaseDate, genreNames: string[] }, marked [ASSUMED] like the existing interfaces. Add `export async function fetchCatalogSongs(ids: string[], devToken: string, userToken: string): Promise<AppleCatalogSong[]>`. It dedupes and drops empty ids, returns [] without a request when nothing is left, and otherwise requests chunks of at most 100 ids sequentially through `appleGet` at `/catalog/${APPLE_STOREFRONT}/songs?ids=<comma-joined>`, concatenating each page's `data ?? []`. Leave existing functions unchanged.

2. lib/apple-catalog-match.ts (new). Header comment in the style of lib/artist-tags.ts: pure helper, no import of @/lib/db or @/lib/auth, network only through injected deps. It imports `APPLE_STOREFRONT` and the `AppleCatalogSong` type from @/lib/apple-music-client. Exports:
   - `type MissingCatalogTrack = { key: number; title: string; artistName: string; albumName: string | null; durationMs: number | null; playParamsCatalogId: string | null }`
   - `type CatalogRecovery = { key: number; method: "playParams" | "search"; appleId: string; isrc: string | null; releaseYear: number | null; genreNames: string[]; matchedTitle: string; matchedArtist: string; matchedAlbum: string | null; url: string }`
   - `type AppleIdRecoveryReport = { playParams: number; search: number; searchMatches: Array<{ sessionNumber: number; title: string; artistName: string; matchedTitle: string; matchedArtist: string; matchedAlbum: string | null; appleId: string; url: string }>; unrecovered: Array<{ sessionNumber: number; title: string; artistName: string }> }`. This is the wire shape of the complete event, shared by the route and the dashboard.
   - `isCatalogSongId(id)`, true only for a string matching /^\d+$/. Apple catalog song IDs are numeric; library IDs look like "i.xxx". This also keeps URLs built from IDs safe.
   - `appleSongUrl(id)`, returning `https://music.apple.com/${APPLE_STOREFRONT}/song/${id}`.
   - `recoverCatalogIds(tracks: MissingCatalogTrack[], deps: { fetchSongs: (ids: string[]) => Promise<AppleCatalogSong[]>; searchSongs?: (term: string) => Promise<AppleCatalogSong[]>; log?: (line: string) => void }): Promise<{ recovered: CatalogRecovery[]; unrecovered: MissingCatalogTrack[] }>`. Step A (playParams): collect the deduplicated playParams IDs that pass isCatalogSongId and call fetchSongs once inside try/catch; on throw, log `playParams catalog lookup failed: <message>` and confirm nothing. Index the returned songs by id. A track whose playParams ID is among them becomes a recovery with method "playParams". Its metadata comes from that song: isrc, releaseYear = Number(releaseDate.slice(0,4)) or null (same rule as the route), genreNames or [], and matchedTitle/matchedArtist/matchedAlbum from the song attributes, falling back to the library values. url is appleSongUrl(id). A valid playParams ID the catalog did not return gets the log line `playParams catalogId <id> not in <storefront> catalog`, and the track continues. Tracks not recovered in step A are returned in `unrecovered`, in input order. Task 2 implements the search step (the optional `searchSongs` dep) between step A and that return. The function never throws.

3. app/api/import/route.ts. Import recoverCatalogIds, the CatalogRecovery and AppleIdRecoveryReport types, and fetchCatalogSongs. Add `appleIdRecovery: { recovered: Array<CatalogRecovery & { sessionNumber: number; title: string; artistName: string }>; unrecovered: AppleIdRecoveryReport["unrecovered"] }` to ImportPlan, initialised empty. In the per-playlist loop, after `parsed` is computed and before rawAppleTracks:
   - take `items.slice(0, 16)` as the Apple items;
   - build the missing list from items whose `relationships?.catalog?.data?.[0]?.id` is falsy (key = index in the slice; library title, artistName, albumName ?? null, durationInMillis ?? null; playParamsCatalogId = `item.attributes.playParams?.catalogId ?? null`);
   - only when the list is non-empty, send a progress event (stage "tracks", same current/total, message `Recovering N missing Apple Music link(s) for <name>...`) and await recoverCatalogIds with fetchSongs bound to `fetchCatalogSongs(ids, devToken, musicUserToken)` and log bound to console.log with the `[import] ` prefix;
   - key the recoveries in a Map by index.
   In the rawAppleTracks map, read `const recovered = recoveredByKey.get(idx)` and set `appleId: catalogItem?.id ?? recovered?.appleId ?? null`. Write that line exactly as shown: the verify gate greps for it. Set isrc to `catalogItem?.attributes?.isrc ?? recovered?.isrc ?? null` and genreNames to `catalogItem?.attributes?.genreNames ?? recovered?.genreNames ?? []`. releaseYear comes from the catalog releaseDate as now, else `recovered?.releaseYear ?? null`. Title, artistName, albumName and durationMs always stay the library values. Positions and fallback handling are unchanged. Catalog-relationship values always win, so already-linked tracks cannot change.
   For each recovery, push it onto plan.appleIdRecovery.recovered with sessionNumber (parsed.sessionNumber) and the library title/artistName. Log `[import] recovered Apple ID via <method>: S<n> "<title>" - <artist> -> "<matchedTitle>" - <matchedArtist> [<matchedAlbum>] <url>` and send a progress message `Recovered Apple Music link via <method>: <title> - <artist>`. For each unrecovered track, push { sessionNumber, title, artistName } and log `[import] no Apple catalog match: S<n> "<title>" - <artist>`.
   After the playlist loop, before the ready-to-write event, log `[import] Apple ID recovery: X via playParams, Y via search, Z still missing`. When any search recoveries exist, log a block headed `[import] Review these search-matched tracks:` with one line per match.
   On the complete event, add `appleIdRecovery` of type AppleIdRecoveryReport (the playParams and search counts, searchMatches built from the method "search" recoveries, unrecovered). Recovered genreNames reach the existing `buildAppleTagRows(plan.sessionPlans.flatMap(...))` call unchanged; do not add a second tag path. Do not add any top-level export to route.ts.
  </action>
  <verify>
    <automated>npx tsx lib/apple-catalog-match.test.ts && npm run typecheck && test "$(grep -cF 'appleId: catalogItem?.id ?? recovered?.appleId ?? null' app/api/import/route.ts)" -ge 1 && test "$(grep -v '^\s*//' app/api/import/route.ts | grep -cF 'fetchCatalogSongs')" -ge 1 && test -z "$(grep '^export' app/api/import/route.ts | grep -vE 'const maxDuration|function buildSessionTrackPositions|function POST')"</automated>
    Baselines: test file [HEAD=absent EXPECT==present]; appleId merge expression [HEAD=0 EXPECT>=1]; fetchCatalogSongs in route [HEAD=0 EXPECT>=1]; unexpected route exports [HEAD=0 EXPECT==0 @c1088d4 GUARD MUTATION: any new top-level export added to app/api/import/route.ts].
  </verify>
  <done>
    The test harness passes and typecheck is clean. A re-import now stores catalog-confirmed playParams IDs, and already-linked tracks keep their catalog-relationship values.
  </done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: Strict gb catalog search fallback for tracks still missing an ID</name>
  <files>lib/apple-catalog-match.ts, lib/apple-catalog-match.test.ts, lib/apple-music-client.ts, app/api/import/route.ts</files>
  <behavior>
    - normalizeForMatch("Björk") === "bjork"; normalizeForMatch("Mory Kanté") === "mory kante"; normalizeForMatch("Весна") === "весна" (Cyrillic kept, never transliterated); normalizeForMatch("S&M") === "s and m"; normalizeForMatch("Don’t Stop!") === "dont stop"
    - titleKeys("Absolute Beginners (Single Version) [2002 Remaster]").core === "absolute beginners"; titleKeys("Walls of Jerusalem (Remastered)").core === "walls of jerusalem"; titleKeys("Tweeter and the Monkey Man (Remastered 2016)").core === "tweeter and the monkey man"; titleKeys("Tribal Base (feat. Barrington Levy & Tenor Fly)").core === "tribal base"; titleKeys("Billie Jean - 2008 Remaster").core === "billie jean"
    - Mix and other distinguishing brackets survive core: titleKeys("Hurt You So (S&M Mix)").core === "hurt you so s and m mix"; titleKeys("Yeke Yeke (Hardfloor Mix)").core === "yeke yeke hardfloor mix"; titleKeys("I Ran (So Far Away)").core === "i ran so far away"; a "(Live)" or "(Radio Edit)" segment is kept even alongside "Remastered"
    - artistsMatch: "The Stone Roses" ~ "Stone Roses" true; "Björk" ~ "Bjork" true; "Black Thought & Danger Mouse" ~ "Black Thought, Danger Mouse" true (primary artist); "Jonny L" ~ "Jonny Lang" false; "DakhaBrakha" ~ "ДахаБраха" false
    - pickCatalogMatch for "Hurt You So (S&M Mix)" / "Jonny L" / 347813ms: candidates ["Hurt You So" 347000ms, "Hurt You So (S&M Mix)" 348500ms] picks the S&M Mix; with only the plain "Hurt You So" candidate it returns null
    - Same title and artist but a duration 6000ms away returns null; 4000ms away returns a match
    - Exact beats core: library "Walls of Jerusalem (Remastered)" with candidates [core-only "Walls of Jerusalem" delta 0 listed first, exact "Walls of Jerusalem (Remastered)" delta 3000] picks the exact one (tier "exact")
    - Core tier: library "Absolute Beginners (Single Version) [2002 Remaster]" / David Bowie / 337667ms with the single candidate "Absolute Beginners (Single Version)" at 337000ms returns that candidate (tier "core")
    - Album tie-break: two exact "Billie Jean" / Michael Jackson candidates within tolerance, the first on a compilation with delta 0 and the second on "Thriller" with delta 2000; library album "Thriller" picks the Thriller one
    - A cover by a different artist ("Billie Jean" by "The Bates") is rejected
    - Library durationMs null: a core-only candidate is rejected and an exact-title candidate is accepted
    - Candidates with a non-numeric id, a missing name or a missing artistName are skipped
    - buildSearchTerm("Hurt You So (S&M Mix)", "Jonny L") === "Hurt You So S&M Mix Jonny L"; buildSearchTerm("Absolute Beginners (Single Version) [2002 Remaster]", "David Bowie") === "Absolute Beginners David Bowie"; buildSearchTerm("Strangers (feat. A$AP Rocky and Run the Jewels)", "Black Thought & Danger Mouse") === "Strangers Black Thought"; buildSearchTerm("Весна", "DakhaBrakha") === "Весна DakhaBrakha"
    - recoverCatalogIds with a searchSongs fake: a track without a playParams ID triggers exactly one searchSongs call with buildSearchTerm(title, artist) and, on a confident match, a recovery with method "search"; a playParams-confirmed track never triggers searchSongs; a playParams ID absent from the catalog falls through to search; searchSongs throwing leaves that track unrecovered and the call still resolves; searchSongs returning no confident match leaves it unrecovered
  </behavior>
  <action>
Extend lib/apple-catalog-match.test.ts with the behavior cases first (RED), then implement. Keep all the Task 1 assertions passing.

1. lib/apple-catalog-match.ts: add these pure exports.
   - `DURATION_TOLERANCE_MS = 5000`.
   - `normalizeForMatch(s)`: NFKD, then strip `\p{M}` combining marks with the `u` flag. That turns diacritics into base letters; Cyrillic stays Cyrillic. Then lowercase, delete straight and curly apostrophes without inserting a space, replace "&" with " and ", collapse every run of characters that are not `\p{L}` or `\p{N}` to one space, and trim.
   - Qualifier segments are the parenthesised `( … )` and bracketed `[ … ]` parts of a title, plus a trailing ` - …` suffix. A segment is REMOVABLE when its lowercased text either
     - starts with feat, feat., ft, ft., featuring or with, followed by a space,
     - contains "remaster", or
     - is exactly single version, album version, lp version, original version, mono, stereo, mono version or stereo version,
     AND it contains none of the whole words mix, remix, dub, edit, live, acoustic, demo, instrumental or extended. Every other segment is kept. Mix names therefore stay distinguishing on both sides, per the user's rule.
   - `titleKeys(title)` returns `{ exact, core }`: exact = normalizeForMatch(title); core = normalizeForMatch of the title with its removable segments removed, falling back to exact if that comes out empty.
   - `artistKeys(artist)` returns `{ full, primary }`: full = normalizeForMatch(artist) with a leading "the " dropped. primary = the first non-empty credited name after splitting the raw string case-insensitively on ",", "&", and the whole words x, vs, vs., feat, feat., ft, ft., featuring and with, normalised the same way (leading "the " dropped). Do not split on "and", because band names contain it.
   - `artistsMatch(a, b)`: true when both are non-empty and either full or primary are equal.
   - `pickCatalogMatch(track: { title; artistName; albumName: string | null; durationMs: number | null }, candidates: AppleCatalogSong[]): { song: AppleCatalogSong; tier: "exact" | "core" } | null`. Skip candidates without a numeric id (isCatalogSongId), a name or an artistName. Require artistsMatch. When both durations are known, require |delta| <= DURATION_TOLERANCE_MS. When either is unknown, only the exact tier is eligible. The exact tier means titleKeys exact values are equal; the core tier means core values are equal. Use the exact tier when it has any candidate, even if a core candidate has a closer duration. Within a tier, rank by album match first (normalised albumName equal and non-empty), then smallest duration delta (unknown counts as Infinity), then API order. Return null when nothing qualifies.
   - `buildSearchTerm(title, artistName)`: the title with removable segments removed and the characters ( ) [ ] replaced by spaces, so mix names stay, followed by the primary credited artist in its original spelling. Diacritics and Cyrillic are untouched because the API handles them. Collapse whitespace and trim.
   Then add step B to recoverCatalogIds, between step A and the return. For each track still missing, sequentially (an awaited for loop, no Promise.all, which keeps request volume low for Apple's rate limits), when deps.searchSongs exists and the term is non-empty: call searchSongs(buildSearchTerm(...)) in try/catch, logging `catalog search failed for "<title>" - <artist>: <message>` on throw. Run pickCatalogMatch on the results. On a match, add a recovery with method "search" and metadata from the matched song (isrc, releaseYear, genreNames, matched title/artist/album, url = appleSongUrl(id)). Otherwise the track stays unrecovered. Input-order and exactly-once guarantees still hold.

2. lib/apple-music-client.ts: add `export async function searchCatalogSongs(term: string, devToken: string, userToken: string, limit = 10): Promise<AppleCatalogSong[]>`. A blank term returns [] without a request. Otherwise GET via appleGet `/catalog/${APPLE_STOREFRONT}/search?types=songs&limit=${limit}&term=<encoded>`, where encoded is the term split on whitespace, each word passed through encodeURIComponent, joined with "+". Return `results?.songs?.data ?? []`.

3. app/api/import/route.ts: pass `searchSongs: (term) => searchCatalogSongs(term, devToken, musicUserToken)` in the recoverCatalogIds deps. Nothing else in the route changes; the Task 1 logging, report and complete-event wiring already handle method "search".
  </action>
  <verify>
    <automated>npx tsx lib/apple-catalog-match.test.ts && npm run typecheck && test "$(grep -v '^\s*//' app/api/import/route.ts | grep -cF 'searchCatalogSongs(')" -ge 1 && test "$(grep -v '^\s*//' lib/apple-music-client.ts | grep -cF '/search?')" -ge 1 && test -z "$(grep '^export' app/api/import/route.ts | grep -vE 'const maxDuration|function buildSessionTrackPositions|function POST')"</automated>
    Baselines: searchCatalogSongs( call in route [HEAD=0 EXPECT>=1]; search endpoint path in client [HEAD=0 EXPECT>=1]; unexpected route exports [HEAD=0 EXPECT==0 @c1088d4 GUARD MUTATION: any new top-level export added to app/api/import/route.ts].
  </verify>
  <done>
    All matching and recovery assertions pass and typecheck is clean. A re-import now recovers IDs through a confident gb catalog search, and anything uncertain is left null.
  </done>
</task>

<task type="auto">
  <name>Task 3: Dashboard review list for recovered links, plus an apple_id baseline for post-import diffing</name>
  <files>components/ImportTriggerCard.tsx, .planning/quick/261207-jub-recover-missing-apple-music-catalog-ids-/apple-id-baseline.tsv</files>
  <action>
1. components/ImportTriggerCard.tsx. Add `appleIdRecovery?: AppleIdRecoveryReport` to the parsed SSE event type, using a type-only import from @/lib/apple-catalog-match so no server code enters the client bundle. Add a `recovery` state of AppleIdRecoveryReport | null. Reset it to null wherever summary and errorLine are reset at the start of handleStart, and set it from `event.appleIdRecovery ?? null` on the complete event. Below the completion summary, when recovery is set and there is at least one playParams recovery, search recovery or unrecovered track, render:
   - a `text-sm text-muted-foreground` line: `Apple Music links recovered: <playParams + search> (<playParams> from library IDs, <search> by catalog search). <unrecovered.length> still missing.`;
   - when searchMatches is non-empty, a `<details>` whose `<summary>` reads `Review <n> search-matched tracks`, containing a list with one row per match: `S<sessionNumber>: <title> - <artistName> -> ` followed by an anchor (href = the match url, target "_blank", rel "noopener noreferrer", underline) with text `<matchedTitle> - <matchedArtist>`, then ` (<matchedAlbum>)` when the album is present;
   - when unrecovered is non-empty, a second `<details>` with summary `<n> tracks still without an Apple Music link`, listing `S<sessionNumber>: <title> - <artistName>`.
   Render everything as JSX text. Apple-sourced strings are never injected as HTML, and every href is the numeric-ID URL built by appleSongUrl. Use Tailwind classes consistent with the card (text-sm, text-muted-foreground, space-y-1) and no new shadcn components. Leave the existing summary text and toasts as they are.

2. Write the apple_id baseline from local.db (read-only; local.db is gitignored, and this file is the only record of current IDs). Run `sqlite3 -separator $'\t' local.db "select s.session_number, st.position, t.title, t.artist_name, ifnull(t.apple_id,'') from session_tracks st join sessions s on s.id=st.session_id join tracks t on t.id=st.track_id order by 1,2" > .planning/quick/261207-jub-recover-missing-apple-music-catalog-ids-/apple-id-baseline.tsv`. Expect 501 rows, 35 with an empty apple_id. In the SUMMARY's user verification section, give the after-import check: write the same query to a scratch after.tsv, then run `awk -F'\t' 'NR==FNR{a[$1"|"$2]=$5;next} a[$1"|"$2]!="" && a[$1"|"$2]!=$5{c++; print "CHANGED",$0} END{print "changed=" c+0}' <baseline> after.tsv`. It must print changed=0. Recovered rows are those empty in the baseline and filled in after.tsv. Also give `sqlite3 local.db "select count(*) from tracks where apple_id is null and youtube_url is null"` (26 before the re-import).

3. Final sweep: run every lib/*.test.ts, typecheck, and biome on lib, app and components (all clean at HEAD).
  </action>
  <verify>
    <automated>for f in lib/*.test.ts; do npx tsx "$f" || exit 1; done; npm run typecheck && npx biome check lib app components && test "$(grep -cF 'appleIdRecovery' components/ImportTriggerCard.tsx)" -ge 1 && test "$(wc -l < .planning/quick/261207-jub-recover-missing-apple-music-catalog-ids-/apple-id-baseline.tsv)" -eq 501 && test "$(awk -F'\t' '$5==""' .planning/quick/261207-jub-recover-missing-apple-music-catalog-ids-/apple-id-baseline.tsv | wc -l)" -eq 35</automated>
    Baselines: appleIdRecovery in the card [HEAD=0 EXPECT>=1]; baseline file lines via wc -l [HEAD=absent EXPECT==501]; empty apple_id rows via awk [HEAD=absent EXPECT==35].
  </verify>
  <done>
    All 9 lib test files pass. Typecheck and biome are clean. After a re-import, the dashboard shows the recovery counts and reviewable lists.
  </done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| Apple Music API -> import route | Catalog/search responses (IDs, titles, artists, albums, genres) are external data written to the DB |
| import route -> dashboard (SSE) | The recovery report is rendered in the admin's browser |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-261207-jub-01 | Tampering (data integrity) | pickCatalogMatch search matching | medium | mitigate | Exact or core title equality with mix names kept distinguishing, artist match and a 5s duration gate. Only the exact tier when a duration is unknown. No match means null. Every search match is listed in the dashboard and console for review. Covered by Task 2 tests |
| T-261207-jub-02 | Tampering | existing apple_ids | high | mitigate | Only items with no catalog-relationship id reach recoverCatalogIds. The merge `catalogItem?.id ?? recovered?.appleId ?? null` gives the catalog value precedence (grep gate). The Task 3 baseline plus the awk diff lets the user prove changed=0 after re-import |
| T-261207-jub-03 | Information disclosure | import logs / SSE | low | mitigate | Logs and the report carry only titles, artists, albums, numeric IDs and public URLs. appleGet errors contain status and path only, never the developer or user token. .env.local is never read |
| T-261207-jub-04 | Spoofing/Injection (XSS) | ImportTriggerCard review list | low | mitigate | Rendered as React text, with no raw-HTML injection. Hrefs come only from appleSongUrl over IDs that pass isCatalogSongId (/^\d+$/), with a fixed https://music.apple.com/gb/song/ prefix, and rel="noopener noreferrer" |
| T-261207-jub-05 | Denial of service | Apple API rate limits | low | mitigate | At most one ids-lookup per playlist plus about 26 sequential searches. Each call is wrapped so a failure leaves that track null and the import continues |
| T-261207-jub-06 | Elevation of privilege | /api/import auth gate | low | accept | The admin session and role check is unchanged by this plan |
| T-261207-jub-SC | Tampering | npm/pip/cargo installs | high | accept | No package installs. tsx, typescript and biome are already present, so the legitimacy gate does not apply |
</threat_model>

<verification>
- `npx tsx lib/apple-catalog-match.test.ts` passes, and every other lib/*.test.ts still passes.
- `npm run typecheck` and `npx biome check lib app components` are clean.
- app/api/import/route.ts still has exactly 3 top-level exports, and the appleId merge keeps catalog-relationship precedence.
- User verification (the executor cannot do this): re-import from /dashboard, review the "search-matched tracks" list, then run the awk diff against apple-id-baseline.tsv. Expect changed=0 and fewer than 26 Apple-playlist tracks with a null apple_id. Spot-check session 33 for "Hurt You So (S&M Mix)". Publishing via `npm run db:snapshot` and a commit of data/archive.db stays the user's call.
</verification>

<success_criteria>
- Tracks without a catalog relationship are recovered through a catalog-confirmed playParams ID first, then a strict gb search; uncertain cases stay null.
- Already-linked apple_ids, session dates and positions are untouched.
- Recovered genreNames reach buildAppleTagRows.
- Each recovery is logged with its method, and the dashboard lists the search matches and the still-missing tracks for review.
- Three atomic commits, `feat(quick-261207-jub): ...` (a `test(...)` commit for RED is fine), nothing pushed.
</success_criteria>

<output>
Create `.planning/quick/261207-jub-recover-missing-apple-music-catalog-ids-/261207-jub-SUMMARY.md` when done. Include the user re-import verification commands from Task 3.
</output>
