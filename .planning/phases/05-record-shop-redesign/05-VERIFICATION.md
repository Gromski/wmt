---
phase: 05-record-shop-redesign
verified: 2026-12-08T19:00:00Z
status: gaps_found
score: 4/6 must-haves verified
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
  - "app/analytics/page.tsx"
  - "app/globals.css"
  - "app/layout.tsx"
  - "components/crate/crate-scene.ts"
  - "components/deck/DeckClient.tsx"
  - "components/deck/MobileBar.tsx"
  - "components/deck/NowPlaying.tsx"
  - "components/sleeve/sleeve-cache.ts"
  - "components/transition/FlightOverlay.tsx"
  - "components/transition/Gatefold.tsx"
  - "components/ui/button.tsx"
  - "lib/similarity.ts"
covered_digest: "v4:sha256:830db48f6e3e16882d46d5e382344e8fbc813970bda78bb225ea1da9edb171f7"
behavior_unverified: 1
overrides_applied: 0
gaps:
  - truth: "SC-4: A session page puts the record on an SL-1210-style SVG turntable ... phones get a sticky now-playing bar; stepping through picks never plays audio, and Listen links out"
    status: partial
    reason: "On phone widths (container < 641px) the only Listen link is hidden and the replacement MobileBar has no Listen link, so no outbound link exists anywhere on the deck. Review finding CR-02, confirmed in code. The sketch's mobile bar grid (44px 1fr auto auto auto) also omitted it, so this is a design miss carried into the build, but SC-4 states Listen links out and the project's only audio path is the link-out."
    artifacts:
      - path: "components/deck/NowPlaying.tsx"
        issue: "Controls and the validated Listen <a> sit in a div with @max-[641px]:hidden (lines ~118-130)"
      - path: "components/deck/MobileBar.tsx"
        issue: "Renders previous, spin/pause, next only; takes no listen prop"
      - path: "components/deck/RunningOrder.tsx"
        issue: "Rows only call onSelect, no outbound link"
    missing:
      - "Pass track.listen into MobileBar and render a 44px link-out (listenLink() output only, rel=noopener noreferrer) with a grid column for it"
  - truth: "Cross-cutting (UI-SPEC 2px focus rule, SC-1 'throughout'): every interactive control shows a keyboard focus indicator"
    status: failed
    reason: "Review finding CR-01, confirmed by cascade. components/ui/button.tsx, input.tsx, select.tsx and toggle.tsx lost their focus-visible ring and still carry the Tailwind v4 outline-none utility (utilities layer). The global ':focus-visible { outline: 2px solid var(--ring) }' is in @layer base (app/globals.css:194), which loses to the later utilities layer. Header Sign in/out, theme toggle, Open this record, Put it back, view toggle, Show chips, head-to-head selects and the search box show no focus indicator. WCAG 2.4.7 regression introduced in this phase."
    artifacts:
      - path: "components/ui/button.tsx"
        issue: "outline-none in base classes, no focus-visible replacement"
      - path: "components/ui/input.tsx"
        issue: "same"
      - path: "components/ui/select.tsx"
        issue: "same"
      - path: "components/ui/toggle.tsx"
        issue: "same (toggle-group inherits)"
    missing:
      - "Drop outline-none from the four primitives, or add focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
behavior_unverified_items:
  - truth: "SC-5: crate-to-deck transition (ritual gatefold waits for a click then morphs the disc to the platter; snappy about 1.2s; reduced-motion cross-fade)"
    test: "In a real browser, open a never-opened record (ritual), cancel with Esc, open again, continue, then open the same record again (snappy); repeat with prefers-reduced-motion; also open record A, wait past 5s with a stalled route, then open record B"
    expected: "Ritual waits indefinitely and cancelled ritual does not mark the session opened; snappy lands in roughly 1.2s; reduced is a 200ms cross-fade; a stale abandon timer from flight A never tears down flight B (review WR-01)"
    why_human: "Mode selection (lib/transition-mode.ts) is unit-tested and the Gatefold/FlightOverlay/FlightDisc wiring exists, but timing, view-transition morph, cancel and timer-race invariants have no automated test. WR-01 shows a real stale-timer defect on this path."
