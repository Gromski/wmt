---
phase: 05-record-shop-redesign
plan: "21"
subsystem: ui
tags: [three-js, crate, camera-framing, setViewOffset, tracklist-panel, regression-test]
status: complete
gap_closure: true
gap_ids: [G-05-9]

requires:
  - phase: 05-record-shop-redesign
    provides: 3D crate scene, tracklist panel, crate-to-deck gatefold (05-04..05-14), focus outline on the crate frame (05-20)
provides:
  - lib/crate-framing.ts, the one pure source of the crate pose numbers and the pulled-record framing
  - A pulled record drawn whole, left of the tracklist panel and below the crate navigation, at every desktop window
  - Caption card stowed (fade, inert, aria-hidden) while a record is pulled
  - lib/crate-framing.test.ts, with three.js r187 goldens, a 336-case fit grid and a source guard on crate-scene.ts
affects: [05-VERIFICATION, 05-UAT Test 9 re-test]

actuals:
  tokens: 6500
  tasks: 2
  commits: 2
plan_head_before: 9bfc1bb310af9e59392eb6b9b7915561d12fda79
commits: 2
plan_head_after: 4a42a3921a0d499f1a4a7f8cdc2309085f0cc0e5

tech-stack:
  added: []
  patterns:
    - "Overlay-aware framing: the camera's projection window (zoom + setViewOffset) eases with pullT toward a pure model's target; camera pose, lean and lift are untouched"
    - "Source guard: a lib test reads crate-scene.ts as text and fails if the pose literals come back"

key-files:
  created:
    - lib/crate-framing.ts
    - lib/crate-framing.test.ts
  modified:
    - components/crate/crate-scene.ts
    - components/crate/CrateView.tsx
    - components/crate/CrateChrome.tsx

key-decisions:
  - "The pulled sleeve is centred in the free span (canvas minus panel, nav and an 8px margin) with a fit zoom of at most 1; at every probed window zoom stays 1 and the shift is half the panel, 190px"
  - "The caption card is stowed while a record is pulled rather than given a bottom inset: an inset would zoom the record to about 0.8-0.87 at 1280x800"
  - "The panel stays an absolute overlay; making it a layout sibling would change the frame classes 05-20's guard pins"

requirements-completed: [SC-3, SC-5]

coverage:
  - id: D1
    description: "A pulled record at 1280x800, 1440x1000, 1920x1080 and 1024x768 (Chromium and WebKit, light and dark) is drawn left of the tracklist panel with at least 4px clear, and below the crate navigation"
    requirement: "SC-3"
    verification:
      - kind: e2e
        ref: "scratchpad pulled-framing-check.mjs all (7 sleeve PASS)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The caption card is opacity 0, inert and aria-hidden while a record is pulled, and back to opacity 1 without inert after Put it back"
    requirement: "SC-3"
    verification:
      - kind: e2e
        ref: "scratchpad pulled-framing-check.mjs all (7 card + 7 putback PASS)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The crate-to-deck gatefold starts within 6px of the drawn sleeve"
    requirement: "SC-5"
    verification:
      - kind: e2e
        ref: "scratchpad pulled-framing-check.mjs all (2 handoff PASS)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Pose numbers and framing come from one pure module; the model matches three r187, the framed sleeve lies inside the free rect over 6 x 7 x 4 x 2 cases, phones keep identity, and crate-scene.ts carries no pose literals"
    requirement: "SC-3"
    verification:
      - kind: unit
        ref: "npx tsx lib/crate-framing.test.ts"
        status: pass
    human_judgment: false
---

# Phase 5 Plan 21: Pulled-record framing beside the tracklist panel Summary

Closed UAT gap G-05-9: the 3D crate now frames a pulled record inside the part of the canvas the tracklist panel and the crate navigation leave free (eased `camera.zoom` + `setViewOffset` from a pure, tested model in `lib/crate-framing.ts`), and the bottom-left caption card steps aside while a record is pulled.

- Duration: about 8 min (single dispatch), 2 tasks, 5 files, 2 commits.
- Commits: 566f42c (Task 1, tracer), 4a42a39 (Task 2).

## Accomplishments

