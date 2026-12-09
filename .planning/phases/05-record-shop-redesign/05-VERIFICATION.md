---
phase: 05-record-shop-redesign
verified: 2026-12-09T12:00:00Z
status: human_needed
score: 6/6 must-haves verified
covered_files:
  - ".planning/phases/05-record-shop-redesign/05-01-PLAN.md"
  - ".planning/phases/05-record-shop-redesign/05-01-SUMMARY.md"
  - ".planning/phases/05-record-shop-redesign/05-02-PLAN.md"
  - ".planning/phases/05-record-shop-redesign/05-02-SUMMARY.md"
  - ".planning/phases/05-record-shop-redesign/05-03-PLAN.md"
  - ".planning/phases/05-record-shop-redesign/05-03-SUMMARY.md"
  - ".planning/phases/05-record-shop-redesign/05-04-PLAN.md"
  - ".planning/phases/05-record-shop-redesign/05-04-SUMMARY.md"
  - ".planning/phases/05-record-shop-redesign/05-05-PLAN.md"
  - ".planning/phases/05-record-shop-redesign/05-05-SUMMARY.md"
  - ".planning/phases/05-record-shop-redesign/05-06-PLAN.md"
  - ".planning/phases/05-record-shop-redesign/05-06-SUMMARY.md"
  - ".planning/phases/05-record-shop-redesign/05-07-PLAN.md"
  - ".planning/phases/05-record-shop-redesign/05-07-SUMMARY.md"
  - ".planning/phases/05-record-shop-redesign/05-08-PLAN.md"
  - ".planning/phases/05-record-shop-redesign/05-08-SUMMARY.md"
  - ".planning/phases/05-record-shop-redesign/05-09-PLAN.md"
  - ".planning/phases/05-record-shop-redesign/05-09-SUMMARY.md"
  - ".planning/phases/05-record-shop-redesign/05-10-PLAN.md"
  - ".planning/phases/05-record-shop-redesign/05-10-SUMMARY.md"
  - ".planning/phases/05-record-shop-redesign/05-11-PLAN.md"
  - ".planning/phases/05-record-shop-redesign/05-11-SUMMARY.md"
  - ".planning/phases/05-record-shop-redesign/05-12-PLAN.md"
  - ".planning/phases/05-record-shop-redesign/05-12-SUMMARY.md"
  - ".planning/phases/05-record-shop-redesign/05-13-PLAN.md"
  - ".planning/phases/05-record-shop-redesign/05-13-SUMMARY.md"
  - ".planning/phases/05-record-shop-redesign/05-14-PLAN.md"
  - ".planning/phases/05-record-shop-redesign/05-14-SUMMARY.md"
  - ".planning/phases/05-record-shop-redesign/05-15-PLAN.md"
  - ".planning/phases/05-record-shop-redesign/05-15-SUMMARY.md"
  - ".planning/phases/05-record-shop-redesign/05-16-PLAN.md"
  - ".planning/phases/05-record-shop-redesign/05-16-SUMMARY.md"
  - ".planning/phases/05-record-shop-redesign/05-17-PLAN.md"
  - ".planning/phases/05-record-shop-redesign/05-17-SUMMARY.md"
  - ".planning/phases/05-record-shop-redesign/05-18-PLAN.md"
  - ".planning/phases/05-record-shop-redesign/05-18-SUMMARY.md"
  - ".planning/phases/05-record-shop-redesign/05-19-PLAN.md"
  - ".planning/phases/05-record-shop-redesign/05-19-SUMMARY.md"
  - "app/analytics/page.tsx"
  - "app/api/apple-token/route.ts"
  - "app/api/import/route.ts"
  - "app/sessions/[sessionNumber]/page.tsx"
  - "components/ArchiveClient.tsx"
  - "components/crate/CrateView.tsx"
  - "components/crate/crate-scene.ts"
  - "components/deck/DeckClient.tsx"
  - "components/deck/MobileBar.tsx"
  - "components/transition/FlightOverlay.tsx"
  - "components/transition/Gatefold.tsx"
  - "components/ui/button.tsx"
  - "components/ui/input.tsx"
  - "components/ui/select.tsx"
  - "components/ui/toggle.tsx"
  - "lib/disposer.ts"
  - "lib/flight-lifecycle.ts"
  - "lib/focus-ring.test.ts"
  - "lib/import-body.ts"
  - "lib/sleeve-layout.ts"
  - "lib/staff-card.ts"
  - "lib/transition-mode.ts"
