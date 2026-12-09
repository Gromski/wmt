# Roadmap: Warwick Massive Tunage

## Overview

Four phases take the project from a standing start to a fully-interrogable archive. Phase 1 establishes the authenticated shell — private dashboard for four friends, public read-only URL. Phase 2 builds the import pipeline: Spotify OAuth, attribution parsing, date entry, and enrichment from Last.fm. Phase 3 delivers the browsable archive — sessions, tracks, timeline, and search. Phase 4 surfaces the analytics that are the core value: taste profiles, overlap matrix, wildcard detection, and Wrapped-style cards.

## Phases

**Phase Numbering:**

- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Access & Shell** - Authenticated private dashboard and public read-only URL
- [x] **Phase 2: Import Pipeline** - Spotify/Apple Music import, attribution parsing, enrichment, date entry (completed 2026-07-14)
- [x] **Phase 3: Archive Browsing** - Session list, track detail, timeline, search and filter (completed 2026-08-10)
- [x] **Phase 4: Analytics** - Taste profiles, group overlap, wildcard detection, Wrapped cards (completed 2026-08-12)
- [ ] **Phase 5: Record-shop redesign** - Record-shop identity, mosaic sleeves, 3D crate, turntable session page, crate-to-deck gatefold transition, staff-picks analytics (from sketches 001–006)

## Phase Details

### Phase 1: Access & Shell

**Goal**: The four friends can log in to a private dashboard and anyone can view a public read-only URL
**Mode:** mvp
**Depends on**: Nothing (first phase)
**Requirements**: ACCESS-01, ACCESS-02, ACCESS-03, ACCESS-04
**Success Criteria** (what must be TRUE):

  1. MW, JG, JS, and IT can each register and log in via email + password (per CONTEXT.md D-AUTH — Spotify OAuth replaced because the app owner does not have Spotify Premium) and reach the private dashboard
  2. Unauthenticated visitors can open a public URL and see the archive without logging in
  3. Import trigger, date editing, and write operations are hidden from unauthenticated users (and from non-admin authenticated users for the import trigger)
  4. Admin can trigger a re-import or sync from within the authenticated dashboard

**Plans:** 4/4 plans executed and human-verified (Phase 1 complete 2026-06-12)
Plans:
**Wave 1**

- [x] 01-01-PLAN.md — Walking Skeleton scaffold: human prereq (install pnpm globally), scaffold Next.js 16 + Tailwind v4 + Biome, install verified deps at locked versions, install shadcn/ui with new-york/zinc/dark preset + Inter font + violet accent

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 01-01b-PLAN.md — Walking Skeleton wiring: Drizzle schema with role column, Better Auth config (emailAndPassword plugin + first-user-admin `before` hook), `/api/auth/[...all]` catch-all route, proxy.ts route gate (excludes public routes per D-04), public archive empty-state page, BLOCKING schema push, dev-server boot verify

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 01-02-PLAN.md — Authenticated vertical slice: GlobalHeader with conditional Sign in / Avatar+Sign out, `/sign-in` page with combined sign-in + sign-up form (Zod-validated email+password) calling `authClient.signIn.email`/`authClient.signUp.email`, dashboard Server Component with signed-in confirmation + Admin badge; proves email/password round trip end-to-end (exercises proxy.ts from 01-01b for the first time)

**Wave 4** *(blocked on Wave 3 completion)*

- [x] 01-03-PLAN.md — Admin import-trigger slice: POST /api/import with 401/403/202 gates, admin-only "Sync sessions" Card on dashboard with running-state button; end-to-end verification of ACCESS-01..04

### Phase 2: Import Pipeline

**Goal**: All 31 sessions are imported from Apple Music (per CONTEXT.md D-01 — Spotify import deferred to Phase 3 because Spotify Feb 2026 Dev Mode changes plus no Spotify Premium prevent owner playlist fetch), tracks correctly attributed to each person, enriched with genre/artist tags from Last.fm, and dates enterable by the admin
**Mode:** mvp
**Depends on**: Phase 1
**Requirements**: IMPORT-01, IMPORT-02, IMPORT-03, IMPORT-04, IMPORT-05, IMPORT-06, IMPORT-07, IMPORT-08
**Success Criteria** (what must be TRUE):

  1. Admin can connect their Apple Music account via MusicKit JS authorisation and trigger import of all matching playlists (IMPORT-01 reinterpreted per pivot — Spotify deferred to Phase 3)
  2. Each of the 16 tracks per session is attributed to the correct person based on initials in the description and the 4-track grouping rule
  3. Admin can enter or edit the date for each session via the dashboard
  4. Genre and artist tags are fetched from Last.fm and stored locally for each track's primary artist
  5. Sessions with missing or unparseable initials strings are flagged for manual review rather than silently failing

