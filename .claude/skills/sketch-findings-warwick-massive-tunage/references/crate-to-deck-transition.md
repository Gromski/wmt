# Crate → Deck Transition ("Gatefold on the page")

## Design Decisions
- **Picking a record in the crate puts it on the deck.** Clicking the front record (or pressing
  Enter) runs an automatic transition from the 3D crate (003) to the session page's turntable (004-C).
  You don't drag anything.
- **Winner: B, the gatefold on the page.** It beat a gatefold opened inside three.js (A) and a version
  with no gatefold (C). It has crisp, real text, it's cheaper to build and make accessible, and it maps
  onto Next 16 view transitions.
- **Three modes:**
  - **Ritual (first open of a session in Auto):**
    1. The 3D sleeve is swapped for a DOM sleeve at its projected screen rect.
    2. The crate fades behind a paper scrim while the sleeve travels to the middle of the page (650ms).
    3. The sleeve opens as the 004 gatefold (900ms) and slides right so the spread is centred.
    4. **It waits for a click** on the liner notes and inner sleeve.
    5. The record rises out of the pocket (550ms) and flies onto the platter (700ms, arc + turn).
    6. It lands and spins, the tonearm cues from rest to 31° (1.1s), and the now-playing block and
       running order fade in with a stagger.
  - **Snappy (repeat opens in Auto, about 1.2s to needle down):** no gatefold and no wait. The record
    slides out of the top of the sleeve in 3D and flies to the deck. All durations are ×0.6 of the
    ritual's. (×0.3, about 0.5s, was rejected as "way too fast".)
  - **Reduced motion:** a 200ms cross-fade to the deck, with the record already on the platter and not
    spinning. Follow `prefers-reduced-motion`.
- **The click-to-continue pause.**
  - The open gatefold stays open indefinitely. Nothing moves until the user asks, so the liner notes
    are a page you read, not a beat you're rushed through.
  - A "Put it on the deck ▸" button sits centred under the spine, and its arrow nudges.
  - On hover, the whole gatefold gets an accent ring. Clicking anywhere on it, or pressing Enter or
    Space, continues.
- **Ritual speed is right as built.** Keep the durations above; don't speed up the ritual.
- **One object throughout.** The disc label is track 1's cover (or the year colour for YouTube-only
  picks) from the pocket to the platter, which is also what the deck's centre label shows when it
  lands, so the swap is invisible.
- **Auto mode** remembers which sessions you've opened (per visit in the sketch; per user or
  localStorage in the app): the ritual the first time, snappy after.

## Building it in Next 16 / React 19.2
- The crate is a WebGL canvas, so nothing inside it can be a `<ViewTransition>` source. First
  **project the 3D sleeve's corners to screen space** (`sleeveRect()` in the sketch: `localToWorld` →
  `project(camera)` → canvas rect). Then mount the DOM gatefold at that rect and hide the mesh in the
  same frame.
- The gatefold is a client component on the crate route (an overlay with `position: fixed` and
  `perspective: 2400px`). After the click, the disc carries a `<ViewTransition name={`disc-${n}`}>`,
  and the session route's platter record carries the same name, so React morphs it across the
  navigation. Prefetch the session route so the morph pairs: if the destination suspends, no pair forms.
- The deck page renders with the record hidden and the side column at opacity 0, then reveals them on
  landing. Starting to spin is `toggleSpin()`, whose CSS arm transition does the cue.

## CSS Patterns
```css
#fx { position: fixed; inset: 0; z-index: 9000; pointer-events: none; perspective: 2400px; }
#fx .scrim { position: absolute; inset: 0; background: var(--color-bg); }          /* fades 0→1 over the crate */
#fx .gf.waiting { pointer-events: auto; cursor: pointer; }
#fx .gf.waiting:hover .gf-right, #fx .gf.waiting:hover .gf-cover .back { box-shadow: var(--shadow-lg), 0 0 0 3px var(--color-accent); }
.gf-cue { position: absolute; left: 0; bottom: -58px; transform: translateX(-50%); white-space: nowrap;
  border: 1.5px solid var(--color-text); background: var(--color-text); color: var(--color-bg);
  padding: 9px 16px; font: 700 13px var(--font-display); box-shadow: 3px 3px 0 var(--color-accent); }
.gf-cue span { display: inline-block; animation: nudge 1.2s ease-in-out infinite; }
@keyframes nudge { 50% { transform: translateX(4px); } }
/* Disc: same object in the pocket, in flight and (until it lands) over the platter */
.fx-disc { position: absolute; border-radius: 50%; background: radial-gradient(circle, transparent 0 15.5%, #111 15.5% 17%, #1b1b1b 17.5% 100%); box-shadow: 0 10px 28px rgba(0,0,0,.45); }
.fx-disc i { position: absolute; left: 34%; top: 34%; width: 32%; height: 32%; border-radius: 50%; background: var(--label) center / cover; }
```
The gatefold itself is the 004-B markup and CSS (`.gf`, `.gf-cover` with `.front`/`.back`,
`.gf-right` inner sleeve; `.gf.open .gf-cover { transform: rotateY(-178deg) }`). Size it with
`--P = min(420px, 40vw, (100vh - 140px) * .8)`, positioned so the spine sits at the viewport centre.

## Motion patterns
- **FLIP with an arc** for any "same object moves": put the element at the destination, then animate
  from the inverted start, with a mid keyframe that lifts it (−46px), scales it to the midpoint ×1.05
  and turns it 150°, ending at 300°. Easing `cubic-bezier(.45,.05,.25,1)`.
- **Sleeve to the middle of the page:** `translate(from) scale(from.w / P)` → `none`, with origin
  `0 0` and easing `cubic-bezier(.3,.7,.2,1)`.
- **Gatefold opening:** add `.open` (the cover's CSS transition, at the sketch's ritual duration) and
  animate `translateX(P/2)` alongside it to centre the spread.
- Scale every duration by a mode factor (ritual 1, snappy 0.6) rather than keeping separate timelines.

## What to Avoid
- **Opening the gatefold inside three.js (A).** The text is canvas-rendered and blurry at angles,
  the camera framing needs tuning per viewport, and it costs much more to build. The object only feels
  slightly more physical.
- **No gatefold on the first open (C).** It reaches the deck fastest, but it skips the liner notes.
  It's kept as the snappy path.
- **A timed liner-notes pause.** The user wants to choose when to move on.
- **A snappy transition under about 1s.** It feels like a jump cut, not putting a record on.
- **Covering the deck page before the disc lands, or revealing the running order first.** The record
  lands, then the arm, then the page.

## Origin
Synthesized from sketches: 006 (winner B, with the click-to-continue pause and slower snappy added in
review)
Source files available in: sources/006-crate-to-deck/