covered_digest: "v4:sha256:3c9f3c45631b97e5c8525764a947a5ab56a8d0bd54d5e2f9ef63ecc21c3812dc"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: gaps_found
  previous_score: 4/6
  gaps_closed:
    - "SC-4: no Listen link under 641px (CR-02)"
    - "Cross-cutting: no keyboard focus indicator on Button/Input/Select/Toggle (CR-01)"
    - "SC-5: PRESENT_BEHAVIOR_UNVERIFIED (stale abandon timer WR-01, untested timing/cancel invariants) now covered by lib/flight-lifecycle.test.ts and lib/transition-mode.test.ts"
  gaps_remaining: []
  regressions: []
advisory:
  - finding: "WR-08: decadeAxis (lib/staff-card.ts:95-112) has no lower sanity floor; one implausible release_year (e.g. 1) would widen every staff card's decade strip to about 200 columns"
    category: other
    reason: "Latent. data/archive.db release_year spans 1940-2026 (489 rows, none below 1900), so no current effect. Fix is a MIN_PLAUSIBLE_YEAR guard plus a test. Disposition ledger records it as open."
    evidence_status: "none provided against current data"
  - finding: "IN-06 (tick labels ambiguous below 1900), IN-07 (six-column mobile bar squeezes the title on 320-360px containers), IN-08 (Disposer.run() errors discarded)"
    category: other
    reason: "Info-level, from 05-REVIEW.md; IN-07 is derived from class values, not rendered, and is a device check"
    evidence_status: "none provided"
human_verification:
  - test: "Crate-to-deck transition in a real browser (Chrome, Safari, Firefox)"
    expected: "Open a never-opened record: the gatefold waits for a click, Esc returns the sleeve and does not mark the session opened, continuing morphs the disc onto the platter. Re-opening the same record flies in roughly 1.2s. With prefers-reduced-motion it is a 200ms cross-fade. Opening record A on a stalled route then record B never tears B down. Where document.startViewTransition is absent the fallback path still lands."
    why_human: "Timing table, mode choice, id-bound abandon timer and cancel invariants are now unit-tested with a fake clock, but the view-transition morph, motion feel and browser-specific API behaviour cannot be exercised without a browser."
  - test: "Phone-width session page on a real device (and 320-360px container)"
    expected: "The sticky bar shows previous, spin/pause, next and a 44px Listen arrow; tapping it opens Apple Music or YouTube in a new tab; the title column stays legible at 320-360px (review IN-07 suspects it is squeezed)."
    why_human: "Real touch and layout at narrow widths; the link exists in prerendered HTML but its fit was derived from class values, not rendered."
  - test: "Keyboard focus ring across routes in day and night themes"
    expected: "Tab through the header (Sign in/out, theme toggle), /sessions (view toggle, search, Open this record, Put it back) and /analytics (Show chips, head-to-head selects): a 2px ring-coloured outline with 2px offset is visible on each, in both themes."
    why_human: "CSS cascade is verified in the built stylesheet (global :focus-visible outline present, outline-none absent from the controls), but visibility and contrast are a visual judgement."
  - test: "Day and night themes, 375px, every route"
    expected: "Paper-and-ink day and night variants render legibly; spot colours and year colours distinct; no horizontal overflow at 375px."
    why_human: "Visual judgement (plans 05-01, 05-03, 05-04, 05-07 recorded human_judgment coverage)"
  - test: "3D crate feel on real devices"
    expected: "Wheel/drag/swipe flick, pull-up, year chips, Latest, tracklist panel, 20 route round-trips with no WebGL leaks; no-WebGL falls back to the shelf with the notice."
    why_human: "Motion feel, real-device touch, WebGL behaviour (05-05, 05-06 human_judgment)"
  - test: "Deck interaction feel"
    expected: "Clicking rows walks the tonearm and swaps the centre label; Spin steps every 4s and stops at the last pick; 1.1s arm ease; reduced motion seats the record not spinning."
    why_human: "Motion feel (05-08, 05-09 human_judgment)"
  - test: "VoiceOver pass on crate, gatefold dialog and deck"
    expected: "Record crates group announces selection and pulled state; gatefold is a focus-trapped dialog; Current pick and NOW SPINNING wording."
    why_human: "Screen reader output (05-06, 05-11)"
  - test: "Analytics wall visual check"
    expected: "Radars share one scale against the dashed shop average; head-to-head, wildcard bin, year shelf and trivia stickers lay out and the Show filter narrows them in both themes."
    why_human: "Layout and visual judgement (05-12, 05-13, 05-14 human_judgment)"