1. **Framing model (Task 1).** `lib/crate-framing.ts` (no imports) holds GAP, SLEEVE, PIVOT, LIFT, CAMERA, `lean`, `fovFor`, `pulledSleeveRect`, `freeRect`, `applyFraming`, `pullFraming` and `easeFraming`. Pose numbers moved out of `crate-scene.ts` unchanged; only the projection window moves.
2. **Scene (Task 1).** `crate-scene.ts` reads the pose from the lib, takes an `occluders` option, and each frame applies `easeFraming(target, pullT)` through `camera.zoom` and `camera.setViewOffset`. The target is recomputed on resize and on each pull. `sleeveRect()` and picking project through the framed camera, so the crate-to-deck flight still starts where the sleeve is drawn.
3. **Wiring (Task 1).** `CrateView.readPulledInsets(container)` reports the aside `offsetWidth` and the crate navigation's bottom edge (60px for one row of chips). The frame and canvas lines are untouched, so 05-20's guard (d) still sees exactly one clipping-class line.
4. **Caption card (Task 2).** The card fades out with the panel's 240ms ease-out (`motion-reduce:transition-none`), and carries `inert` and `aria-hidden` while `state.pulled`. Browsing is unchanged. While pulled, the tracklist panel already shows the catalogue number, date, track count and title; only "N of M in this crate" waits until the record goes back.

## TDD evidence (lib/crate-framing.test.ts)

RED, before the module existed:
```
Error: Cannot find module './crate-framing'
Require stack:
- /Users/markwright/Development/warwick-massive-tunage/lib/crate-framing.test.ts
```
GREEN for the model (blocks a-g passed; block h failed because the scene was not wired yet):
```
AssertionError [ERR_ASSERTION]: crate-scene.ts must import from @/lib/crate-framing
```
GREEN after the scene and CrateView wiring:
```
crate-framing.test.ts: all assertions passed
```
Goldens (a) matched on the first run, so the model and the three r187 re-projection agree to under 0.05px, including the 1068x774 row (329..739) the debug session measured.

## Browser check (scratchpad only, not committed)

Script: `/private/tmp/claude-501/s/480204986455/scratchpad/pulled-framing-check.mjs` (Playwright 1.65.2 from the npx cache; Chromium headless-shell 1255 with swiftshader, WebKit 2388). It serves its own `next start` on 127.0.0.1:3101 and kills it afterwards. Pixel positions come from diffing a canvas screenshot with the overlays hidden against one with the canvas hidden, so only the WebGL draw is measured.

`sleeve` mode:
```
PASS sleeve chromium 1920x1080 light
     L=139 R=549 top=116 panelLeft=688 navBottom=60 pred=[139.4,116.9,548.6]
PASS sleeve chromium 1280x800 light
     L=192 R=496 top=86 panelLeft=688 navBottom=60 pred=[192.7,86.4,495.3]
PASS sleeve webkit 1920x1080 light
     L=139 R=549 top=117 panelLeft=688 navBottom=60 pred=[139.4,116.9,548.6]
pulled-framing-check: 3 passed, 0 failed
```
Pre-edit `all` run (Task 1 build, before the CrateChrome edit): 16 passed, 7 failed. The seven failures were exactly the card lines (`opacity=1 inert=false aria-hidden=null`) at all seven cases; every sleeve, handoff and putback line passed.

