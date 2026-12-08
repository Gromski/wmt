# Visual Identity & Theme

## Design Decisions
- **Record shop, not dashboard.** The archive is a record collection: every session is a *release* with
  a catalogue number, sleeve, credits and tracklist. The look is warm, printed and tactile. Generic
  SaaS card/dashboard styling was the problem this work set out to fix.
- **Paper and ink palette.** A warm paper background, near-black ink, and card stock for surfaces.
  There is a dark "Shop (night)" variant with the same tokens.
- **One spot colour per contributor.** Each person owns one colour everywhere: chips, pick order,
  tracklist markers, mosaic tile strips. Always look it up by initials and never reuse it for anything else.
  | Who | Day | Night | Name |
  |---|---|---|---|
  | MW | `#d9412b` | `#ef6a4f` | vermilion |
  | JG | `#2747b0` | `#5b7cf0` | cobalt |
  | JS | `#e3a512` | `#f2bd3c` | chrome yellow (use **black** text on it) |
  | IT | `#1d8466` | `#3fb68f` | bottle green |
- **One colour per year.** These drive sleeves, divider tabs and year chips. Each entry is bg / fg / accent:
  2021 `#2747b0`/paper/`#e3a512` · 2022 `#d9412b`/paper/ink · 2023 `#1d8466`/paper/`#e3a512` ·
  2024 `#e3a512`/ink/`#d9412b` · 2025 `#5b3a8c`/paper/`#e3a512` · 2026 ink/paper/`#d9412b`.
  Paper is `#f3ecdf` and ink is `#1c1a16`.
- **Four typefaces, each with one job.**
  - **Archivo 900/800:** display, titles and sleeve type. Titles are uppercase with slightly tight tracking.
  - **Archivo Narrow 700:** small spaced-out labels such as "WARWICK MASSIVE TUNAGE". Letter-spacing 2px.
  - **Fraunces italic:** themes, descriptions and artist names. This is the editorial voice.
  - **Space Mono:** catalogue numbers (`WMT 033`), dates (`DEC 2026`), durations and hints.
- **Square, printed shapes.** Radii are tiny (2–4px). Borders are 1.5–2px solid ink. Panels sit on a
  hard offset shadow (`6px 6px 0 ink`), like card on a shelf. Buttons are ink-filled, and on hover lift
  1px and gain a `3px 3px 0 accent` shadow.
- **Collector details.**
  - The catalogue number is `WMT` plus the session number padded to 3 digits.
  - Track positions read like vinyl sides: A1–A4, B1–B4…
  - Pick order shows as coloured initial squares.
- **Masthead.** "WARWICK MASSIVE TUNAGE" in Archivo 900 uppercase, `clamp(28px, 4.4vw, 50px)`, with a
  2px ink rule under it and an italic Fraunces strapline.

## CSS Patterns
Theme tokens are in `sources/themes/default.css` (day) and `night.css`. When porting, map them onto the
app's Tailwind v4 `@theme` and shadcn variables in `app/globals.css`, replacing the Inter/Geist defaults:

```css
:root {
  --color-bg: #efe7d8; --color-surface: #f8f3e9; --color-surface-2: #e4d9c4;
  --color-border: #c9bba1; --color-text: #1c1a16; --color-text-muted: #6e6556; --color-accent: #d9412b;
  --ink-mw: #d9412b; --ink-jg: #2747b0; --ink-js: #e3a512; --ink-it: #1d8466;
  --font-display: "Archivo", "Helvetica Neue", Arial, sans-serif;
  --font-condensed: "Archivo Narrow", "Arial Narrow", sans-serif;
  --font-serif: "Fraunces", Georgia, serif;
  --font-mono: "Space Mono", ui-monospace, monospace;
  --radius-sm: 2px; --radius-md: 4px;
  --shadow-md: 0 2px 0 rgba(28,26,22,.06), 0 8px 18px rgba(60,40,10,.16);
}
/* Printed panel */
.panel { background: var(--color-surface); border: 2px solid var(--color-text); box-shadow: 6px 6px 0 var(--color-text); }
/* Chip / filter */
.chip { border: 1.5px solid var(--color-text); background: var(--color-surface); font: 700 12px var(--font-display); padding: 5px 9px; }
.chip.on { background: var(--color-text); color: var(--color-bg); }
/* Button */
.btn { border: 1.5px solid var(--color-text); background: var(--color-text); color: var(--color-bg); font: 700 13px var(--font-display); }
.btn:hover { transform: translateY(-1px); box-shadow: 3px 3px 0 var(--color-accent); }
.btn.ghost { background: transparent; color: var(--color-text); }
/* Meta line */
.cat { font: 11px var(--font-mono); color: var(--color-text-muted); }
```
Use `next/font/google` for Archivo, Archivo Narrow, Fraunces and Space Mono in the real app, not the
sketch's `@import`.

### Person scope and responsive containers (from 004/005)
```css
/* Any element tied to one person sets --c / --on; children read them */
.p-MW { --c: var(--ink-mw); --on: #f3ecdf; } .p-JG { --c: var(--ink-jg); --on: #f3ecdf; }
.p-JS { --c: var(--ink-js); --on: #1c1a16; } .p-IT { --c: var(--ink-it); --on: #f3ecdf; }
/* Respond to the content column, not the window */
#viewport { container-type: inline-size; }
@container (max-width: 640px) { /* phone layout */ }
```
Breakpoints used: 640 (phone), 760 (top bar wraps), 900/980 (two columns become one).

## HTML Structures
```html
<header class="masthead">            <!-- flex, space-between, border-bottom 2px ink -->
  <h1>Warwick Massive Tunage</h1>
  <div class="sub">Three crates. Six years. Dig in.</div>   <!-- Fraunces italic, muted -->
</header>
<div class="cat">WMT 033 · DEC 2026 · 16 tracks</div>
<div class="who"><span style="background:var(--ink-jg)">JG</span>…</div>   <!-- pick-order squares -->
```

## What to Avoid
- Generic dashboard styling: Inter, rounded cards, grey surfaces, shadcn defaults left unthemed.
- Using contributor colours for anything other than the contributor. Using year colours for people.
- White text on JS yellow (`#e3a512`). Always use ink.
- Large radii or soft blurred-only shadows. Shadows should feel printed and offset.

## Origin
Synthesized from sketches: 001, 002 (theme shared by all sketches); person-scope and container-query patterns from 004, 005
Source files available in: sources/themes/, sources/001-sleeve-identity/, sources/002-browse-sessions/