---

# Phase 5: Record-shop redesign Verification Report

**Phase Goal:** Replace the generic dashboard look with the record-shop identity validated in sketches 001-006. Every session becomes a release with its own sleeve; the archive becomes a crate you dig through; opening a session puts the record on a turntable; analytics becomes the shop's staff-picks wall.
**Verified:** 2026-12-09
**Status:** human_needed
**Re-verification:** Yes, after gap closure (plans 05-15..05-19)

## Goal Achievement

All six ROADMAP success criteria now hold in the codebase. The two gaps from the first report are closed and confirmed independently (not from SUMMARY claims): the phone Listen link exists in the built HTML of every session page, and the global focus outline is no longer cancelled by any shared primitive in the compiled CSS. SC-5, previously present-but-behavior-unverified, now has automated behavioural evidence for its timer, cancel and timing invariants. What remains is human-only: real-browser transition feel, real-device touch, both-theme visual passes and VoiceOver. No automated gap remains, so status is `human_needed`.

### Observable Truths (ROADMAP success criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| SC-1 | Record-shop theme throughout (paper-and-ink day/night, spot colour per contributor, colour per year, four fonts, square panels with offset shadows) | VERIFIED | Regression-checked: token layer and fonts unchanged since first report; `lib/contrast.test.ts` passes. The earlier caveat (no focus indicator) is closed: `outline-none` removed from `components/ui/{button,input,select,toggle}.tsx`; the built stylesheet `.next/static/chunks/*.css` still contains `:focus-visible{outline:2px solid var(--ring);outline-offset:2px}`; the only remaining `outline-none` uses are the tabIndex=-1 gatefold container, the crate canvas and chrome buttons (both paired with `focus-visible:ring-3`) and the skip link (own border/shadow); prerendered `/sessions`, `/sessions/1` and `/analytics` HTML contain zero `outline-none`. `lib/focus-ring.test.ts` guards this repo-wide and passes |
| SC-2 | Label-house mosaic sleeve per session | VERIFIED (regression check) | `components/sleeve/*`, `lib/sleeve-layout.ts` present and wired; `lib/sleeve-layout.test.ts` and `lib/sleeve-title.test.ts` pass. 489/501 tracks carry artwork, none rejected by the new read-time allow-list (min/max year query and artwork counts unchanged). `buildSleeveSession` now gates every template through `isAppleArtworkTemplate` (`lib/sleeve-layout.ts:83`) |
| SC-3 | Three-crate three.js dig, newest first, year dividers, accessible fallback | VERIFIED (regression check) | `lib/crates.ts` + `lib/crates.test.ts` pass; `ArchiveClient` mounts `CrateView` with `key={crateKey}` (lines 153, 262) so a changed session set remounts on a fresh canvas; `crate-scene.ts` wraps the build in `createDisposer()` and runs `cleanup.run()` on throw (lines 184-188) and on `dispose()` (692); the grid fallback with notice is still routed through `onFallback`. WR-02 and WR-05 verified closed |
| SC-4 | SL-1210-style SVG turntable session page, tonearm walks picks, running order, liner notes, phone sticky bar, no audio, Listen links out | VERIFIED | Gap closed. `components/deck/MobileBar.tsx:134-145` renders a 44px `<a href={listen.href} target="_blank" rel="noopener noreferrer" aria-label=...>` fed only by `track.listen` (`DeckClient.tsx:388`), which is the `listenLink()` output built in `app/sessions/[sessionNumber]/page.tsx:152` (numeric Apple id or https YouTube host only). The bar is `hidden` and switches to `grid` under `@container (max-width 641px)` (confirmed in compiled CSS `@container not (min-width:641px){.@max-[641px]:grid{display:grid}}`), and `DeckClient`'s wrapper is the `@container`. Behavioural check on the production build: all 33 prerendered `/sessions/N.html` contain the bar and its Listen anchor (Apple link for sessions 1 and 32, YouTube link for session 33's YouTube-only pick). Grid is six columns with a link, five without. No `Audio`/MusicKit playback anywhere. WR-06 closed: `notFound()` on an empty track list (page.tsx:159-163) |
| SC-5 | Crate to deck: ritual gatefold waits for a click then disc morphs to platter; snappy about 1.2s; reduced cross-fade | VERIFIED (morph and feel routed to human) | The previously unexercised invariants now have tests that run and pass. `lib/flight-lifecycle.ts` is a pure id-bound abandon timer: `begin("ritual")` arms nothing, snappy/reduced arm one timer, `navigationStarted` re-arms only the current id, `end(id)` clears the timer, and a stale callback is a no-op (`if (currentId !== id) return`). `lib/flight-lifecycle.test.ts` drives a fake clock over ritual wait, abandon, re-arm, cancel, dispose and the WR-01 A-then-B race. `lib/transition-mode.ts` holds the single timing table (`RITUAL_MS` travel 650, open 900, rise 550, scrim 650, flight 700, cue 1100; snappy x0.6; reduced 200ms fade); `lib/transition-mode.test.ts` asserts snappy click-to-needle-down is within 1000-1500ms (computes 1470ms) and reduced is 200ms. Wiring checked in source: `CrateView` creates the lifecycle (`createFlightLifecycle`, lines 136-148) and routes `cancelRitual` through `end(id)`; `FlightOverlay`, `Gatefold` and `DeckClient` read `transitionTimings`; the duplicate FlightOverlay timer is gone. Not exercisable without a browser: the view-transition morph and motion feel, listed under human verification |
| SC-6 | /analytics staff-picks shelf: card per person, radar vs dashed average, head-to-heads + wildcard bin with `lib/similarity.ts` stats unchanged, year shelf, trivia wall | VERIFIED (regression check) | `app/analytics/page.tsx` unchanged in structure; now uses `decadeAxis(...)` (WR-04). `lib/staff-card.test.ts`, `lib/similarity.test.ts` pass. Axis with today's data is 1940s-2020s (data min 1940, max 2026) so rendered stats are unchanged |