human_verification:
  - test: "Day and night themes, 375px, tab focus across every route"
    expected: "Paper-and-ink day and night variants render legibly; spot colours and year colours distinct; no horizontal overflow at 375px. Tab focus will visibly fail on Button/Input/Select/Toggle until CR-01 is fixed."
    why_human: "Visual judgement; plans 05-01, 05-03, 05-04, 05-07 recorded human_judgment coverage"
  - test: "3D crate feel on real devices"
    expected: "Wheel/drag/swipe flick, pull-up, year chips, Latest, tracklist panel, 20 route round-trips with no WebGL leaks; no-WebGL falls back to the shelf with the notice"
    why_human: "Motion feel, real-device touch, WebGL behaviour (05-05, 05-06 human_judgment)"
  - test: "Deck interaction feel"
    expected: "Clicking rows walks the tonearm and swaps the centre label; Spin steps every 4s and stops at the last pick; 1.1s arm ease; reduced motion seats the record not spinning; sticky bar on a real phone"
    why_human: "Motion feel and device behaviour (05-08, 05-09 human_judgment)"
  - test: "Gatefold and flight transition on Safari and Firefox"
    expected: "View-transition morph lands the disc on the platter; fallback timer path works where document.startViewTransition is absent"
    why_human: "Browser-specific API behaviour (05-10, 05-11)"
  - test: "VoiceOver pass on crate, gatefold dialog and deck"
    expected: "Record crates group announces selection and pulled state; gatefold is a focus-trapped dialog; Current pick and NOW SPINNING wording"
    why_human: "Screen reader output (05-06, 05-11)"
  - test: "Analytics wall visual check"
    expected: "Radars share one scale against the dashed shop average; head-to-head, wildcard bin, year shelf and trivia stickers lay out and the Show filter narrows them in both themes"
    why_human: "Layout and visual judgement (05-12, 05-13, 05-14 human_judgment)"
---

# Phase 5: Record-shop redesign Verification Report

**Phase Goal:** Replace the generic dashboard look with the record-shop identity validated in sketches 001-006. Every session becomes a release with its own sleeve; the archive becomes a crate you dig through; opening a session puts the record on a turntable; analytics becomes the shop's staff-picks wall.
**Verified:** 2026-12-08
**Status:** gaps_found
**Re-verification:** No, initial verification

## Goal Achievement

The redesign is substantively built and wired end to end; four of six success criteria are fully evidenced in code, SC-5 is present and wired but its motion behaviour is unexercised, and SC-4 has one real defect (no Listen link on phones). A separate WCAG regression (no focus indicator on shared primitives) also ships. Both are small, targeted fixes.