**Plans:** 3/3 plans complete
Plans:
**Wave 1**

- [x] 02-01-PLAN.md — Foundation: extend Drizzle schema with sessions/contributors/tracks/session_tracks/artist_tags + BLOCKING `npm run db:push`; build `lib/apple-dev-token.ts` (ES256 JWT) and `GET /api/apple-token` admin-only token vendor; declare `types/musickit.d.ts` global; install Table/Alert/Select/Progress/Tooltip shadcn primitives

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 02-02-PLAN.md — Apple Music import vertical slice: replace `/api/import` stub with SSE streaming handler (paginate library playlists → fetch tracks with `?include=catalog` → parse initials → batch replace-all → Last.fm enrichment); replace ImportTriggerCard with MusicKit JS v3 browser flow + Progress bar + status line; closes IMPORT-01..04, IMPORT-06..08 data-level

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 02-03-PLAN.md — Admin editor slice + end-to-end human verify: `PATCH /api/sessions/[id]` for date entry and `PATCH /api/sessions/[id]/attribution` for manual contributor assignment; SessionDateTable (inline 31-row date inputs, blur-to-save) and AttributionErrorCard (4-slot Select dropdowns per errored session); dashboard wiring; closes IMPORT-05 + IMPORT-08 UI; blocking human-verify of full Phase 2 happy path

**UI hint**: yes

### Phase 3: Archive Browsing

**Goal**: Any user (public or authenticated) can browse the full session archive, open individual sessions, and jump directly to tracks on Apple Music (or YouTube for fallback tracks — Spotify links deferred per CONTEXT.md D-10a, no Spotify data imported)
**Mode:** mvp
**Depends on**: Phase 2
**Requirements**: BROWSE-01, BROWSE-02, BROWSE-03, BROWSE-04, BROWSE-05
**Success Criteria** (what must be TRUE):

  1. User can see a list of all 31 sessions showing session number, theme, date, and the four contributors
  2. User can open any session and see all 16 tracks grouped under the person who chose them in play order
  3. Each track has a working link that opens it in Apple Music (or YouTube for fallback tracks) — Spotify deferred per D-10a
  4. User can view a chronological timeline of all sessions
  5. User can search or filter sessions by theme keyword, person name, or artist name

**Plans:** 5/6 plans executed
Plans:
**Wave 1**

- [x] 03-01-PLAN.md — Data layer (Findings 1 & 2): add nullable `youtube_url` to `tracks`, extend `lib/parse-playlist.ts` to extract YouTube URLs, thread youtubeUrl through `app/api/import/route.ts`; BLOCKING `npm run db:push`; human re-import checkpoint (corrects round-robin attribution + populates youtubeUrl) — BROWSE-03 data

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 03-02-PLAN.md — Browse vertical slice: `/` → `/sessions` redirect, contributor colour map + ContributorChip, SessionCard, archive `/sessions` RSC (card grid via ArchiveClient), session detail `/sessions/[sessionNumber]` RSC with Apple Music + YouTube new-tab links — BROWSE-01, BROWSE-02, BROWSE-03

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 03-03-PLAN.md — Interactive slice: extend ArchiveClient with grid/table/timeline view toggle (URL `?view=` persistence) and client-side search across theme/person/artist; SessionTimeline component — BROWSE-04, BROWSE-05

**Gap closure (UAT test 4 — BROWSE-03)**

**Wave 1 (gap)**

- [x] 03-04-PLAN.md — Parser + import route fix: add `parseFallbackTracks` (multiple `{initials, artist, title, youtubeUrl}` per description, Name→initials incl. Jonny→JS, no external fetch) + tests; remove the crude "attach single url to position 1 / first no-appleId track" heuristic; insert each fallback track as its OWN row attributed to the named contributor, appended at session end — BROWSE-03
- [x] 03-06-PLAN.md — Position-aware fallbacks: add ordinal→`round` to `parseFallbackTracks`; pure `buildSessionTrackPositions` helper reconstructs the session grid (grid fallbacks at their true round-robin slot, Apple tracks fill the gaps, bonus/demoted fallbacks appended); grid tracks attribute by position (fixes the missing-pick attribution shift) + tests — BROWSE-03

**Wave 3 (gap)** *(blocked on 03-06)*

- [x] 03-05-PLAN.md — Human checkpoint: admin edits Apple Music descriptions to the ordinal/bonus convention (incl. the S24 Rahzel - Iron Man fix + url), re-imports via MusicKit, then verified against the live DB — S3 fallbacks at positions 1 & 8 with Apple tracks re-attributed, S9/S15/S24/S31 correct; S19 open pending Iwan — BROWSE-03 (completed 2026-08-11)

**UI hint**: yes

### Phase 4: Analytics