**Score:** 6/6 truths verified (0 behavior-unverified). The only automated-unverifiable residue is the browser-only motion, tracked as human items.

### Gap-closure plans (05-15..05-19) must-haves, independently checked

| Plan | Claim | Verified |
|------|-------|----------|
| 05-15 | Listen link in MobileBar; `notFound()` for empty session; deck artwork allow-list | Yes, code read plus prerendered HTML for all 33 sessions; `page.tsx` gates `artworkUrl` through `isAppleArtworkTemplate` |
| 05-16 | No outline reset on four primitives; regression guard test | Yes, grep, compiled CSS and `lib/focus-ring.test.ts` (passes) |
| 05-17 | id-bound lifecycle, one timing table, keyed crate | Yes, source read plus `flight-lifecycle.test.ts` and `transition-mode.test.ts` pass; `key={crateKey}` present |
| 05-18 | Read-time allow-list in `buildSleeveSession`; LIFO disposer wired into `buildScene` failure path | Yes, `createDisposer` used at crate-scene.ts:184, `lib/disposer.test.ts` passes |
| 05-19 | Guarded import body (400s), `no-store` token route with fixed error, data-driven decade axis, Info items recorded | Yes, `app/api/import/route.ts` reads text after the 401/403 gates and calls `parseImportBody`; `apple-token/route.ts` sets `Cache-Control: no-store` and returns fixed `"Token generation failed"`; `import-body.test.ts` and `staff-card.test.ts` pass; `deferred-items.md` records IN-01/03/04/05 |

