---
status: diagnosed
trigger: "pulled-record-overlaps-tracklist-panel: UAT Test 9 (05-UAT.md, gap G-05-9). User: 'Before moving on, this is the screengrab from the desktop when the record is clicked. the overlap should be removed'"
created: 2026-12-09T17:00:00Z
updated: 2026-12-09T17:40:00Z
goal: find_root_cause_only
---

## Current Focus

hypothesis: CONFIRMED. The scene frames the lifted sleeve and crates for the full canvas rectangle (camera centred on the crate, no view offset, no knowledge of overlays), but the tracklist panel (right 380px) and the caption card (bottom-left 340x124) are absolutely positioned DOM overlays on that canvas. The sleeve is centred at W/2 while the free area ends at W-380; the sleeve's half-width scales with canvas height H (72vh) while W is capped at 1068px, so on any window taller than ~810px the sleeve's right side runs under the panel. The pull itself tilts the camera up (cam y +0.5, lookAt y +1.0), dropping the crates ~17% of H down screen into the card's footprint.
test: done (Playwright chromium 1255 + webkit 2388 against :3000; DOM rects; bare screenshots with overlays hidden; three.js re-projection of the exact crate-scene transform, validated to the pixel against the screenshots)
expecting: n/a
next_action: return ROOT CAUSE FOUND to caller (diagnose-only)
bug_class: Bohrbug (deterministic layout/framing; reproduces every run at a given viewport)
reasoning_checkpoint:
  hypothesis: "Pulled sleeve is clipped by the tracklist panel because the panel is an absolute overlay (canvas never narrows) and crate-scene.ts keeps the camera centred on the whole canvas; overlap = sleeveRight(H) - (W - 380) > 0, true for canvas H > ~580px at the capped W=1068. The caption card overlaps the crates only when pulled, because the pull camera tilt moves the crates down into the card's fixed bottom-left footprint."
  confirming_evidence:
    - "Canvas rect identical before and after pull (1068x774 at left 426 in 1920x1080): panel does not narrow the canvas; panel rect after pull = [1114..1494], canvas centre = 960, so only 154px free right of centre."
    - "Bare screenshot (panel/card/nav hidden) shows the whole sleeve spans x 755..1165 (canvas-relative 329..739), centred on 960; panel left edge 1114 => 51px of sleeve hidden. three.js re-projection predicts 329..739 exactly."
    - "Same clipped spine text (WMT 033 DEC 2026 / 6 DEC 202 / WMT 03) reproduced in Playwright WebKit at 1440x1000 and 1920x1080, matching the user's Safari screenshot."
    - "At 1280x800 (H=572) the sleeve right edge is 685 vs panel left 688 (-3px, touching) so the standard dev viewport looks fine; overlap grows ~+0.5px per px of canvas height."
    - "Crate front-bottom edge y: unpulled 404/547/608 -> pulled 500/677/752 at H=572/774/860; card top = H-136 = 436/638/724 => crates clear of card unpulled, overlapping 64/39/28px pulled. Measured crate bottom in the 1920x1080 pulled screenshot 683 vs model 677."
  falsification_test: "If the panel narrowed the canvas, or the sleeve were centred on the free area, the canvas rect/sleeve centre would move on pull. Neither does (canvas rect byte-equal, sleeve centre == canvas centre)."
  fix_rationale: "Not applied (diagnose-only). The framing must account for the occluded rectangle: shift/fit the scene to the free area instead of the full canvas."
  blind_spots: "Real Safari not driven; WebKit in Playwright gave identical rects and visual result. User's exact window height not measured (inferred ~1030-1060 css px content height from the screenshot). Behaviour below 900px width (panel 88%) and mobile not part of this gap."
  candidate_causes:
    - "code (scene framing): camera has no insets/view offset; sleeve centred on full canvas (confirmed)"
    - "code (CSS/layout): TracklistPanel and caption card are absolute overlays, not layout siblings (confirmed; contributes)"
    - "config/data: canvas height min(72vh, 100svh-220px) scales the sleeve with viewport height while width is capped at 1072px by max-w-[1120px] and panel is a fixed 380px (confirmed; makes it viewport-dependent)"
    - "environment: tall window (>~810px) - 1280x800 dev check passes at -3px (confirmed)"
  and_gate: "yes. The clipping needs (panel overlay not reflected in scene framing) AND (canvas tall enough that sleeve half-width > W/2 - 380). Remove either and it disappears; at H<=~580 it is invisible."

## Symptoms

expected: On desktop (/sessions?view=crate), clicking a record pulls it up fully visible inside the crate canvas area, not under the right-hand tracklist panel; the bottom-left caption card does not overlap the pulled sleeve or crates.
actual: Pulled sleeve for WMT 029 is cut off at the canvas/panel boundary (spine text, date, WMT number clipped); caption card overlaps the lower crates.
errors: None
reproduction: UAT Test 9. Desktop Safari ~1920px window, http://127.0.0.1:3000/sessions?view=crate, click a record.
started: Discovered during UAT.

## Eliminated

