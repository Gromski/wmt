---
sketch: 004
name: session-release
question: "What should opening a single session feel like, now that each session is a release?"
winner: "C — On the turntable"
tags: [session, release, tracklist, gatefold, turntable, liner-notes]
builds_on: [003-A mosaic sleeve, record-shop theme]
---

# Sketch 004: A Session as a Release

## Design Question
The crate (003) is how you find a session; this is what you get when you pull it out. Should a
session page be a collector's catalogue entry, a printed object that opens up, or a listening-party
view that walks through the picks?

## How to View

    python3 -m http.server 8765 --directory .planning/sketches
    open http://127.0.0.1:8765/004-session-release/index.html

Use ‹ › or the dropdown to change session; ← → also change session in A and B.

## Variants
- **A: Discogs release.** A big mosaic sleeve with the disc peeking out on hover, plus play and share
  buttons. Credits show each person's picks, minutes and positions. The release facts (label, cat №,
  recorded date, format, pick order, genres, years spanned) sit above a tracklist by side (A–D, one per
  round) with covers and picker chips. Below that: notes (the brief) and "More from {year}" sleeves.
- **B: Gatefold.** The closed sleeve on its own. Clicking it (or pressing O) opens it in 3D:
  - the inside left holds the liner notes (the brief with a drop cap, plus each picker's summary);
  - the inside right is the inner sleeve, with the tracklist in two columns by side;
  - the disc rises out of the sleeve.
- **C: On the turntable.** A CSS turntable where the record's centre label is the current track's cover.
  The tonearm moves inward through the session.
  - ▶ Spin / ⏮ ⏭ / ← → / Space step through the picks; this is demo pacing, not playback.
  - The current pick is shown large with "picked by", its round's prompt and any repeats.
  - On the right, the running order is grouped by round.

## Shared details worth keeping whichever wins
- **Round prompts:** 13 of 33 briefs split cleanly into one prompt per round, either numbered
  ("1. Mammal 2. Bird…") or a four-part list ("Soul from the 60s, disco from the 70s…"). Each side or
  round is labelled with its prompt (e.g. "SIDE B · ROUND 2 — Bird").
- **Repeats:** "↻ also picked in WMT 012" on the track.
- Tracks show A1–D4 positions, a cover with a picker-colour strip, album · year · genre, and duration
  (or "YT").

## What to Look For
- Which one makes you want to look at more sessions? Which is quickest for "what did Jon pick?"
- Does the gatefold's novelty last on the third session you open?
- The turntable can't play audio (we link out to Apple Music). Does stepping through it still feel
  worthwhile, or does it promise playback it can't deliver?
- On phone width (toolbar → Phone): A degrades best; B and C need dedicated mobile layouts.

## Outcome
**Winner: C, On the turntable.** Refinements after review:
- **Deck redrawn after a Technics SL-1210 (unbranded, "WMT DECKS"):** one SVG with a silver brushed
  plinth, a strobe-dot platter rim, the 45 adaptor well, the power knob with its red light, start · stop,
  33/45 with an LED that lights while spinning, the strobe lamp, a pitch fader with a blue light, and an
  S-shaped tonearm on a round base with counterweight, cue lever and arm rest. The record spins; the
  sheen stays still. In a 750×560 viewBox the platter is centred at (314,270) with radius 226. The arm assembly and
  pitch fader sit hard right so the platter can be as large as possible while every control clears it by
  at least 14 units. The tonearm pivots at (600,150): it rests at 0° and walks from the lead-in groove (31°)
  to the run-out (51°) across the picks.
- **Liner notes from the gatefold (B):** the brief has moved into a printed liner-notes card with a
  year-coloured drop cap and a summary per picker (picks, minutes, first artists).
- **Mobile:** below 640px it's a single column with a smaller deck and the now-playing block (88px
  cover), then the running order and liner notes. A sticky now-playing bar at the bottom (cover, title,
  picker, progress, ⏮ ▶ ⏭) replaces the inline controls.
- **Container queries:** `#viewport { container-type: inline-size }` replaces `@media`, so the toolbar's
  Phone/Tablet preview shows the real responsive layout. In the earlier version it narrowed the page but
  the media queries still saw the wide window.
- Still liked: the gatefold opening (B) could come back as the transition when a record is pulled from
  the crate.