**Goal**: Any user can interrogate each friend's musical taste and see how the group compares across 31 sessions
**Mode:** mvp
**Depends on**: Phase 3
**Requirements**: ANALYTICS-01, ANALYTICS-02, ANALYTICS-03, ANALYTICS-04
**Success Criteria** (what must be TRUE):

  1. User can view a taste profile for each friend showing most-chosen artists, decade distribution, and genre breakdown across all sessions
  2. User can see a pairwise overlap matrix showing which pairs of friends share the most similar taste
  3. The friend who most consistently diverges from the group's average choices is identified and surfaced
  4. Each friend has a Wrapped-style summary card with headline stats and standout picks

**Plans:** 4/4 plans complete
Plans:
**Wave 1**

- [x] 04-01-PLAN.md — Taste-profile slice: install shadcn chart (recharts), `lib/genre-whitelist.ts` (curated GENRE_MAP), `lib/analytics.ts` single-pass aggregation (AnalyticsData contract), radar + era-bar + top-artists-bar client charts, public `/analytics` RSC hub, "Analytics" header nav link — ANALYTICS-01

**Wave 2** *(blocked on Wave 1)*

- [x] 04-02-PLAN.md — Group-overview slice: `lib/similarity.ts` (cosine blend + centroid divergence, exported tuning constants) + tests, 4×4 CSS-grid `OverlapHeatmap`, `WildcardRanking`, group-overview section at the top of the hub — ANALYTICS-02, ANALYTICS-03

**Wave 3** *(blocked on Wave 2)*