- hypothesis: Opening the panel narrows the canvas (aspect change) without the camera being re-framed
  evidence: canvas rect is identical before and after pull (1068x774, left 426) in chromium and webkit; the aside is `absolute ... right-0` and takes no layout space, so ResizeObserver never fires on pull.
  timestamp: 2026-12-09T17:20:00Z
- hypothesis: The sleeve is clipped by the canvas/container edge (overflow-hidden)
  evidence: With panel, card and nav hidden the whole sleeve is visible (x 755..1165) well inside the canvas right edge (1494); only the z-10 panel paints over it.
  timestamp: 2026-12-09T17:20:00Z
- hypothesis: The caption card overlaps the pulled sleeve
  evidence: At W=1068 the sleeve bottom (y 320/499/555 at H=572/774/860) is well above the card top (H-136); x ranges barely touch. Only the crates overlap the card. (Card does overlap the sleeve below ~W=900 / tablet widths; not the desktop report.)
  timestamp: 2026-12-09T17:30:00Z

## Evidence

- timestamp: 2026-12-09T17:00:00Z
  checked: components/crate/TracklistPanel.tsx line 38
  found: aside is `absolute top-0 right-0 bottom-0 z-10 w-[min(380px,88%)]`, translate-x-0 when open / translate-x-[120%] closed. It is an overlay inside the container; it does not take layout space from the canvas.
  implication: Opening the panel never changes canvas width; the canvas keeps rendering under it.
- timestamp: 2026-12-09T17:00:00Z
  checked: components/crate/crate-scene.ts tick() lines 907-919 and resize() lines 871-880
  found: camera.position = (camX, 3.9 + pullT*0.5, 8.2); lookAt(camX, 0.7 + pullT*1.0, -1.0). camX tracks the active crate's x only. resize() sets aspect = container w/h and fov 34 (48 under 600px). No setViewOffset, no panel awareness, no horizontal shift on pull. Lifted mesh: y = 1.1 + pullT*1.9, z = pullT*0.25, rotation cancels the lean (upright).
  implication: The pulled sleeve (mesh x = crate x) is always at the horizontal centre of the full canvas.
- timestamp: 2026-12-09T17:00:00Z
  checked: components/crate/CrateChrome.tsx line 130 and CrateView.tsx line 335-336
  found: Caption card is `absolute bottom-3 left-3 z-10 max-h-[45%] w-[min(340px,calc(100%-1.5rem))]` overlay; container height `min(72vh, calc(100svh - 220px))`, `overflow-hidden`; page main is `max-w-[1120px] px-6` (app/sessions/page.tsx:167) so canvas width caps at 1068px (1072 container - 2x2px border).
  implication: Card is a fixed overlay over the bottom-left of the canvas; scene is not framed to avoid it. Canvas W is constant (1068) for every viewport >= ~1170px wide.
- timestamp: 2026-12-09T17:00:00Z
  checked: user screenshot /Users/markwright/Pictures/Screengrabs/Screenshot 2026-12-09 at 14.55.06.png
  found: canvas x 452..1524, panel 1143..1524; sleeve spans ~793..1183, centre ~988 == canvas centre; caption card bottom-left covers the front of the left/centre crates. Spine text "COMPLETE NONSENSE" and date "29 DEC 202" cut at panel edge.
  implication: Consistent with overlay panel + centred camera.
- timestamp: 2026-12-09T17:20:00Z
  checked: Playwright chromium 1920x1080 and 1280x800, WebKit 1920x1080 and 1440x1000 (scripts: scratchpad pull-measure.mjs), DOM rects + screenshots under scratchpad pull/
  found: 1920x1080: container 1072x778, canvas 1068x774 (l 426), panel pulled l 1114..1494, card 340x124 at l 438 t 944; sleeve (bare shot) x 755..1165. 1280x800: canvas 1068x572, panel l 794; sleeve right edge ~790 (touching). 1440x1000 WebKit shows the same clipped spine text as the user's Safari grab. 1024x768: canvas 972 wide, panel l 618, sleeve and the "Latest" chip both partly under the panel.
  implication: Reproduced in both engines; severity grows with canvas height and shrinking width.
- timestamp: 2026-12-09T17:30:00Z
  checked: three.js re-projection of the exact transform (scratchpad proj.mjs; camera (camX,4.4,8.2) lookAt (camX,1.7,-1), fov 34, aspect W/H; mesh pivot lean 0.33 cancelled; y 3.0, z +0.25; front face z +0.0175)
  found: W=1068: H=496 -> sleeve 403..665 (panel left 688, -23); H=572 -> 383..685 (-3); H=644 -> 364..704 (+16); H=774 -> 329..739 (+51); H=860 -> 307..761 (+73). W=972: +25..+121 for H=496..860. W=868: +77..+173. Prediction at H=774 matches the measured 329..739 exactly.
  implication: Overlap is a pure function of (W, H, panel 380): sleeve half-width ~0.265*H vs free half-width (W-380)... centred at W/2 not (W-380)/2. The break-even is H~580 at W=1068.