Final `all` run (after the CrateChrome edit and a rebuild):
```
PASS card chromium 1280x800 light
PASS sleeve chromium 1280x800 light
     L=192 R=496 top=86 panelLeft=688 navBottom=60 pred=[192.7,86.4,495.3]
PASS putback chromium 1280x800 light
PASS card chromium 1440x1000 light
PASS sleeve chromium 1440x1000 light
     L=154 R=534 top=107 panelLeft=688 navBottom=60 pred=[154.6,108.2,533.4]
PASS putback chromium 1440x1000 light
PASS card chromium 1920x1080 light
PASS sleeve chromium 1920x1080 light
     L=139 R=549 top=116 panelLeft=688 navBottom=60 pred=[139.4,116.9,548.6]
PASS handoff chromium 1920x1080 light
     gatefold left 565.3/565.0 top 423.5/422.6 right 974.7/975.0
PASS putback chromium 1920x1080 light
PASS card chromium 1024x768 light
PASS sleeve chromium 1024x768 light
     L=152 R=440 top=81 panelLeft=592 navBottom=60 pred=[152.1,82.2,439.9]
PASS putback chromium 1024x768 light
PASS card chromium 1920x1080 dark
PASS sleeve chromium 1920x1080 dark
     L=139 R=549 top=115 panelLeft=688 navBottom=60 pred=[139.4,116.9,548.6]
PASS putback chromium 1920x1080 dark
PASS card webkit 1440x1000 light
PASS sleeve webkit 1440x1000 light
     L=154 R=534 top=108 panelLeft=688 navBottom=60 pred=[154.6,108.2,533.4]
PASS handoff webkit 1440x1000 light
     gatefold left 340.6/340.0 top 391.8/391.6 right 719.4/720.0
PASS putback webkit 1440x1000 light
PASS card webkit 1920x1080 light
PASS sleeve webkit 1920x1080 light
     L=139 R=549 top=117 panelLeft=688 navBottom=60 pred=[139.4,116.9,548.6]
PASS putback webkit 1920x1080 light
pulled-framing-check: 23 passed, 0 failed
```
Before this change the sleeve ran 329..739 against a panel at 688 (51px under it); after it the right edge is 549 at 1920x1080, a 139px clear gap. The rendered edges agree with the model within 1px.

Gates: all 29 `lib/*.test.ts` pass, `npx tsc --noEmit` and `npx biome check app components lib scripts db types` exit 0, the build exits 0, `lib/focus-ring.test.ts` passes and CrateView.tsx still has one `overflow-hidden` line.

## Deviations from Plan

None to the plan's behaviour. Two probe-script fixes (scratchpad only, not product code): the hide-overlays style needed `aside *` selectors plus `transition: none` and a 400ms wait, because Chromium delayed `visibility` on the panel buttons through their `transition-all` and the first run mis-measured the buttons as the sleeve. The handoff check reads the gatefold's `getBoundingClientRect()` from a MutationObserver at insertion rather than parsing left/top/transform, which gives the same rect in client coordinates directly.

**Total deviations:** 0 product-code deviations.

## Operational note: the :3000 server must be restarted

Every build in this plan replaced `.next` underneath the user's production `next start` on 0.0.0.0:3000 (not stopped or restarted by this plan). It can serve broken chunk references until restarted; restart it to serve the new `.next`.

## Out-of-scope observation (reported, no code written)

At windows about 1024px wide, the open tracklist panel also covers the right end of the crate navigation (the Latest chip) while a record is pulled. It is not part of G-05-9's truth or missing list; Put it back and Esc restore access, and changing the nav className would collide with 05-20's guard.

## Re-test note for UAT Test 9

Restart the :3000 server, open /sessions on the roughly 1920px Safari window and pull WMT 029 (or any record). The whole sleeve, spine text and date included, should sit left of the tracklist, and the caption card should be gone until the record is put back. Re-test with `/gsd-verify-work 05`.

## Known Stubs

None.

## Threat Flags

None. T-05-47 mitigated (`pullFraming` returns the identity for non-finite or degenerate input, tested in block f; `readInsets` falls back to zero insets on a throw). T-05-48 mitigated (probe bound to 127.0.0.1:3101, killed in `finally`/SIGINT, never committed). T-05-SC: no packages installed, package.json unchanged.

## Self-Check: PASSED

- lib/crate-framing.ts, lib/crate-framing.test.ts, components/crate/crate-scene.ts, components/crate/CrateView.tsx and components/crate/CrateChrome.tsx exist and are in commits 566f42c and 4a42a39.
- Acceptance greps: pose literals in crate-scene.ts = 0; own `lean`/`GAP` declarations = 0; `setViewOffset(` = 1; `@/lib/crate-framing` import = 1; imports in lib/crate-framing.ts = 0; `occluders` in CrateView = 1; `overflow-hidden` in CrateView = 1; CrateChrome `inert={state.pulled}`, `aria-hidden={state.pulled}`, `pointer-events-none opacity-0` and `motion-reduce:transition-none` = 1 each; TracklistPanel `w-[min(380px,88%)]` = 1.