### Observable Truths (ROADMAP success criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| SC-1 | Record-shop theme throughout: paper-and-ink day/night, spot colour per contributor, colour per year, four fonts each for a job, square printed panels with offset shadows | VERIFIED | `app/globals.css` holds `:root`/`.dark` token sets with `--paper`, `--ink`, `--ink-mw/jg/js/it` (day #c23a25, #2747b0, #e3a512, #187559; night variants), `--shadow-panel/card/chip/lift` hard offsets, literal 4px radii. `app/layout.tsx` loads Archivo, Archivo Narrow, Fraunces, Space Mono via next/font as CSS variables on `<html>`. `lib/year-colors.ts` + `lib/contributor-colors.ts` exist; `lib/contrast.test.ts` (WCAG lock over globals.css) passes. Caveat: focus indicator regression, see gap 2 |
| SC-2 | Every session has a label-house mosaic sleeve: 16 Apple covers with picker strips, vertical year-colour title spine, footer with catalogue number, pick-order squares, date | VERIFIED | `components/sleeve/sleeve-cache.ts` `paintSleeve`/`drawTiles`: 4x4 tiles via Apple artwork (`artworkUrl(.., ARTWORK_SIZES.mosaic)`), `STRIP` picker-colour bottom strip per tile, rotated title spine (`fitTitle`, 2 lines), footer `session.catalogue`, `pickSquares`, `session.dateLabel`. Data: `data/archive.db` has artwork_url on 489 of 501 tracks, all mzstatic; 12 tracks without art get picker-colour tiles by design (`tileTreatment`). `lib/sleeve-title.test.ts` locks derivation over all 33 real themes; `lib/sleeve-layout.test.ts` passes. Used by SessionCard, SessionTimeline, crate textures, Gatefold, FlightOverlay |
| SC-3 | Sessions index is a three.js dig through three two-year crates, newest first, year dividers, plus a flat accessible fallback list | VERIFIED | `lib/crates.ts` `groupIntoCrates` (two-year crates, newest year then newest session first, dividers; real data gives 2021-22, 2023-24, 2025-26 with 14/11/8 records per 05-05 and `lib/crates.test.ts` passes). `components/crate/crate-scene.ts` builds crates, divider bodies/tabs, record meshes with `getSleeve` textures; three is reached only via `await import("./crate-scene")` in `CrateView.tsx`. `ArchiveClient` defaults `view` to `crate`, falls to grid with notice on failure via `onFallback`; `ShelfView` is the server-rendered Suspense fallback of links; CrateChrome has a skip link and keyboard controls. Latent lifecycle risks (WR-02, WR-05) are warnings, not SC failures |
| SC-4 | Session page on an SL-1210-style SVG turntable: centre label = current pick's cover, tonearm walks the picks, running order grouped by round with prompts and repeats, liner-notes card, phone sticky now-playing bar, never plays audio, Listen links out | FAILED (partial) | Verified: `Deck.tsx` SVG (JSX, no raw HTML) with `<image href=artworkUrl(coverTemplate, hero)>` clipped to the label; `armDegrees(i,n) = 31 + (i/(n-1))*20` in `lib/release.ts`, applied in `DeckClient`; `RunningOrder.tsx` uses `groupRounds` with round headers, per-round prompts, BONUS group, `aria-current`; repeat note links to other sessions; `LinerNotes.tsx` card under the order; `MobileBar.tsx` sticky bar; no `Audio`/`<audio>`/MusicKit anywhere in app or components outside the admin import. FAILED: on phones the Listen link is hidden (`@max-[641px]:hidden` in `NowPlaying.tsx`) and `MobileBar` has no Listen link (CR-02), so Listen does not link out at phone widths. See gap 1 |
| SC-5 | Crate to deck: Ritual (first open) on-page gatefold waits for a click then disc morphs onto platter; Snappy (repeat) about 1.2s; Reduced motion cross-fade | PRESENT_BEHAVIOR_UNVERIFIED | `lib/transition-mode.ts` `chooseMode` (reduced > opened/narrow = snappy > ritual) with hardened `readOpened`/`markOpened`, `lib/transition-mode.test.ts` passes. `CrateView.openRecord` picks the mode and mounts `Gatefold` (ritual, click anywhere or cue button continues, Esc cancels, `setArrival` on continue) or `FlightOverlay` (snappy x0.6 durations: 330ms rise + 420ms flight + 660ms arm cue; reduced: 200ms paper cross-fade). `DeckClient` reads `peekArrival`, `FlightDisc` shares a `disc-{n}` view-transition name, `deck-fade-in` for reduced. No test exercises timing, the view-transition morph or cancel/timer-race invariants. WR-01 (stale abandon timer can kill a later flight) is a confirmed code defect on this path. Routed to human verification |
| SC-6 | /analytics staff-picks shelf: card per person with taste-shape radar vs dashed shop average, shelf-divider head-to-heads and wildcard bin with stats unchanged from lib/similarity.ts, year shelf, trivia sticker wall | VERIFIED | `app/analytics/page.tsx` renders `StaffCard` x4 (with `TasteRadar`, average series `strokeDasharray="4 3"`, shared `max`), `HeadToHead` containing `WildcardBin` (ranked by `divergenceRanking`), `YearShelf`, `TriviaWall`, `ShowFilter`; the six Phase 4 components are removed. `lib/similarity.ts` changed in this phase only by D-18 (0.4 genre + 0.3 era + 0.3 artist `pairBreakdown`), which is the explicitly sanctioned change in 05-CONTEXT D-18; wildcard/divergence maths is untouched and `lib/similarity.test.ts` passes. Interpretation note: "unchanged" holds for the wildcard stats; the pair-overlap formula intentionally changed per D-18 |

