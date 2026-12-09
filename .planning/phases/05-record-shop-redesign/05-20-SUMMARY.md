---
phase: 05-record-shop-redesign
plan: "20"
subsystem: ui
tags: [accessibility, focus-visible, wcag-2.4.7, crate, recharts, regression-test]
status: complete
gap_closure: true
gap_ids: [G-05-3]

requires:
  - phase: 05-record-shop-redesign
    provides: global :focus-visible outline (05-16), 3D crate and analytics radars
provides:
  - Crate frame draws the canvas focus outline via has-[canvas:focus-visible]
  - Crate chips, arrow buttons, Latest and skip link on the global outline (no faint ring)
  - Crate navigation padded (-m-1 p-1) so chip outlines survive its scroller at 375px
  - ChartContainer without Recharts outline resets, so radar svgs show the outline
  - lib/focus-ring.test.ts guard: every outline reset form, focus rings, two clip sites
affects: [05-VERIFICATION, 05-UAT Test 3 re-test]

actuals:
  tokens: 2900
  tasks: 3
  commits: 3
plan_head_before: 8a00da75c3e2c33a73aae2c259528be1fd2c56f0
commits: 3
plan_head_after: ea3452830971a4437e4563ef7ef362ff91f862d4

tech-stack:
  added: []
  patterns:
    - "A clipped child's focus outline is drawn by its overflow-hidden parent via has-[child:focus-visible]:outline-*"
    - "Token-level outline-reset allowlist with a reason per entry; no ring exemption"

key-files:
  created: []
  modified:
    - lib/focus-ring.test.ts
    - components/crate/CrateView.tsx
    - components/crate/CrateChrome.tsx
    - components/ui/chart.tsx

key-decisions:
  - "The crate frame, not the canvas, draws the canvas focus indicator: the canvas fills an overflow-hidden frame so anything on or outside its own box is clipped"
  - "Outline resets are allowlisted per token, per file, with a needle and a reason; only Gatefold's tabIndex -1 layer and SelectItem's arrow-key highlight remain"

requirements-completed: [SC-1, SC-3, SC-6, CR-01]

coverage:
  - id: D1
    description: "Tabbing to the 3D crate on /sessions draws a 2px ring-coloured outline 2px outside the crate frame, day and night, Chromium and WebKit"
    requirement: "SC-1"
    verification:
      - kind: e2e
        ref: "scratchpad focus-visible-check.mjs crate (4 PASS)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Crate arrow buttons, year chips, Latest and the skip link show the global 2px outline; chip outline not clipped at 375px"
    requirement: "SC-3"
    verification:
      - kind: e2e
        ref: "scratchpad focus-visible-check.mjs chrome (9 PASS)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Tabbing onto each taste-shape radar on /analytics shows the 2px outline"
    requirement: "SC-6"
    verification:
      - kind: e2e
        ref: "scratchpad focus-visible-check.mjs analytics (4 PASS)"
        status: pass
    human_judgment: false
  - id: D4
    description: "lib/focus-ring.test.ts fails on any outline reset outside the allowlist, any focus ring, and a lost clip-site class"
    requirement: "CR-01"
    verification:
      - kind: unit
        ref: "npx tsx lib/focus-ring.test.ts"
        status: pass
    human_judgment: false
---

# Phase 5 Plan 20: Focus outline on crate, chips and radars Summary

Closed UAT gap G-05-3: the 3D crate frame, crate chips/skip link and the /analytics radar svgs now all show the global 2px `--ring` outline, and `lib/focus-ring.test.ts` pins every reset form, focus ring and the two known clip sites.

- Start/end: executed 2026-12-09 (single dispatch), 3 tasks, 4 files modified.
- Commits: 9961f58 (Task 1), 18f70c8 (Task 2), ea34528 (Task 3).

## Accomplishments

1. **Crate canvas (Task 1, tracer).** The canvas lost its three focus utilities (clipped box-shadow ring). The `overflow-hidden` frame now carries `has-[canvas:focus-visible]:outline-solid / outline-2 / outline-offset-2 / outline-ring`, so the outline is drawn outside the frame's border where nothing clips it.
2. **Crate chrome (Task 2).** CHIP (arrow buttons, year chips, Latest) and the skip link dropped their resets and faint `ring-ring/50`; the global outline applies. The crate navigation gained `-m-1 p-1` so the 2px outline at 2px offset is not clipped by `overflow-x-auto` below `sm`.
3. **Radars (Task 3).** ChartContainer dropped its three Recharts `outline-hidden` resets, so the focusable radar svg shows the global outline.
4. **Guard test.** Check (c) is token-based (`outline-none` / `outline-hidden`, any variant prefix) with a two-entry allowlist (Gatefold dialog layer, SelectItem). New (d) clip sites (crate canvas/frame, crate nav padding) and (e) no `focus:`/`focus-visible:` ring utilities. Checks (a) and (b) are unchanged and pass.

