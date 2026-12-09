---
gsd_state_version: "1.0"
milestone: v1.0
current_phase: 05
current_phase_name: Record-shop redesign
status: verifying
stopped_at: context exhaustion at 75% (2026-12-09)
last_updated: "2026-12-09T19:45:46.257Z"
last_activity: 2026-12-09
last_activity_desc: Phase 05 execution started
state_head: ac956ab64a414874a0c4a1a28bf7a3ff4a523d88
progress:
  total_phases: 5
  completed_phases: 4
  total_plans: 38
  completed_plans: 38
milestone_name: milestone
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-06-11)

**Core value:** Interrogate 31 sessions of curated music to surface who each person really is as a music-chooser — and how the group compares
**Current focus:** Phase 05 — Record-shop redesign

## Current Position

Phase: 05 (Record-shop redesign) — EXECUTING
Plan: 21 of 21
Status: Phase complete — ready for verification
Last activity: 2026-12-09 - Completed quick task 261209-r26: Listening platform preference

Progress: [██████████] 100%

## Performance Metrics

**Velocity:**

- Total plans completed: 7
- Average duration: —
- Total execution time: 0 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 01 | 4 | - | - |
| 03 | 3 | - | - |

**Recent Trend:**

- Last 5 plans: —
- Trend: —

*Updated after each plan completion*
| Phase 01-access-shell P01 | 45 | 3 tasks | 19 files |
| Phase 01-access-shell P01b | 8 | 4 tasks + 1 checkpoint | 12 files |
| Phase 01-access-shell P02 | 45 | 3 tasks | 5 files |
| Phase 01-access-shell P03 | 20 | 2 tasks | 3 files |
| Phase 02-import-pipeline P01 | 25 | 3 tasks | 9 files |
| Phase 02-import-pipeline P02-02 | 78387 | 3 tasks | 5 files |
| Phase 02-import-pipeline P02-03 | 14 | 2 tasks | 5 files |
| Phase 03 P01 | 35min | 3 tasks | 4 files |
| Phase 03-archive-browsing P02 | 55min | 3 tasks | 9 files |
| Phase 03-archive-browsing P03 | 35min | 2 tasks | 4 files |
| Phase 03 P04 | 25min | 2 tasks | 3 files |
| Phase 03 P06 | 45min | 3 tasks | 3 files |
| Phase 04-analytics P01 | 65min | 3 tasks | 9 files |
| Phase 04-analytics P02 | 35m | 2 tasks | 5 files |
| Phase 04 P03 | 25min | 2 tasks | 4 files |
| Phase 04-analytics P04 | 25min | 2 tasks | 4 files |
**Per-Plan Metrics:**

| Plan | Duration | Tasks | Files |
|------|----------|-------|-------|
| Phase 05 P01 | 25 min | 3 tasks | 14 files |
| Phase 05 P02 | 15 min | 3 tasks | 11 files |
| Phase 05 P03 | 55 min | 3 tasks | 9 files |
| Phase 05 P04 | 10 min | 2 tasks | 8 files |
| Phase 05 P05 | 25 min | 2 tasks | 7 files |
| Phase 05 P06 | 30 min | 2 tasks | 6 files |
| Phase 05 P07 | 28 min | 2 tasks | 12 files |
| Phase 05 P08 | 35 min | 2 tasks | 10 files |
| Phase 05 P09 | 20 min | 2 tasks | 7 files |
| Phase 05 P10 | 30 min | 2 tasks | 11 files |
| Phase 05 P11 | 12 min | 2 tasks | 8 files |
| Phase 05 P12 | 40 min | 2 tasks | 8 files |
| Phase 05 P13 | 25 min | 2 tasks | 5 files |
| Phase 05 P14 | 30 min | 3 tasks | 13 files |
| Phase 05 P15 | 8 min | 2 tasks | 3 files |
| Phase 05 P16 | 10min | 2 tasks | 5 files |
| Phase 05 P18 | 14 min | 2 tasks | 6 files |
| Phase 05 P19 | 12min | 3 tasks | 9 files |
| Phase 5 P17 | 14 min | 3 tasks | 9 files |
| Phase 05 P20 | 35 min | 3 tasks | 4 files |
| Phase 05 P21 | 8 min | 2 tasks | 5 files |

## Accumulated Context

### Roadmap Evolution

- Phase 5 added: Record-shop redesign. It packages the winning directions from sketches 001–006: identity and theme, mosaic sleeves, the 3D crate, the turntable session page, the crate-to-deck gatefold transition and the staff-picks analytics (2026-12-08).

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

-

