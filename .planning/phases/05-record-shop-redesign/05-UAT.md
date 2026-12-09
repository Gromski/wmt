---
status: complete
phase: 05-record-shop-redesign
source: [05-VERIFICATION.md]
started: 2026-12-09T10:27:33.635Z
updated: 2026-12-09T17:07:11.156Z
---

## Current Test

[testing complete]

## Tests

### 1. Crate-to-deck transition in a real browser (Chrome, Safari, Firefox)
expected: Open a never-opened record: the gatefold waits for a click, Esc returns the sleeve and does not mark the session opened, continuing morphs the disc onto the platter. Re-opening the same record flies in roughly 1.2s. With prefers-reduced-motion it is a 200ms cross-fade. Opening record A on a stalled route then record B never tears B down. Where document.startViewTransition is absent the fallback path still lands.
result: pass

### 2. Phone-width session page on a real device (and 320-360px container)
expected: The sticky bar shows previous, spin/pause, next and a 44px Listen arrow; tapping it opens Apple Music or YouTube in a new tab; the title column stays legible at 320-360px (review IN-07 suspects it is squeezed).
result: pass

### 3. Keyboard focus ring across routes in day and night themes
expected: Tab through the header (Sign in/out, theme toggle), /sessions (view toggle, search, Open this record, Put it back) and /analytics (Show chips, head-to-head selects): a 2px ring-coloured outline with 2px offset is visible on each, in both themes.
result: issue
reported: "Tabbing seems to cyel through search, crate and then two other options that I can't disern"
severity: major

### 4. Day and night themes, 375px, every route
expected: Paper-and-ink day and night variants render legibly; spot colours and year colours distinct; no horizontal overflow at 375px.
result: pass

### 5. 3D crate feel on real devices
expected: Wheel/drag/swipe flick, pull-up, year chips, Latest, tracklist panel, 20 route round-trips with no WebGL leaks; no-WebGL falls back to the shelf with the notice.
result: pass

### 6. Deck interaction feel
expected: Clicking rows walks the tonearm and swaps the centre label; Spin steps every 4s and stops at the last pick; 1.1s arm ease; reduced motion seats the record not spinning.
result: pass

### 7. VoiceOver pass on crate, gatefold dialog and deck
expected: Record crates group announces selection and pulled state; gatefold is a focus-trapped dialog; Current pick and NOW SPINNING wording.
result: skipped
reason: "VO is not required"

### 8. Analytics wall visual check
expected: Radars share one scale against the dashed shop average; head-to-head, wildcard bin, year shelf and trivia stickers lay out and the Show filter narrows them in both themes.
result: pass

### 9. Pulled record framing on desktop
expected: On desktop, clicking a record pulls it up fully visible inside the crate canvas: the sleeve does not run under or get clipped by the tracklist side panel, and the caption card does not overlap the pulled sleeve or crates.
result: issue
reported: "Before moving on, this is the screengrab from the desktop when the record is clicked. the overlap should be removed [screenshot: Screenshot 2026-12-09 at 14.55.06.png — /sessions?view=crate at ~1920px desktop, record WMT 029 pulled; the pulled sleeve extends past the canvas's right edge and is cut off under the tracklist side panel; the bottom-left caption card also overlaps the crates]"
severity: cosmetic

### 10. Re-test UAT test 3: keyboard focus ring across routes (day and night themes)
expected: Tab through the header (Sign in/out, theme toggle), /sessions (view toggle, search, the 3D crate, crate arrows, year chips, Latest, Open this record, Put it back) and /analytics (Show chips, head-to-head selects, each taste-shape radar): a 2px ring-coloured outline with 2px offset is visible on each, in both themes. In Safari, links and buttons are only tab stops with Settings > Advanced > 'Press Tab to highlight each item' on (or Option-Tab): that is a browser setting, not an app defect; the crate frame and radars show their outline by default
result: skipped
reason: "Deferred follow-up: Tabbing takes you from search to crate to the box surrounding the crates to the address bar and back. Defer this for now, it's not vital"

### 11. Re-test UAT test 9: pulled record framing on desktop
expected: On the roughly 1920px desktop window, click a record (e.g. WMT 029): the whole sleeve sits left of the tracklist panel and below the crate navigation, nothing runs under the panel, and the bottom-left caption card is gone until Put it back (then it returns). Restart the :3000 production server first so it serves the current .next
result: pass

## Summary

total: 11
passed: 7
issues: 2
pending: 0
skipped: 2
blocked: 0

## Deferred Follow-Ups

- test: 10
  idea: "Tabbing takes you from search to crate to the box surrounding the crates to the address bar and back. Defer this for now, it's not vital"
  deferred_at: 2026-12-09

## Gaps