## TDD evidence

Task 1 RED (before the CrateView edit):
```
AssertionError: components/crate/CrateView.tsx:354 canvas token "focus-visible:outline-none": the crate canvas fills an overflow-hidden frame, so an indicator on or outside its box is clipped; the frame draws it
```
Task 1 GREEN: `focus-ring.test.ts: all assertions passed`.

Task 2 RED (before the CrateChrome edit):
```
AssertionError: outline reset outside the allowlist: components/crate/CrateChrome.tsx:21 outline-none, components/crate/CrateChrome.tsx:68 focus:outline-none
```
Task 2 GREEN: `focus-ring.test.ts: all assertions passed`. Additionally the `chrome` probe was run against the pre-edit build and failed 9/9 (`outlineStyle=none`), then passed 9/9 after.

Task 3 RED (before the chart.tsx edit):
```
AssertionError: outline reset outside the allowlist: components/ui/chart.tsx:68 [&_.recharts-layer]:outline-hidden, components/ui/chart.tsx:68 [&_.recharts-sector]:outline-hidden, components/ui/chart.tsx:68 [&_.recharts-surface]:outline-hidden
```
Task 3 GREEN: all 28 `lib/*.test.ts` pass; tsc and scoped biome exit 0; build exits 0.

## Browser check (scratchpad only, not committed)

Final `node $SCRATCH/focus-visible-check.mjs all` output (Playwright 1.65.2 from the npx cache, Chromium headless-shell 1255 with swiftshader, WebKit 2388):
```
PASS crate chromium light
PASS crate chromium dark
PASS crate webkit light
PASS crate webkit dark
PASS chrome 1280x900 light skip-link
PASS chrome 1280x900 light nav-button
PASS chrome 1280x900 light year-chip
PASS chrome 1280x900 dark skip-link
PASS chrome 1280x900 dark nav-button
PASS chrome 1280x900 dark year-chip
PASS chrome 375x812 light skip-link
PASS chrome 375x812 light nav-button
PASS chrome 375x812 light year-chip
PASS analytics chromium light
PASS analytics chromium dark
PASS analytics webkit light
PASS analytics webkit dark
focus-visible-check: 17 passed, 0 failed
```
The script lives at `/private/tmp/claude-501/s/480204986455/scratchpad/focus-visible-check.mjs`. It served its own `next start` on 127.0.0.1:3100 and killed it afterwards.

## Deviations from Plan

None - plan executed exactly as written. One execution-order note: the probe script was written once with all four modes during Task 1 (the plan adds modes per task); each mode was run at the task the plan assigns it.

## Operational note: the :3000 server must be restarted

Every build in this plan replaced `.next` underneath the user's production `next start` on 0.0.0.0:3000 (not stopped or restarted by this plan). It can serve broken chunk references until restarted; restart it to serve the new `.next`.

## Re-test note for UAT Test 3 (Safari)

In Safari's default setup, Tab only reaches text fields and elements with an explicit tabindex. The crate frame and radars show the outline by default; reaching links and buttons (header, chips, Latest, Open this record, Put it back) needs Settings > Advanced > "Press Tab to highlight each item", or Option-Tab. That is a browser setting, not an app defect, and this plan writes no code for it. Re-test with `/gsd-verify-work 05`.

## Known Stubs

None.

## Threat Flags

None. T-05-45 mitigated (probe bound to 127.0.0.1:3100, killed in `finally`/SIGINT, never committed); T-05-SC: no packages installed, package.json unchanged.

## Self-Check: PASSED

- lib/focus-ring.test.ts, components/crate/CrateView.tsx, components/crate/CrateChrome.tsx, components/ui/chart.tsx exist and are modified in commits 9961f58, 18f70c8, ea34528.
- Acceptance greps: `has-[canvas:focus-visible]:outline-ring` in CrateView = 1; `ring-ring/50` in crate files = 0; `z-10 -m-1 p-1 flex` = 1; `focus:shadow-chip"` = 1; `outline-hidden` in chart.tsx = 0 and select.tsx = 1; built CSS `canvas:focus-visible` count = 1.