- [Phase 1, Plan 01-01]: Use npm instead of pnpm — user chose npm at Task 1 checkpoint
- [Phase 1, Plan 01-01]: shadcn v4 radix-nova preset used instead of new-york (v3 style removed in v4.11.0)
- [Phase 1, Plan 01-01]: biome.json updated post-Task 3 for v2.x compatibility — files.includes syntax, linter.rules.preset, css.parser.tailwindDirectives (commit 7d0f76e)
- [Phase 1, Plan 01-01b]: drizzle.config.ts omits authToken in sqlite dialect — only valid for turso dialect in production
- [Phase 1, Plan 01-01b]: role column uses text with enum constraint (not Better Auth admin plugin) per RESEARCH.md Pitfall 2
- [Phase 1, Plan 01-01b]: databaseHooks.user.create.before hook (not after) for atomic first-user-admin assignment
- [Phase 1, Plan 01-01b]: proxy.ts matcher is ['/dashboard', '/dashboard/:path*'] — public routes excluded per D-04
- [Phase 1, Plan 01-02]: Biome lint fixes committed separately after implementation tasks — import ordering and formatter applied in one pass across Tasks 1-2 files
- [Phase 1, Plan 01-02]: Server Component session read pattern established — auth.api.getSession({ headers: await headers() }) with defence-in-depth redirect('/sign-in') if null
- [Phase 1, Plan 01-02]: Sign-out island pattern established — DashboardSignOut.tsx minimal Client Component wraps authClient.signOut for use inside Server Component pages
- [Phase ?]: Import route 2a+2b single file; both share ReadableStream start() callback and in-memory plan handoff
- [Phase ?]: [02-02]: SESSION_NUM_RE permissive filter — unmatched playlist names logged to stdout for Open Question 1 follow-up
- [Phase ?]: [02-02]: res.body null check in ImportTriggerCard instead of non-null assertion per biome lint rule
- [Phase ?]: Drizzle timestamp_ms columns return Date objects — dashboard converts with Date.getTime() before passing as SessionDateRow.date prop
- [Phase ?]: date PATCH route stores Date object via new Date(parsed) — Drizzle timestamp_ms set() requires Date|null not raw ms
- [Phase ?]: youtubeUrl written onto the fallback track (first track without appleId, else position 1) in import route
- [Phase ?]: [Phase 3, Plan 01] Deviation: restricted playlist import filter to SESSION_PLAYLIST_RE ("Warwick Massive Tunage N") after re-import failed with UNIQUE constraint on session_number — permissive SESSION_NUM_RE swept in editorial/seasonal playlists (OQ1)
- [Phase ?]: [Phase 3, Plan 01] Deviation: MIA/AWOL absence handling — attribute round-robin over present contributors only (sessions 25, 28 are 3-person); ABSENCE_RE + INITIALS_TRIO_RE added, attribution slot modulus now uses initials.length
- [Phase 03-02]: ArchiveClient ships grid-only with a stable {sessions} props signature so Plan 03 extends rather than rewrites it
- [Phase 03-02]: Contributor colour CSS vars added inside .dark block only (no light-mode tokens exist to duplicate into)
- [Phase ?]: artistNames added to SessionCardPayload; ArchiveClient search filters theme/contributor-name/artist client-side (D-14), no API route
- [Phase ?]: ?view= narrowed to grid|table|timeline union with fallback to grid for any invalid value (mitigates T-03-09)
- [Phase 03]: Fallback tracks appended at session end (not inlined at conversational position) — session detail page renders a flat position-ordered list with per-track contributor chips
- [Phase 03]: attributionInitials threaded through ImportPlan/trackMeta as nullable override — null preserves round-robin verbatim, non-null bypasses it via direct contribIdByInitials lookup
- [Phase 03]: Jon and Jonny both map to JS per 03-UAT.md resolution; Jonny listed before Jon in FALLBACK_TRACK_RE alternation so the longer name wins
- [Phase ?]: Fallback ordinal descriptor text re-derived from match[0] (not a new FALLBACK_TRACK_RE capture group) to keep the regex byte-identical
- [Phase ?]: buildSessionTrackPositions is pure and exported from app/api/import/route.ts; grid fallbacks attribute by position (null attributionInitials), only bonus/demoted fallbacks keep explicit attribution
- [Phase 04-analytics]: Genre resolution is single-label per artist (first whitelisted Last.fm tag by rank); getAnalyticsData() returns raw unweighted genre/decade proportions with weighting deferred to Plan 02
- [Phase ?]: buildProfileVector is the single seam applying PROFILE_WEIGHTS; divergenceRanking always routes through it so retuning the constant genuinely changes the wildcard result
- [Phase ?]: OverlapHeatmap resolves cell text colour via CONTRIBUTOR_COLORS fg (not hardcoded white) to preserve contrast on JS's amber row
- [Phase ?]: Genre-exclusivity fallback excludes the Unspecified bucket from eligibility for the Wrapped-card group-unique pick — Prevents contributors sharing only untagged/Unspecified genre from falsely registering as each other's exclusive pick
- [Phase ?]: groupUniquePick ranks a contributor's exclusive candidates by their own track count for that value — Surfaces the most-repeated exclusive artist/genre rather than an arbitrary match when multiple exclusive candidates exist
- [Phase ?]: buildSharedGenreAxis: overlap ranked by group-total desc (cap 10) + 1 unique per person, excludes Unspecified, deterministic tie-break by genre name
- [Phase 05]: 05-01: Archivo loaded with weight [400, 900] (range form rejected by next/font types); no 2027 year colour chosen, yearColors(2027) throws until the user picks one
- [Phase 05]: 05-01: year colours live only in lib/year-colors.ts (not CSS tokens); PRINT_INK day hexes are the canvas/SVG source and are locked to globals.css by lib/contrast.test.ts
- [Phase 05]: 05-02: artwork backfill is a local admin-only script (no HTTP endpoint); only mzstatic {w}x{h} templates stored, sized at render
- [Phase 05]: 05-02: import captures artwork from catalog relationship, then recovery, then one batched top-up; schema applied with drizzle-kit push
- [Phase 05]: Sleeve month names come from a fixed MONTHS table (en-GB ICU prints September as SEPT); sleeve footer/spine use year colours on a full year-colour field as in the sketch
- [Phase 05]: getSleeve() is synchronous and returns the per-session cached 512px canvas, painting once fonts are ready and repainting via rAF-coalesced notify as covers resolve; SleeveCanvas size accepts number|string
- [Phase 05]: 05-04: attribution card keeps default Alert variant plus destructive left rule so row text stays foreground; Sonner follows next-themes resolvedTheme
- [Phase 05]: 05-05: three 0.187.0 pinned and imported only by components/crate/crate-scene.ts via dynamic import; a non-empty search shows the grid and clearing restores the crate; ArrowDown flicks deeper, ArrowLeft/Right change crate
- [Phase 05]: 05-06: Enter and click on the selected record pull it up (divider: step into the year); info card counts records only; route prefetch debounced 200ms
- [Phase 05]: 05-07: shadcn registry primitives (toggle, toggle-group, skeleton, input) hand-added with cn import pointed at @/lib/utils because the CLI tried to npm install an unrelated package named cn; view memory on /sessions is derived from ?view= plus the query, not stored
- [Phase 05]: 05-08: Round membership follows a pick's position (positionLabel rule), not array index, so rounds always match A-D side labels
- [Phase 05]: 05-08: Spin/Pause is a same-type ternary so focus survives the toggle; Spin from the run-out restarts at pick 1
- [Phase 05]: 05-09: root app/not-found.tsx serves unknown sessions under dynamicParams=false; path read via useSyncExternalStore to avoid a hydration mismatch
- [Phase 05]: 05-09: deck container breakpoint unified to @max-[641px] across bar, NowPlaying controls and deck tilt
- [Phase 05]: 05-10: deck disc is upright and the disc-arc image-pair keyframes end at a full 360deg turn (not the sketch's 300deg), so the live disc and the morph's last frame match; SVG record spins from 0deg
- [Phase 05]: 05-10: crate-to-deck arrival hand-off is module memory (setArrival/peekArrival/clearArrival) read in a lazy useState initialiser; mode and flight length travel via the arrival mode and --disc-fly-ms
- [Phase 05]: 05-10: the disc rises a full sleeve height clear of the DOM sleeve before the push, because the browser snapshots the named disc on its own and occluded parts would pop
- [Phase 05]: 05-11: the ritual's disc is a sibling of the gatefold in the overlay layer, clipped to the part above the sleeve top edge and released as it lifts off, so the view-transition snapshot is whole with no pop
- [Phase 05]: 05-11: a cancelled ritual does not mark the session opened; markOpened runs when navigation starts (FlightOverlay onNavigate / Gatefold onContinue); Gatefold holds no timers, the give-up timer lives in CrateView
- [Phase 05]: 05-11: a would-be ritual degrades to snappy without a projected sleeve rect or liner data
- [Phase 05]: 05-12: staff-card shape row stacks in the 2-column desktop grid so 10px radar labels fit; radar scale = family share / shared max across all four people
- [Phase 05]: D-18 applied: pair overlap = 0.4 genre + 0.3 era + 0.3 artist cosine; wildcard maths unchanged
- [Phase 05]: HeadToHead selection is client-only, validated against known initials and the server-built pair list (T-05-31)
- [Phase 05]: Show filter lives in ?show= (five whitelisted values) mirrored onto html[data-show]; fixed CSS hides non-matching [data-person]/[data-pair] so /analytics stays static
- [Phase 05]: Trivia repeats use lib/repeats repeatKey/buildRepeatIndex; stickers are emitted only when the data supports the fact
- [Phase 05]: Year shelf trend rule: under 3 years change between first and last active year average = holding steady
- [Phase 05]: 05-15: MobileBar Listen href is only listenLink() output; artwork allow-listed once at session page boundary; empty session -> notFound
- [Phase 05]: 05-16: remove bare outline-none from shared primitives (not add focus-visible:outline-2); global :focus-visible rule is the one indicator, guarded by lib/focus-ring.test.ts
- [Phase 05]: 05-18: artwork templates are allow-listed once in buildSleeveSession (read boundary for all SleeveSession consumers); rejected values behave like missing art
- [Phase 05]: 05-18: crate-scene build uses a LIFO Disposer (lib/disposer.ts); buildScene wraps assembleScene and runs it on throw, dispose() uses the same path
- [Phase 05]: 05-19: import body validated by pure parseImportBody (printable ASCII token, max 8192); apple-token no-store with fixed 500; decade axis derived from data; IN-01/03/04/05 deferred
- [Phase 5]: 05-17: ritual arms no abandon timer; only a started navigation does. One id-bound lifecycle in CrateView owns the only abandon timer; FlightOverlay keeps none.
- [Phase 5]: 05-17: transition durations come from transitionTimings(); snappy click-to-needle-down is 1470ms.
- [Phase 05]: 05-20: crate frame (not the clipped canvas) draws the canvas focus outline via has-[canvas:focus-visible]; outline resets allowlisted per token with reasons
- [Phase 05]: 05-21: pulled record framed to the free rect via eased camera zoom + setViewOffset from lib/crate-framing.ts; caption card stowed while pulled (no bottom inset)

### Pending Todos

None yet.

### Blockers/Concerns

- Apple Music (MusicKit JS) API is more restricted than Spotify — may require fallback or reduced feature set in Phase 2
- Re-import required to correct already-stored attribution data after quick task 260715-mkq (round-robin fix) — manual admin action (MusicKit authorize) before Phase 3 verify/UAT

### Quick Tasks Completed

| # | Description | Date | Commit | Directory |
|---|-------------|------|--------|-----------|
| 260715-mkq | Fix Phase 2 attribution ordering: round-robin not blocks of four | 2026-07-15 | 961a9ad | [260715-mkq-fix-phase-2-attribution-ordering-round-r](./quick/260715-mkq-fix-phase-2-attribution-ordering-round-r/) |
| 261206-vex | Hybrid genre sourcing: preserve Last.fm tags, Apple genreNames fallback | 2026-12-06 | 91c2402 | [261206-vex-hybrid-genre-sourcing-preserve-last-fm-t](./quick/261206-vex-hybrid-genre-sourcing-preserve-last-fm-t/) |
| 261207-jub | Recover missing Apple Music catalog IDs on import (playParams + strict catalog search) | 2026-12-07 | 7b26a99 | [261207-jub-recover-missing-apple-music-catalog-ids-](./quick/261207-jub-recover-missing-apple-music-catalog-ids-/) |
| 261207-kpa | Loosen Apple catalog matcher (exact-title ±30s, leading article, artist order, album anchor) | 2026-12-07 | 7e0b5a3 | [261207-kpa-loosen-apple-catalog-matcher-for-known-m](./quick/261207-kpa-loosen-apple-catalog-matcher-for-known-m/) |
| 261207-lcc | Manual Apple Music link overrides (dashboard card, survives re-import) | 2026-12-07 | 87b414f | [261207-lcc-manual-apple-music-link-overrides-for-tr](./quick/261207-lcc-manual-apple-music-link-overrides-for-tr/) |
| 261209-ow5 | Spotify playlist backfill: match session tracks to public Spotify playlists and store spotify IDs | 2026-12-09 | 4c25f4b | [261209-ow5-spotify-playlist-backfill-match-session-](./quick/261209-ow5-spotify-playlist-backfill-match-session-/) |
| 261209-r26 | Listening platform preference: Apple Music/Spotify toggle drives all listen links + Spotify playlist link | 2026-12-09 | ac956ab | [261209-r26-listening-platform-preference-apple-musi](./quick/261209-r26-listening-platform-preference-apple-musi/) |

## Deferred Items

| Category | Item | Status | Deferred At |
|----------|------|--------|-------------|
| *(none)* | | | |

## Session Continuity

Last session: 2026-12-09T17:03:46.956Z
Stopped at: context exhaustion at 75% (2026-12-09)
Resume file: None