- timestamp: 2026-12-09T17:30:00Z
  checked: crate front-bottom edge projection (scratchpad crates-proj.mjs) vs card footprint (x 12..352, y H-136..H-12)
  found: pulled vs unpulled front-bottom y: H=572 404->500; H=774 547->677; H=860 608->752 (the camera tilt shifts the scene down ~17% of H). Card top: 436 / 638 / 724. Overlap when pulled: 64 / 39 / 28px; none when unpulled (clear by 32 / 91 / 116px). Left neighbour crate spans x ~-63..309 so it sits under the card.
  implication: The card/crate overlap is introduced by the pull camera move; unpulled framing is fine. Card is also redundant with the panel header (catalogue, date, title) but alone carries "N of M in this crate" and the pick-order chips.
- timestamp: 2026-12-09T17:35:00Z
  checked: 05-20-PLAN.md (unexecuted) against the files this fix would touch
  found: 05-20 edits CrateView.tsx:335 (frame: append four has-[canvas:focus-visible]:outline-* tokens) and :354 (canvas className reduced to `block h-full w-full cursor-grab touch-none`), CrateChrome.tsx CHIP (21), skip link (68), nav (73-75 `-m-1 p-1`), and adds guard (d) in lib/focus-ring.test.ts: exactly ONE line in CrateView.tsx contains `overflow-hidden`, that line carries the four outline tokens, and the first className after `<canvas` has no focus/ring/outline token.
  implication: A G-05-9 fix that stays in crate-scene.ts (camera view offset) plus a prop/option wired in the createCrateScene call in CrateView's useEffect (lines ~291-310) does not touch those lines. A fix that restructures the frame (panel as grid/flex sibling, an inner wrapper with its own overflow-hidden, moving overflow-hidden) would trip guard (d). The card (CrateChrome.tsx:130) is a different hunk from 05-20's CrateChrome edits but the same file.

## Resolution

root_cause: "components/crate/crate-scene.ts frames the lifted sleeve and the crates for the whole canvas rectangle: tick() (lines ~917-919) puts the camera at (camX, 3.9+0.5*pullT, 8.2) looking at (camX, 0.7+1.0*pullT, -1) with aspect = full container w/h and no view offset or insets, so a pulled sleeve is always centred at W/2. Two DOM overlays then cover part of that canvas without the scene knowing: (1) components/crate/TracklistPanel.tsx:38 `absolute top-0 right-0 bottom-0 z-10 w-[min(380px,88%)]` (an overlay, the canvas never narrows or re-frames on pull) covers x >= W-380; with W capped at 1068 (page max-w-[1120px]) the free area ends 154px right of centre, while the sleeve's half-width scales with the canvas height (CrateView.tsx:336 `min(72vh, 100svh-220px)`) to ~205px at H=774 (~0.265*H), so the sleeve runs ~51px under the panel at a 1080px-tall window and the overlap grows ~0.5px per px of canvas height (break-even H~580, i.e. a ~810px-tall viewport: 1280x800 looks fine at -3px, which is why it was not seen earlier). (2) components/crate/CrateChrome.tsx:130 caption card `absolute bottom-3 left-3 w-[min(340px,..)]` (340x124) is clear of the crates unpulled but the pull's camera tilt (cam y +0.5, lookAt y +1.0) moves the scene down ~17% of H, dropping the left/centre crates' front edges into the card footprint (overlap 64/39/28px at H=572/774/860). Both are one defect class: the camera framing ignores UI that is drawn over the canvas."
fix: "(not applied, diagnose-only) Frame the scene to the free rectangle instead of the full canvas. Preferred: give createCrateScene the occluded insets (panel width measured from the aside's offsetWidth, which ignores the translate transform, or an option) and apply camera.setViewOffset(fullW, fullH, offsetX, offsetY, w, h) eased by pullT in tick() so the projection centre shifts left by ~panelW/2 (~190px) when pulled, plus a fit factor (dolly back / wider fov) so sleeve width (~0.53*H) plus margin fits W-380 on narrow canvases. This keeps sleeveRect() correct (it uses camera.project and canvas.getBoundingClientRect, so the crate-to-deck flight still starts from the right rectangle) and touches no class strings. For the card: stop it landing on crates while pulled, by hiding/stowing it while pulled and moving 'N of M in this crate' and the pick-order chips into the panel header (the panel already shows catalogue, date and title), or moving it out of the canvas into normal flow under the frame, or reserving a bottom inset in the same view-offset framing (vertical budget is tight: sleeve top is ~82px of the 572 canvas, just under the nav chips). Alternative for the panel: make it a flex/grid sibling so the canvas narrows, but then the ResizeObserver (observing the container, not the canvas) and the 240ms slide need rework, and the frame classes change (see 05-20 interaction). Guard: extract a pure function (viewport -> sleeve rect, free rect) into lib/ and unit-test sleeve-inside-free-rect over a W x H grid (proj.mjs table is the starting data); optionally a Playwright check at 1280x800, 1440x1000 and 1920x1080 asserting the projected sleeve rect is inside canvas minus panel."
verification: "n/a (diagnose-only). Evidence: Playwright chromium 1255 and webkit 2388 against the production server at :3000 (not stopped, no build run), plus three.js re-projection matching the screenshots to the pixel."
files_changed: []