- gap_id: G-05-3
  truth: "Tab through the header (Sign in/out, theme toggle), /sessions (view toggle, search, Open this record, Put it back) and /analytics (Show chips, head-to-head selects): a 2px ring-coloured outline with 2px offset is visible on each, in both themes."
  status: resolved
  resolved_by: 05-20-PLAN.md
  resolved_at: 2026-12-09
  reason: "User reported: Tabbing seems to cyel through search, crate and then two other options that I can't disern"
  severity: major
  test: 3
  root_cause: "Crate <canvas> (tabIndex=0) replaces the global outline with focus-visible:outline-none + ring-3 ring-ring/50 box-shadow, painted outside its box; the canvas fills an overflow-hidden container so the ring is fully clipped (invisible stop). Under Safari defaults only text fields and explicit tabindex elements are tab stops, so the in-page cycle is search -> Crate radio -> canvas -> leave page. CHIP (year chips/arrows) and skip link also suppress the outline in favour of a faint 50% ring; /analytics recharts-surface SVGs are tab stops with outline-hidden and no indicator. lib/focus-ring.test.ts accepts any focus-visible:ring- and ignores outline-hidden."
  artifacts:
    - path: "components/crate/CrateView.tsx"
      issue: "canvas (line ~354) uses focus-visible:outline-none + ring-3 ring-ring/50; container (line ~335) is overflow-hidden so the ring is clipped"
    - path: "components/crate/CrateChrome.tsx"
      issue: "CHIP (line ~21) uses outline-none + faint ring-3 ring/50; skip link (line ~68) uses focus:outline-none"
    - path: "components/ui/chart.tsx"
      issue: "[&_.recharts-surface]:outline-hidden leaves focusable radar SVGs with no focus indicator"
    - path: "lib/focus-ring.test.ts"
      issue: "gate accepts any focus-visible:ring- and does not flag outline-hidden"
  missing:
    - "Canvas focus indicator that survives the overflow-hidden clip (inset ring / negative outline offset, or ring on container via has-[canvas:focus-visible]) at full 2px var(--ring) strength"
    - "CHIP and skip link use the global 2px outline instead of outline-none + 50% ring"
    - "Override outline-hidden on .recharts-surface with a visible (inset) indicator"
    - "Extend focus-ring.test.ts to flag outline-hidden and faint/clipped replacements"
    - "Note: header/chip/panel stops in Safari need 'Press Tab to highlight each item' (browser setting, not app defect)"
  debug_session: .planning/debug/focus-ring-invisible-tab-stops.md

- gap_id: G-05-9
  truth: "On desktop, clicking a record pulls it up fully visible inside the crate canvas: the sleeve does not run under or get clipped by the tracklist side panel, and the caption card does not overlap the pulled sleeve or crates."
  status: resolved
  resolved_by: 05-21-PLAN.md
  resolved_at: 2026-12-09
  reason: "User reported: Before moving on, this is the screengrab from the desktop when the record is clicked. the overlap should be removed [screenshot: Screenshot 2026-12-09 at 14.55.06.png — /sessions?view=crate at ~1920px desktop, record WMT 029 pulled; the pulled sleeve extends past the canvas's right edge and is cut off under the tracklist side panel; the bottom-left caption card also overlaps the crates]"
  severity: cosmetic
  test: 9
  root_cause: "crate-scene.ts tick() frames camera/pulled sleeve for the full canvas rect (centred at W/2, no setViewOffset/insets), but TracklistPanel is an absolute z-10 overlay (right-0, w-[min(380px,88%)]) that does not narrow the canvas. Sleeve half-width scales with canvas height (CrateView.tsx:336 min(72vh,100svh-220px)), so on viewports taller than ~810px the sleeve runs ~50-75px under the panel. Pulling also tilts the camera (y+0.5, lookAt y+1.0), dropping the crates ~17% of H into the bottom-left caption card (CrateChrome.tsx:130). Side effect: at 1024x768 the Latest chip ends up under the panel."
  artifacts:
    - path: "components/crate/crate-scene.ts"
      issue: "tick()/resize() camera framing ignores the panel and caption-card overlays"
    - path: "components/crate/TracklistPanel.tsx"
      issue: "absolute overlay (line ~38) occludes the right ~380px of the canvas without informing the scene"
    - path: "components/crate/CrateChrome.tsx"
      issue: "caption card (line ~130) overlays the crates once the pulled-state camera tilt drops them; nav z-10 also loses to panel at narrow widths"
    - path: "components/crate/CrateView.tsx"
      issue: "canvas height formula (line ~336); createCrateScene call (~291-310) is where occlusion insets would be wired"
  missing:
    - "Frame the pulled scene to the free rect (left of the panel), e.g. camera.setViewOffset eased by pullT plus a fit factor so the sleeve fits W-panelW"
    - "Caption card no longer overlaps crates/sleeve when pulled (stow it while pulled, move out of canvas, or reserve a bottom inset)"
    - "Pure lib/ function + unit test asserting sleeve rect inside free rect over a W x H grid"
    - "Must run after 05-20 (both touch CrateView.tsx/CrateChrome.tsx); keep CrateView's single overflow-hidden frame line intact for 05-20 guard (d)"
  debug_session: .planning/debug/pulled-record-overlaps-tracklist-panel.md
