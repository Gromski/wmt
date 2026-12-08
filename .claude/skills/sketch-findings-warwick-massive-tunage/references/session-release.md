# Session Release Page ("On the turntable")

## Design Decisions
- **Opening a session puts the record on the deck.** The crate (003) is where you find a session; the
  session page is where you play it through. The winner (004-C) beat a Discogs-style release page (A)
  and a 3D gatefold (B) because stepping through the picks one at a time feels like the listening party
  itself.
- **The deck is a single SVG drawn after a Technics SL-1210, without branding ("WMT DECKS").** It has
  a silver brushed plinth, a platter with a strobe-dot rim, the 45 adaptor well, a power knob with a
  red light, start · stop, 33/45 with an LED that lights while spinning, a strobe lamp, a pitch fader
  with a blue light, and an S-shaped tonearm with a counterweight, cue lever and arm rest.
  - **Geometry:** `viewBox="0 0 750 560"`. The platter is centred at (314,270): rim r=226, record r=199,
    centre label r=64. The arm assembly and pitch fader sit hard right so the platter can be as big as
    possible; every control clears it by at least 14 units.
  - **Tonearm:** it pivots at (600,150) and rests at 0°. Cued, it lands on the lead-in groove at 31°,
    then walks linearly to the run-out at 51° across the picks:
    `armDeg = 31 + (i / (n - 1)) * 20`.
  - **The record spins and the sheen doesn't.** Rotate the `.rec` group, and draw the specular sheen
    gradient on a separate circle above it.
  - The deck tilts `rotateX(12deg)` (6° on phones) under `perspective: 1600px` and sits on a soft drop
    shadow.
- **The centre label shows the current pick's cover**, clipped to r=64. If there's no artwork (a
  YouTube-only track), it falls back to a label in the year's colour with the catalogue number.
- **Now playing** sits under the deck:
  - a 150px cover with a picker-colour bottom border;
  - `A1 · ROUND 1 · TRACK 1 OF 16` in mono;
  - the round's prompt in italic accent;
  - the title (Archivo 900) and artist (Fraunces italic), then album · year · genre · duration;
  - "picked by" with the picker's chip;
  - "↻ also picked in WMT 012 (JS)" when it's a repeat;
  - a progress bar and ⏮ ▶ Spin ⏭ · Listen (link out to Apple Music or YouTube).
- **Stepping is demo pacing, not playback.** ▶ Spin advances through the picks on a timer, and
  ⏮ ⏭ / ← → / Space step through them. Audio is never played: Listen links out to the platform.
  Don't add anything that suggests in-app audio.
- **Running order on the right, grouped by round.** Each round header reads
  `ROUND n [chips] prompt`. Rows have a 34px cover, title/artist and duration (or "YT"), with a 4px
  picker-colour left border. The current row is inverted to ink.
- **Liner notes card (from the gatefold, B).** It sits under the running order: the brief, set in
  Fraunces with a drop cap in the year's colour; then one line per picker (picks · minutes · their first
  artists…); then a footer reading "Recorded over Teams · 12 March 2024".
- **Round prompts.** Many briefs are one prompt per round, either numbered ("1. Mammal 2. Bird…") or a
  list ("Soul from the 60s, disco from the 70s…"). Split the brief into prompts only when the number of
  parts equals the number of rounds and each part is ≤140 chars; otherwise show no per-round prompts.
  About 13 of 33 sessions split cleanly.
- **Repeats** match on normalised title + artist (lowercased, accents stripped, bracketed text
  removed), excluding the current session.
- **Track positions** use vinyl sides: `A1–D4`, with side = round.
- **Mobile (below 640px container width):**
  - one column with a smaller deck;
  - the now-playing block shrinks to an 88px cover and loses its inline controls;
  - then the running order, then the liner notes;
  - a **sticky now-playing bar** sits at the bottom with cover, title, artist · picker, a 2px progress
    line, and ⏮ ▶ ⏭ as 40px targets.