**Score:** 4/6 truths verified (1 present, behavior-unverified; 1 failed)

### Requirements Coverage

REQUIREMENTS.md has no Phase 5 entries; ROADMAP lists `Requirements: TBD`. Plans declare phase success-criterion IDs, accounted for below. No orphaned REQUIREMENTS.md IDs map to Phase 5.

| ID | Source Plans | Description | Status | Evidence |
|----|-------------|-------------|--------|----------|
| SC-1 | 05-01, 05-04, 05-07 | Theme throughout | SATISFIED | See truth SC-1 (focus-ring regression tracked as gap 2) |
| SC-2 | 05-02, 05-03 | Mosaic sleeves | SATISFIED | See truth SC-2 |
| SC-3 | 05-05, 05-06, 05-07 | 3D crate dig + fallback | SATISFIED | See truth SC-3 |
| SC-4 | 05-08, 05-09 | Turntable session page | BLOCKED (partial) | Listen link missing on phones (gap 1) |
| SC-5 | 05-10, 05-11 | Crate-to-deck transition | NEEDS HUMAN | Wired and unit-tested at mode level; motion unexercised |
| SC-6 | 05-12, 05-13, 05-14 | Staff-picks analytics | SATISFIED | See truth SC-6 |

### Required Artifacts / Key Links

Spot verification of the headline artifacts (existence, substance, wiring):

| Artifact | Status | Details |
|----------|--------|---------|
| `app/globals.css`, `app/layout.tsx` | VERIFIED | Token layer and four fonts; wired in root layout |
| `lib/artwork.ts`, `tracks.artwork_url`, `data/archive.db` | VERIFIED | 489/501 artwork templates, all mzstatic; write-time allow-list (read-time allow-list missing on deck/crate path, WR-03) |
| `components/sleeve/*`, `lib/sleeve-layout.ts`, `lib/sleeve-title.ts` | VERIFIED | Painter, cache, derivation, tests |
| `components/crate/*`, `lib/crates.ts` | VERIFIED | Dynamic import of crate-scene, fallback routed |
| `components/deck/*`, `lib/release.ts` | VERIFIED with gap | MobileBar not given the Listen link |
| `components/transition/*`, `lib/transition-mode.ts` | WIRED | Behaviour unexercised |
| `components/analytics/*`, `lib/shelf-stats.ts`, `lib/staff-card.ts`, `lib/wall-data.ts` | VERIFIED | Wired into `app/analytics/page.tsx` |

Key links checked: `CrateView -> Gatefold/FlightOverlay` (openRecord), `TracklistPanel -> openRecord`, `Gatefold -> setArrival -> DeckClient.peekArrival`, `DeckClient -> Deck/NowPlaying/RunningOrder/LinerNotes/MobileBar`, `page.tsx -> listenLink()`. All present.

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real data | Status |
|----------|------|--------|-----------|--------|
| Sleeve / crate / grid | `artworkUrl`, picker initials, theme | Drizzle joins in `app/sessions/page.tsx` | Yes (489 real artwork rows) | FLOWING |
| Deck | tracks, repeats, genres, prompts | `app/sessions/[sessionNumber]/page.tsx` DB queries | Yes | FLOWING |
| Analytics wall | wallRows, facts, pairs, ranking | `getAnalyticsData`, `getWallRows` | Yes | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| All 24 `lib/*.test.ts` | `npx tsx lib/<name>.test.ts` each | all exit 0 | PASS |
| Typecheck | `npx tsc --noEmit` | exit 0 | PASS |
| Data completeness | `sqlite3 data/archive.db` track and artwork counts | 501 tracks, 489 artwork, 33 sessions, every session has track rows | PASS |
| Production build | not re-run; orchestrator reports a passing `npm run build` after all 11 waves | n/a | SKIPPED (accepted from orchestrator) |

