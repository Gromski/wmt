---
sketch: 006
name: crate-to-deck
question: "Does the gatefold earn a place between the crate and the deck, and where should 3D hand over to the page?"
winner: "B — Gatefold on the page (waits for a click)"
tags: [transition, gatefold, threejs, view-transition, crate, turntable, motion]
builds_on: [003-A crate + mosaic sleeves, 004-C turntable, 004-B gatefold]
---

# Sketch 006: From the Crate to the Deck

## Design Question
003 decided how you find a session (pull a record out of the crate). 004 decided what you get (the
session on a turntable), and it set aside 004-B's gatefold as a possible transition. This sketch joins
the two halves. When you pick a record in the crate, how does it end up on the platter, and does the
gatefold make that moment better or just slower?

Choices from the intake:
- **Feel: ritual first, snappy after.** The full ceremony plays the first time you open a session; on
  repeat opens it's short, and with reduced motion it's a cross-fade.
- **Automatic.** One click (or Enter) on the front record and the transition plays by itself. You
  don't drag anything.

## How to View

    python3 -m http.server 8765 --directory .planning/sketches
    open http://127.0.0.1:8765/006-crate-to-deck/index.html

- To play a record, click the front record (or press Enter). ↑ ↓ flick through the crate and ← →
  change crate, as in 003.
- **Open as:**
  - **Auto** (the intended behaviour): the ritual the first time you open a session, snappy after.
  - **Ritual** or **Snappy** forces one mode so you can compare.
- **↺ Replay** runs the same record again. **← Crates** or Esc goes back.
- **Reduced motion** (it also follows the OS setting) swaps the whole thing for a 200ms cross-fade,
  with the record already on the platter and not spinning.
- A caption at the bottom left names each step as it plays.

## Variants
All three end the same way. The disc leaves the crate scene as a DOM element and flies onto the
platter of the 004-C deck page (FLIP, with an arc and a turn). It lands and starts spinning, the
tonearm cues from rest to the lead-in groove (31°), and the now-playing block and running order
fade in.

- **A: Gatefold in 3D (about 4.5s to needle down).**
  - The pulled sleeve slides across so the spread is centred, and its cover swings open on a hinge
    inside the three.js scene.
  - The liner notes are on the inside of the cover and the tracklist on the inner sleeve, both drawn
    on canvas.
  - After a beat to read them, the record rises out of the pocket.
  - Only the disc crosses over to the page.
- **B: Gatefold on the page (about 4.5s).**
  - The 3D sleeve is swapped for a DOM sleeve at its projected position on screen, and the crate fades
    behind a paper scrim.
  - The sleeve moves to the middle of the page and opens as the 004-B CSS gatefold, with real text:
    liner notes, picker summaries, tracklist by side with round prompts.
  - The disc rises out and morphs onto the platter.
  - This maps most directly onto the real stack: a disc with a matching `<ViewTransition name>` on the
    crate route and the session route.
- **C: Straight to the deck (about 2.2s).** No gatefold. The record slides out of the top of the
  sleeve in 3D, then flies to the deck. This is the control.

**Snappy mode is the same for all three (about 0.5s):** C's path, sped up, with no pauses. The
variants only differ in the ritual.

## What to Look For
- **Does the gatefold earn its time?** A and B take about twice as long as C. Is the liner-notes beat
  worth waiting for on the first open of a session, or would you skip it?
- **A vs B: where should 3D stop?** A keeps the object physical (lit, with shadows, in the shop). B
  has crisp, real text and is far cheaper to build and make accessible, but the sleeve becomes a flat
  card the moment it leaves the crate.
- **The hand-off.** Watch the moment the disc leaves 3D (in A and C) and the moment the sleeve leaves
  3D (in B). Can you see the swap? The disc label is track 1's cover the whole way (or the year colour
  for YouTube-only picks), so it should read as one object.
- **Auto mode:** open a session, go back, and open it again. Does snappy feel right on the repeat, or
  does it feel like the app has forgotten the ceremony?
- **Landing:** the record lands, the arm swings in, and the running order fades in. Is the order and
  pacing right, or should the page be there before the disc lands?

## Notes for the build
- The crate is a WebGL canvas, so nothing in it can be a `<ViewTransition>` source. Any version needs
  a projection step: project the 3D object's corners to screen space, then put a DOM element there
  before the route changes. `sleeveRect()` and `discRect()` in the sketch do this.
- B is the variant that suits Next 16 best. The DOM gatefold can be rendered on the crate route and
  morph into the session route's disc via a shared `name`.
- A needs the liner notes and tracklist as canvas textures (`linerCanvas()`, `innerCanvas()`). Text
  quality and accessibility then come from the DOM page that follows, not from the 3D object.

## Outcome
**Winner: B, Gatefold on the page.** Refinements after review:
- **Ritual pacing is right as it is.** Keep the timings: sleeve to the middle of the page 650ms,
  gatefold opens 900ms, record rises 550ms, flight to the platter 700ms, then the 1.1s arm cue.
- **The open gatefold waits for you.** It stays open on the liner notes and inner sleeve until it's
  clicked. A "Put it on the deck ▸" cue sits under the spine, the gatefold gets an accent ring on
  hover, and Enter or Space also continue. Nothing moves until you ask, so the liner notes are a page
  you read, not a beat you're rushed through.
- **Snappy was far too fast at about 0.5s.** It's now about 1.2s to needle down (durations ×0.6
  instead of ×0.3). It still skips the gatefold and doesn't wait for a click. It's used on repeat
  opens in Auto.
- **Not chosen:**
  - A (the gatefold in 3D) has canvas-rendered text and costs more to build.
  - C (no gatefold) is kept as the snappy path, not the first-open experience.
- **For the build:** the sleeve leaves WebGL at its projected screen rect (`sleeveRect()`). The
  gatefold is a DOM component on the crate route, and the disc morphs into the session route's
  platter with a shared `<ViewTransition name>`. Reduced motion is a 200ms cross-fade, with the record
  already on the platter and not spinning.
