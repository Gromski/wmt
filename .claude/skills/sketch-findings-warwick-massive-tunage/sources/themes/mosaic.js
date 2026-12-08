// Shared label-house MOSAIC sleeve renderer (winner of sketch 003). Canvas 2D so web fonts render.
// window.WMTMosaic = { canvas(s, px), paint(canvas, s), artUrl(s, t, size), yearColour(s), YEAR_COLOURS, INK, ready }
// Needs: wmt-data.js, wmt-artwork.js, sleeves.js (for catNo/monthYear/pickOrder/year).
(function () {
  const W = window.WMTSleeves;
  const ART = window.WMT_ART || {};
  const INK = W.INK;
  const PAPER = "#f3ecdf", BLACK = "#1c1a16";
  const YEAR_COLOURS = {
    2021: { bg: "#2747b0", fg: PAPER, accent: "#e3a512" },
    2022: { bg: "#d9412b", fg: PAPER, accent: BLACK },
    2023: { bg: "#1d8466", fg: PAPER, accent: "#e3a512" },
    2024: { bg: "#e3a512", fg: BLACK, accent: "#d9412b" },
    2025: { bg: "#5b3a8c", fg: PAPER, accent: "#e3a512" },
    2026: { bg: BLACK, fg: PAPER, accent: "#d9412b" },
  };
  const yearColour = (s) => YEAR_COLOURS[W.year(s)] || YEAR_COLOURS[2021];

  const imgCache = new Map();
  const artUrl = (s, t, size) => (ART[`${s.n}-${t.p}`] ? ART[`${s.n}-${t.p}`].replaceAll("{s}", size) : null);
  function artImg(s, t, size, onReady) {
    const url = artUrl(s, t, size);
    if (!url) return null;
    let e = imgCache.get(url);
    if (!e) {
      const img = new Image();
      img.crossOrigin = "anonymous";
      e = { img, ok: false, waiters: new Set() };
      img.onload = () => { e.ok = true; e.waiters.forEach((f) => f()); e.waiters.clear(); };
      img.src = url;
      imgCache.set(url, e);
    }
    if (!e.ok && onReady) e.waiters.add(onReady);
    return e.ok ? e.img : null;
  }

  function wrapWords(text, maxChars) {
    const lines = [];
    let cur = "";
    for (const w of text.split(/\s+/)) {
      if (!cur) cur = w;
      else if ((cur + " " + w).length <= maxChars) cur += " " + w;
      else { lines.push(cur); cur = w; }
    }
    if (cur) lines.push(cur);
    return lines;
  }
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
  function txt(g, s, x, y, font, fill, align = "left", spacing = "0px") {
    g.font = font; g.fillStyle = fill; g.textAlign = align; g.letterSpacing = spacing;
    g.fillText(s, x, y);
    g.letterSpacing = "0px";
  }
  function pickSquares(g, s, x, y, size) {
    W.pickOrder(s).forEach((who, i) => {
      g.fillStyle = INK[who];
      g.fillRect(x + i * (size + 4), y, size, size);
      txt(g, who, x + i * (size + 4) + size / 2, y + size * 0.68, `800 ${size * 0.42}px Archivo`, who === "JS" ? BLACK : PAPER, "center");
    });
  }
  function ytTile(g, t, x, y, w, h) {
    g.fillStyle = INK[t.by] || "#888";
    g.fillRect(x, y, w, h);
    txt(g, "▶ YT", x + w / 2, y + h / 2 + 4, `800 ${Math.max(9, w * 0.16)}px Archivo`, t.by === "JS" ? BLACK : PAPER, "center");
  }

  function drawMosaic(g, s, redraw) {
    const c = yearColour(s);
    g.fillStyle = c.bg; g.fillRect(0, 0, 300, 300);
    const tile = 225 / 4;
    for (let i = 0; i < 16; i++) {
      const x = (i % 4) * tile, y = Math.floor(i / 4) * tile, t = s.tracks[i];
      if (!t) { g.fillStyle = c.accent; g.globalAlpha = 0.25; g.fillRect(x, y, tile, tile); g.globalAlpha = 1; continue; }
      const img = artImg(s, t, 160, redraw);
      if (img) g.drawImage(img, x, y, tile, tile);
      else if (t.yt) ytTile(g, t, x, y, tile, tile);
      else { g.fillStyle = "#00000022"; g.fillRect(x, y, tile, tile); }
      g.fillStyle = INK[t.by] || "#888";
      g.fillRect(x, y + tile - 4, tile, 4);
    }
    g.save();
    g.translate(287, 214);
    g.rotate(-Math.PI / 2);
    const f = fit(g, s.title, 204, 34, 58, 2);
    f.lines.slice().reverse().forEach((l, i) => txt(g, l, 0, -i * f.size * 0.92, `900 ${f.size}px Archivo`, c.fg));
    g.restore();
    txt(g, "WARWICK MASSIVE TUNAGE", 14, 246, "700 10.5px 'Archivo Narrow'", c.fg, "left", "2px");
    txt(g, W.catNo(s), 286, 246, "400 10px 'Space Mono'", c.fg, "right");
    g.fillStyle = c.fg; g.fillRect(14, 252, 272, 1.2);
    pickSquares(g, s, 14, 262, 24);
    txt(g, W.monthYear(s), 286, 280, "400 10px 'Space Mono'", c.fg, "right");
  }

  function paint(canvas, s) {
    const g = canvas.getContext("2d");
    const px = canvas.width;
    g.setTransform(px / 300, 0, 0, px / 300, 0, 0);
    g.clearRect(0, 0, 300, 300);
    let pending = false;
    const again = () => { if (pending) return; pending = true; requestAnimationFrame(() => { pending = false; if (canvas._s === s) paint(canvas, s); }); };
    canvas._s = s;
    drawMosaic(g, s, again);
  }
  function canvas(s, px = 600) {
    const c = document.createElement("canvas");
    c.width = c.height = px;
    c.className = "mosaic";
    paint(c, s);
    return c;
  }

  const ready = Promise.all(["900 100px Archivo", "800 100px Archivo", "700 100px 'Archivo Narrow'", "400 100px 'Space Mono'"].map((f) => document.fonts.load(f)))
    .then(() => document.fonts.ready)
    .catch(() => {});

  window.WMTMosaic = { canvas, paint, artUrl, yearColour, YEAR_COLOURS, INK, PAPER, BLACK, ready };
})();