- [x] 04-03-PLAN.md — Wrapped-cards slice: `lib/wrapped.ts` (signature genre + #1 artist, group-unique pick, era range, edge-case-correct headline counts) + tests, bold per-contributor `WrappedCard`, inline Wrapped section — ANALYTICS-04

**UI hint**: yes

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 → 5

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Access & Shell | 4/4 | Complete | 2026-06-12 |
| 2. Import Pipeline | 3/3 | Complete   | 2026-07-14 |
| 3. Archive Browsing | 6/6 | Complete | 2026-08-11 |
| 4. Analytics | 4/4 | Complete   | 2026-08-13 |
| 5. Record-shop redesign | 20/21 | In Progress | - |

### Phase 5: Record-shop redesign

**Goal:** Replace the generic dashboard look with the record-shop identity validated in sketches 001–006 (`.planning/sketches/`, packaged in the `sketch-findings-warwick-massive-tunage` skill). Every session becomes a release with its own sleeve. The archive becomes a crate you dig through, opening a session puts the record on a turntable, and analytics becomes the shop's staff-picks wall.
**Mode:** mvp
**Requirements**: TBD
**Depends on:** Phase 4
**Success Criteria** (what must be TRUE):

  1. The app uses the record-shop theme throughout:
     - paper-and-ink palette, with a day and a night variant;
     - one spot colour per contributor and one colour per year;
     - Archivo, Archivo Narrow, Fraunces and Space Mono, each for its own job;
     - square, printed panels with offset shadows.
  2. Every session has a label-house mosaic sleeve: 16 Apple Music covers with picker-colour strips, a
     vertical title spine in the year's colour, and a footer with the catalogue number, pick-order
     squares and date (sketches 001, 003).
  3. The sessions index is a three.js dig through three two-year crates, newest first, with year
     dividers, plus a flat, accessible fallback list (sketches 002, 003).
  4. A session page puts the record on an SL-1210-style SVG turntable:
     - the centre label is the current pick's cover, and the tonearm walks through the picks;
     - the running order is grouped by round, with prompts and repeats;
     - a liner-notes card sits under the running order;
     - phones get a sticky now-playing bar;
     - stepping through picks never plays audio, and Listen links out (sketch 004).
  5. Picking a record in the crate takes it to the deck:
     - **Ritual (first open):** an on-page gatefold that waits for a click, then the disc morphs onto
       the platter.
     - **Snappy (repeat opens):** about 1.2s.
     - **Reduced motion:** a cross-fade (sketch 006).
  6. `/analytics` is a staff-picks shelf (sketch 005):
     - a card per person with a taste-shape radar against the dashed shop average;
     - shelf-divider head-to-heads and a wildcard bin, with stats unchanged from `lib/similarity.ts`;
     - a year shelf and a trivia sticker wall.
**Plans:** 20/21 plans executed (05-15..05-19 close the 05-VERIFICATION.md gaps; 05-20 and 05-21 close UAT gaps G-05-3 and G-05-9)

Plans:
**Wave 1** *(05-01 and 05-02 are independent; 05-02's blocking probe gates only 05-02 and 05-03)*
- [x] 05-01-PLAN.md — Theme foundation: paper-and-ink tokens, four next/font families (D-10), shop nav, D-11/D-12/D-19 colours with a contrast test, printed-panel shadcn primitives
- [x] 05-02-PLAN.md — Artwork data: [BLOCKING] Apple artwork probe + tracks.artwork_url push, non-destructive backfill script, refreshed snapshot, import capture (D-07, D-09)

**Wave 2** *(blocked on Wave 1)*
- [x] 05-03-PLAN.md — Mosaic sleeves: D-06 title derive (33-theme tests), Canvas 2D sleeve cache (D-08), sleeves on the grid and session page
- [x] 05-04-PLAN.md — Admin & auth restyle: Staff entrance sign-in, panel toasts, dashboard inputs and error rows

**Wave 3** *(blocked on Wave 2)*
- [x] 05-05-PLAN.md — 3D crate core: three@0.187.0 (D-17, D-20), three two-year crates as the default /sessions view with grid fallback (D-14), arrow-key flicking, leak-free lifecycle

**Wave 4** *(blocked on Wave 3)*
- [x] 05-06-PLAN.md — Crate controls: pull-up and tracklist panel with Open this record, wheel/drag/swipe, year chips, Latest (D-13), info card, a11y
- [x] 05-07-PLAN.md — Shelf, table and timeline restyle (D-15), masthead, ?q= search, prerendered shelf, shop empty states

**Wave 5** *(blocked on Wave 4)*
- [x] 05-08-PLAN.md — Deck core: SL-1210 SVG turntable session page, walking arm, rounds/prompts/BONUS, repeats, Spin (D-13), no audio

**Wave 6** *(blocked on Wave 5)*
- [x] 05-09-PLAN.md — Deck completion: liner notes, phone now-playing bar, reduced motion, No such record, shop error boundary

**Wave 7** *(blocked on Wave 6)*
- [x] 05-10-PLAN.md — Crate-to-deck transition: ViewTransition disc morph, snappy (~1.2s) and reduced cross-fade, fallbacks

**Wave 8** *(blocked on Wave 7)*
- [x] 05-11-PLAN.md — Gatefold ritual: on-page gatefold that waits for a click, automatic ritual/snappy/reduced mode memory

**Wave 9** *(blocked on Wave 8)*
- [x] 05-12-PLAN.md — Staff-picks wall: shop sign, staff cards with taste-shape radar vs shop average, templated facts

**Wave 10** *(blocked on Wave 9)*
- [x] 05-13-PLAN.md — Shelf dividers: D-18 overlap head-to-heads, pair list, bridge sentence, wildcard bin

**Wave 11** *(blocked on Wave 10)*
- [x] 05-14-PLAN.md — Wall completion: year shelf, trivia wall, Show filter, retire old components (D-16)

**Gap closure** *(from 05-VERIFICATION.md and 05-REVIEW.md; run with `/gsd-execute-phase 05 --gaps-only`)*

**Wave 1** *(05-15, 05-16, 05-18 and 05-19 are independent)*
- [x] 05-15-PLAN.md — Deck: Listen link in the phone sticky bar (SC-4, CR-02), allow-listed deck artwork (WR-03), empty session → No such record (WR-06)
- [x] 05-16-PLAN.md — Keyboard focus outline restored on Button, Input, SelectTrigger and Toggle, plus a repo-wide guard test (CR-01)
- [x] 05-18-PLAN.md — Allow-listed artwork for every sleeve consumer (WR-03) and a leak-free crate scene build failure path (WR-02)
- [x] 05-19-PLAN.md — /api/import body guard (WR-07), apple-token no-store (IN-02), data-driven decade axis (WR-04), Info deferrals recorded

**Wave 2** *(blocked on 05-15: shares DeckClient)*
- [x] 05-17-PLAN.md — Crate-to-deck lifecycle: id-bound abandon timer with fake-clock tests (WR-01, SC-5), shared timing table with tests, crate remount on a new session set (WR-05)

**Gap closure (UAT)** *(from 05-UAT.md gaps G-05-3 and G-05-9; run with `/gsd-execute-phase 05 --gaps-only`)*

**Wave 1**
- [x] 05-20-PLAN.md — Visible keyboard focus on the crate (frame outline around the clipped canvas), crate chips and skip link, and the /analytics radars; guard test rejects every outline reset form and focus ring; Playwright probe in Chromium and WebKit (G-05-3)

**Wave 2** *(blocked on 05-20: shares CrateView.tsx and CrateChrome.tsx)*
- [ ] 05-21-PLAN.md — Pulled record framed beside the tracklist panel: pure lib/crate-framing.ts model (three.js goldens, sleeve-inside-free-rect grid) drives an eased camera view offset in crate-scene.ts; caption card stows while a record is pulled; Playwright pixel probe in Chromium and WebKit, including the crate-to-deck hand-off (G-05-9)

**UI hint**: yes