- **Container queries, not media queries.** `#viewport { container-type: inline-size }` and
  `@container (max-width: …)` throughout, so the layout responds to the content column (and to the
  sketch toolbar's Phone/Tablet preview), not to the window.
- **The gatefold became the transition (sketch 006).** On the first open of a session, the record
  arrives through the 004-B gatefold opened on the page. See `crate-to-deck-transition.md`.

## CSS Patterns
```css
#viewport { container-type: inline-size; }
.tt-page { display: grid; grid-template-columns: minmax(380px, 1.15fr) minmax(300px, .85fr); gap: 32px; padding: 24px 32px 60px; max-width: 1280px; }
@container (max-width: 900px) { .tt-page { grid-template-columns: 1fr; padding: 16px; } }

/* Deck */
.deck-wrap { perspective: 1600px; }
.deck1210 { display: block; width: 100%; height: auto; transform: rotateX(12deg); transform-origin: 50% 100%; filter: drop-shadow(0 26px 26px rgba(40,30,10,.38)); }
.deck1210 .rec { transform-origin: 314px 270px; }          /* platter centre in viewBox units */
.spinning .deck1210 .rec { animation: spin 1.8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
.deck1210 #arm { transition: transform 1.1s cubic-bezier(.3,.7,.2,1); }
.deck1210 .led-33 { fill: #6b6b66; transition: fill .2s; }
.spinning .deck1210 .led-33 { fill: #4aa8ff; }

/* Now playing */
.now { margin-top: 26px; display: grid; grid-template-columns: 150px 1fr; gap: 18px; align-items: start; }
.now .big { width: 150px; height: 150px; box-shadow: var(--shadow-lg); border-bottom: 6px solid var(--ink); }
.now h2 { font: 900 28px/1.05 var(--font-display); margin: 4px 0; }
.now .artist { font: italic 17px var(--font-serif); }
.prompt-big { font: italic 15px/1.35 var(--font-serif); color: var(--color-accent); }
.repeat { font: italic 12px var(--font-serif); color: var(--color-accent); }
.progress { height: 4px; background: var(--color-surface-2); position: relative; }
.progress i { position: absolute; inset: 0 auto 0 0; background: var(--color-text); }

/* Running order */
.round-h { font: 700 11px var(--font-mono); color: var(--color-text-muted); padding: 10px 0 4px; display: flex; gap: 4px; align-items: center; }
.q li { display: grid; grid-template-columns: 34px 1fr auto; gap: 10px; align-items: center; padding: 5px 6px; border-left: 4px solid var(--ink); cursor: pointer; }
.q li.on { background: var(--color-text); color: var(--color-bg); }

/* Liner notes */
.liner { background: var(--color-surface); border: 1.5px solid var(--color-text); box-shadow: 5px 5px 0 var(--color-text); padding: 14px 16px; }
.liner-h { font: 700 10px var(--font-condensed); letter-spacing: 3px; color: var(--color-text-muted); border-bottom: 1.5px solid var(--color-text); padding-bottom: 6px; display: flex; justify-content: space-between; }
.liner-body { font: 15px/1.5 var(--font-serif); white-space: pre-line; }
.liner-body::first-letter { font: 900 40px/.8 var(--font-display); float: left; margin: 4px 8px 0 0; color: var(--year); }

/* Mobile now-playing bar */
.mbar { display: none; }
@container (max-width: 640px) {
  .deck1210 { transform: rotateX(6deg); }
  .now { grid-template-columns: 88px 1fr; } .now .big { width: 88px; height: 88px; }
  .now .controls, .now .progress { display: none; }
  .mbar { display: grid; grid-template-columns: 44px 1fr auto auto auto; gap: 8px; align-items: center; position: sticky; bottom: 0; z-index: 50; background: var(--color-surface); border-top: 2px solid var(--color-text); padding: 8px 10px; box-shadow: 0 -6px 16px rgba(60,40,10,.15); }
  .mbar .btn { min-width: 40px; min-height: 40px; }
}
```

`--year` is the year colour's `bg`, or its `accent` when the bg is ink (2026), so the drop cap is
always visible. `--ink` on each row and cover is the picker's spot colour.

## HTML Structures
```html
<div class="tt-page" style="--year:#1d8466">
  <div>
    <div class="cat">WMT 017 · MAR 2024 · NOW SPINNING</div>
    <h1>Sleeve title</h1>
    <div class="deck-wrap spinning" id="deck">
      <svg class="deck1210" viewBox="0 0 750 560" role="img" aria-label="Turntable">
        <!-- plinth, platter rim + strobe dots -->
        <g class="rec"><!-- record, grooves, <g id="c-label"> cover clipped to r64 --></g>
        <circle r="199" fill="url(#sheen)"/>   <!-- static sheen above the spinning record -->
        <!-- controls, pitch fader -->
        <g id="arm" style="transform: translate(600px,150px) rotate(31deg)"><!-- S-arm path, headshell --></g>
      </svg>
    </div>
    <div class="now"><!-- cover · position · prompt · title · artist · meta · picked by · repeat · progress · controls --></div>
  </div>
  <div>
    <div class="queue-h">Running order <span>16 picks · 4 rounds</span></div>
    <div class="round-h">ROUND 1 [MW][JG][JS][IT] <span class="prompt">Mammal</span></div>
    <ol class="q"><li class="on" style="--ink:#d9412b">…</li></ol>
    <aside class="liner"><div class="liner-h"><span>LINER NOTES</span><span>WMT 017</span></div>…</aside>
  </div>
</div>
<div class="mbar"><!-- sticky on phones --></div>
```

For the full deck SVG (gradients, strobe-dot dash arrays, groove loop, S-arm path), copy `deckSVG()`
from `sources/004-session-release/index.html`. Port `roundPrompts()` and the repeats lookup as
server-side helpers.

## What to Avoid
- **The Discogs release page (A) as the main view.** It's the quickest way to scan "what did Jon
  pick?", but it reads as a database entry. Its facts block (label, cat №, format, years spanned) can
  still feed the liner notes.
- **The gatefold (B) on every visit.** The novelty wore off by the third session. It's used only as the
  crate-to-deck transition (006), and only in the ritual on first open.
- **Pretending to play.** No waveform, no scrubbing, no volume. The deck steps through picks, and
  listening links out.
- **`@media` for this layout.** It sees the window, not the column, so previews and embedded
  layouts break.
- **Putting the tonearm over the controls, or shrinking the platter to make room.** The current
  geometry was tuned over three passes.

## Origin
Synthesized from sketches: 004 (winner C, with liner notes taken from B)
Source files available in: sources/004-session-release/