### Probe Execution

No probes declared by the phase. Step 7c: SKIPPED.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| components/ui/{button,input,select,toggle}.tsx | base class | `outline-none` beats global focus outline | BLOCKER (gap 2) | No keyboard focus indicator on shared controls |
| components/deck/NowPlaying.tsx / MobileBar.tsx | ~118-130 / 40-124 | Listen link only in phone-hidden div | BLOCKER (gap 1) | No link-out on phones |
| components/crate/CrateView.tsx | 126-128, 210-237 | `abandonTimer` not cleared in `abandonFlight`/`cancelRitual` (WR-01) | WARNING | Stale timer can tear down a later flight |
| components/crate/crate-scene.ts | 161-169, 446-453 | Failed `buildScene` leaks sleeve subscriptions/textures (WR-02) | WARNING | Leak per failed retry |
| components/crate/CrateView.tsx + crate-scene.ts | 239-300 / 675-677 | Rebuild on same canvas after `forceContextLoss()` (WR-05) | WARNING | Spurious grid fallback on `sessions` identity change |
| deck/crate/sleeve read path | various | Artwork template not allow-list-validated at read (WR-03) | WARNING | Trust of DB column; no CSP backstop |
| app/analytics/page.tsx | 134-144 | Decade axis floor hard-coded at 1940 (WR-04) | WARNING | Latent: no pre-1940 track in current data (checked) |
| app/sessions/[sessionNumber]/page.tsx, DeckClient.tsx | 132-151 / 225-229 | Empty-track session crashes deck (WR-06) | WARNING | Latent: all 33 sessions currently have 12-16 tracks (checked) |
| app/api/import/route.ts | 22-27 | Unguarded `request.json()` (WR-07) | WARNING | Admin-gated; 500 instead of 400 |
| various | n/a | Info items IN-01..IN-05 | INFO | Cosmetic or defence-in-depth |

No TBD/FIXME/XXX debt markers were searched beyond the reviewed set; the code review did not report any. `npm run lint` failing on sketch artefacts and the STATE.md "v1.0" naming mismatch are pre-existing, not phase regressions (`npx biome check app components lib` is clean per 05-01).

### Weighing the review's criticals

- **CR-02 defeats SC-4** in part: SC-4 states "Listen links out" and names phones explicitly. On phones nothing links out. Recorded as a gap.
- **CR-01 does not defeat a ROADMAP success criterion by its text**, but it is a confirmed, phase-introduced accessibility regression that contradicts the phase's own UI-SPEC 2px focus rule (the author's intended focus indicator is defeated by CSS layer order). Recorded as a blocker-level gap; the fix is a one-line class change on four files.

### Human Verification Required

See `human_verification` in frontmatter: theme and 375px checks, real-device crate touch, deck motion feel, Safari and Firefox view-transition behaviour, VoiceOver, analytics wall visual check. These were recorded as `human_judgment: true` in the plans and are not counted as failures.

### Gaps Summary

Two small, independent gaps block a `passed` verdict:

1. **Listen link on phones (SC-4).** Add `track.listen` to `MobileBar` props and render a 44px external link with a new grid column.
2. **Focus indicator on shared primitives (cross-cutting a11y).** Remove `outline-none` from button/input/select/toggle (or add an explicit `focus-visible:outline-*`).

Recommended also before ship, not blocking: WR-01 (clear `abandonTimer` in `abandonFlight` and `cancelRitual`), WR-06 (`notFound()` for an empty track list), and WR-03 (validate artwork templates at the DB read boundary). WR-04 and WR-06 are latent with current data. Everything else in the review is hardening.

---

_Verified: 2026-12-08_
_Verifier: Claude (gsd-verifier)_
