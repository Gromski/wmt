# Sleeves & Artwork

## Design Decisions
- **Every session has a sleeve, and the sleeve is its identity** (001 winner: *Label house*). It is a
  house style, like a record label's, built from the session's own data:
  - year colour background;
  - a header with "WARWICK MASSIVE TUNAGE" and the catalogue number above a rule;
  - the title in Archivo 900 uppercase, scaled to fit;
  - pick-order squares in each contributor's colour;
  - the month and year in Space Mono.
- **Sleeve titles are hand-written short titles** (`WMT_TITLES` in `sources/themes/wmt-data.js`, e.g.
  33 "A Night Out in London"), not the long theme text. The theme text goes in the release view as
  Fraunces italic. The app will need a `sleeve_title` field (or similar) on sessions.
- **Real album artwork, in a mosaic** (003 winner: *Mosaic*):
  - Layout on a 300-unit sleeve:
    - a 4×4 grid of the 16 picks' Apple Music covers fills the top-left 225×225;
    - a spine down the right-hand side (x 225–300) carries the title vertically, reading bottom to top,
      in up to 2 lines;
    - a footer band across the bottom (y 225–300) holds the brand, catalogue number, rule, pick-order
      squares and date.
  - Each cover tile has a 4px strip along its bottom in the colour of the person who picked it.
  - YouTube-only picks with no art get a "▶ YT" tile in the picker's colour.
  - Sessions with fewer than 16 tracks (e.g. 32 has 12; Jon was absent) leave empty tiles tinted with
    the year accent at 25%.
  - *Open idea:* a "12 TRACKS" stamp to fill the gap.
- **Titles are measured, not estimated.** Fit them using canvas `measureText` with the real font
  (Archivo 900), trying word-wrap budgets and keeping the largest size that fits the width, height and
  line limits. Estimating by character count overflowed.
- **Artwork source.**
  - Apple catalog song `attributes.artwork.url` is a template with `{w}x{h}`; the sketch used the public
    iTunes Lookup `artworkUrl100` with `100x100bb` replaced by `{s}x{s}bb`.
  - The build should store an `artwork_url` template on `tracks` during the Apple Music import, the same
    pass that already fetches catalog songs.
  - `is1-ssl.mzstatic.com` sends `access-control-allow-origin: *`, so `crossOrigin="anonymous"` images
    work in canvas and WebGL without tainting.
  - Request sizes: 160px for mosaic tiles, 80px for tracklist thumbs, 600px for any hero use.

## Canvas Patterns (sleeve renderer)
Draw sleeves with **Canvas 2D at 512px**, scaled from a 300-unit design space. Canvas can use loaded web
fonts; SVG drawn as an `<img>` cannot. Wait for the fonts first (`document.fonts.load("900 100px Archivo")` …),
then paint, and repaint each sleeve when its images load.

```js
g.setTransform(512 / 300, 0, 0, 512 / 300, 0, 0);
// 4×4 mosaic
const tile = 225 / 4;
tracks.slice(0, 16).forEach((t, i) => {
  const x = (i % 4) * tile, y = Math.floor(i / 4) * tile;
  const img = artImg(t, 160, repaint);            // cached Image, crossOrigin="anonymous"
  if (img) g.drawImage(img, x, y, tile, tile); else if (t.yt) ytTile(g, t, x, y, tile, tile);
  g.fillStyle = INK[t.by]; g.fillRect(x, y + tile - 4, tile, 4);   // who picked it
});
// Vertical title on the spine
g.save(); g.translate(287, 214); g.rotate(-Math.PI / 2);
const f = fit(g, title, 204, 34, 58, 2);          // width, maxSize, maxHeight, maxLines
f.lines.slice().reverse().forEach((l, i) => text(l, 0, -i * f.size * 0.92, `900 ${f.size}px Archivo`));
g.restore();
// Footer: brand (Archivo Narrow 700 10.5px, 2px tracking) · catNo (Space Mono) · rule at y 252 ·
// pick squares 24px at y 262 · date right-aligned at y 280
```
`fit()`:
```js
function fit(g, title, width, maxSize, maxHeight, maxLines = 4) {
  g.font = "900 100px Archivo";
  let best = null;
  for (let budget = 4; budget <= 30; budget++) {
    const lines = wrapWords(title.toUpperCase(), budget);
    if (lines.length > maxLines) continue;
    const widest = Math.max(...lines.map((l) => g.measureText(l).width / 100));
    const size = Math.min(maxSize, width / widest, maxHeight / (lines.length * 0.95));
    if (!best || size > best.size) best = { lines, size };
  }
  return best;
}
```
The same renderer output works as a Three.js `CanvasTexture` (`colorSpace = SRGBColorSpace`) and, via
`canvas.toDataURL()`, as a flat thumbnail. A React port would be a `<SleeveCanvas session>` component or
a server-rendered image route.

## HTML Structures
The tracklist in the release view has an artwork thumbnail per track:
```html
<ol class="tracks">
  <li style="--ink: var(--ink-jg)">                 <!-- 4px left border in the picker's colour -->
    <span class="art"><img src="…/80x80bb.jpg" alt="" loading="lazy"></span>
    <span class="t">Hurt You So (S&amp;M Mix)<em>Jonny L</em><small>Warehouse Anthems · 1995</small></span>
    <span class="d"><b>JS</b>5:46</span>             <!-- initials + duration (or "YT") -->
  </li>
</ol>
```
Grid: `40px 1fr auto`, dashed bottom borders, artist in Fraunces italic, album and year in Space Mono.

## What to Avoid
- **The generative record (001-B) and the zine/ransom style (001-C).** Both are striking, but the zine
  is too busy at thumbnail size and the generative one is less readable than label house.
- **Four openers (003-B):** a fanned row of each person's first pick. It lost to the mosaic, which shows
  the whole session.
- **Cover star (003-C):** one duotoned cover. It singled out one person's pick as the face of a shared session.
- Rendering sleeve SVG into an `<img>` or texture: web fonts silently fall back to system fonts.
- Estimating text width from character counts. Measure with the real font.

## Origin
Synthesized from sketches: 001 (label house), 003 (mosaic)
Source files available in: sources/001-sleeve-identity/, sources/003-crate-dig/ (see `drawMosaic`),
sources/themes/sleeves.js (SVG label-house renderer), sources/themes/wmt-artwork.js