### Required Artifacts

| Artifact | Status | Details |
|----------|--------|---------|
| `components/deck/MobileBar.tsx` | VERIFIED | Exists, substantive, wired (`DeckClient.tsx:382-388`), data flows from server-validated `listenLink()` |
| `components/ui/{button,input,select,toggle}.tsx` | VERIFIED | No outline reset; used by header, archive and analytics controls |
| `lib/flight-lifecycle.ts` / `.test.ts` | VERIFIED | Imported by `CrateView`; test passes |
| `lib/transition-mode.ts` timing table | VERIFIED | Read by FlightOverlay, Gatefold, DeckClient |
| `lib/disposer.ts` / `.test.ts` | VERIFIED | Imported by `crate-scene.ts` |
| `lib/import-body.ts` | VERIFIED | Imported by `app/api/import/route.ts` |
| `lib/staff-card.ts` `decadeAxis` | VERIFIED | Imported by `app/analytics/page.tsx` |
| `lib/focus-ring.test.ts` | VERIFIED | Passes |

### Key Link Verification

| From | To | Via | Status |
|------|----|-----|--------|
| DeckClient | MobileBar | `listen={track.listen}` | WIRED |
| session page | `listenLink()` / `isAppleArtworkTemplate` | DeckTrack construction | WIRED |
| CrateView | flight-lifecycle | `createFlightLifecycle`, `begin`, `navigationStarted`, `end` | WIRED |
| FlightOverlay / Gatefold / DeckClient | transition-mode | `transitionTimings` | WIRED |
| ArchiveClient | CrateView | `key={crateKey}` | WIRED |
| crate-scene | disposer | `createDisposer` | WIRED |
| import route | import-body | `parseImportBody` | WIRED |
| analytics page | staff-card | `decadeAxis` | WIRED |
| components/ui/* | global `:focus-visible` | no cancelling utility | WIRED (compiled CSS confirmed) |

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real data | Status |
|----------|------|--------|-----------|--------|
| MobileBar Listen link | `track.listen` | `listenLink({appleId, youtubeUrl})` from DB rows | Yes: Apple song ids and a YouTube URL appear in prerendered HTML | FLOWING |
| Sleeves / deck cover | `artworkUrl` | DB `tracks.artwork_url` through allow-list | Yes: 489/501 pass | FLOWING |
| Analytics decade strips | `decadeAxis(wallRows.map(releaseYear))` | `getWallRows` | Yes: 1940-2026 | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| All lib tests | `for f in lib/*.test.ts; do npx tsx $f; done` | 28 files, 0 failures | PASS |
| Typecheck | `npx tsc --noEmit` | exit 0 | PASS |
| Scoped lint | `npx biome check app components lib scripts db types` | 137 files, no issues | PASS |
| Production build | `DATABASE_URL=file:data/archive.db BETTER_AUTH_SECRET=local-build-check npm run build` | exit 0, 44 static pages, 33 session paths | PASS |
| Listen link in phone bar | grep built `.next/server/app/sessions/*.html` for the bar and `aria-label="Listen on ..."` anchor with `rel="noopener noreferrer"` | present in all 33 | PASS |
| Focus rule survives build | grep compiled CSS | `:focus-visible{outline:2px solid var(--ring);outline-offset:2px}` present; zero `outline-none` in prerendered session/analytics/sessions HTML | PASS |
| Stale-timer race | `lib/flight-lifecycle.test.ts` (A ended, B started, A's timer fires: B not abandoned) | passes | PASS |
| Data bounds | `sqlite3 data/archive.db` min/max `release_year` | 1940 / 2026, none below 1900 | PASS |

### Probe Execution

No probes declared. Step 7c: SKIPPED.

### Requirements Coverage

`REQUIREMENTS.md` has no Phase 5 entries and ROADMAP lists `Requirements: TBD` for Phase 5. The plans declare success-criterion and review-finding IDs (SC-1..SC-6, CR-01, CR-02, WR-01..WR-07, IN-02), which are not REQUIREMENTS.md entries. No orphaned REQUIREMENTS.md IDs map to this phase.

| ID | Source Plans | Status | Evidence |
|----|-------------|--------|----------|
| SC-1 | 05-01, 05-04, 05-07, 05-16 | SATISFIED | See truth SC-1 |
| SC-2 | 05-02, 05-03, 05-18 | SATISFIED | See truth SC-2 |
| SC-3 | 05-05, 05-06, 05-07, 05-18 | SATISFIED | See truth SC-3 |
| SC-4 | 05-08, 05-09, 05-15 | SATISFIED | See truth SC-4 |
| SC-5 | 05-10, 05-11, 05-17 | SATISFIED (morph/feel needs human) | See truth SC-5 |
| SC-6 | 05-12, 05-13, 05-14, 05-19 | SATISFIED | See truth SC-6 |
| CR-01, CR-02, WR-01..WR-07, IN-02 | 05-15..05-19 | CLOSED | `05-REVIEW.md` resolution table, spot-confirmed in code above |

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `lib/staff-card.ts` | 95-112 | `decadeAxis` has no lower sanity floor (review WR-08) | Warning (advisory, latent) | No effect on current data; one bad `release_year` would stretch every staff card strip |
| `components/deck/MobileBar.tsx` | 49-53 | Six-column grid may squeeze the title at 320-360px (review IN-07) | Info | Device check |
| `components/crate/crate-scene.ts` | 188, 692 | `Disposer.run()` errors discarded (IN-08) | Info | Diagnosability only |
| `components/analytics/StaffCard.tsx` | 112-116 | Tick label ambiguity below 1900 (IN-06) | Info | Latent |

No unreferenced TBD/FIXME/XXX debt markers in `app`, `components` or `lib` (the only hits are the product text "DATE TBD" in `lib/sleeve-layout.ts` and its test). `npm run lint` failing on sketch artefacts remains pre-existing and out of scope.

### Human Verification Required

Eight items, listed in frontmatter: the real-browser crate-to-deck transition (Chrome, Safari, Firefox), phone-width deck and Listen link on a real device, keyboard focus ring in both themes, day/night and 375px visual pass, crate feel on devices, deck interaction feel, VoiceOver, and the analytics wall visual check. None is counted as a failure.

### Gaps Summary

No automated gaps remain. Both gaps from the first report (SC-4 phone Listen link, cross-cutting focus indicator) are closed and confirmed against the production build; SC-5's behaviour-unverified state is resolved by tests of the lifecycle and timing seams. The advisory WR-08 (decadeAxis lower floor) is latent against current data and recommended before the data can ever gain a malformed year, but does not block the phase goal. The phase is complete pending the human checks above.

---

_Verified: 2026-12-09_
_Verifier: Claude (gsd-verifier)_
