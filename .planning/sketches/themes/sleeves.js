// Generative sleeve art for WMT sketches. Every sleeve is built from the session's real data
// (number, title, date, pick order, the 16 picks with their durations and genres) — no album art.
// Exposes window.WMTSleeves = { render(style, session), pickOrder, catNo, year, INK, tracklistHTML, STYLES }.
(function () {
  const INK = { MW: "#d9412b", JG: "#2747b0", JS: "#e3a512", IT: "#1d8466" };
  const PAPER = "#f3ecdf";
  const BLACK = "#1c1a16";
  const YEAR_COLOURS = {
    2021: { bg: "#2747b0", fg: PAPER, accent: "#e3a512" },
    2022: { bg: "#d9412b", fg: PAPER, accent: BLACK },
    2023: { bg: "#1d8466", fg: PAPER, accent: "#e3a512" },
    2024: { bg: "#e3a512", fg: BLACK, accent: "#d9412b" },
    2025: { bg: "#5b3a8c", fg: PAPER, accent: "#e3a512" },
    2026: { bg: BLACK, fg: PAPER, accent: "#d9412b" },
  };

  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  function rng(seed) {
    let t = seed * 2654435761 >>> 0;
    return () => {
      t += 0x6d2b79f5;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  const catNo = (s) => `WMT ${String(s.n).padStart(3, "0")}`;
  const year = (s) => (s.date ? Number(s.date.slice(0, 4)) : 2021);
  const monthYear = (s) =>
    s.date ? new Date(s.date).toLocaleDateString("en-GB", { month: "short", year: "numeric" }).toUpperCase() : "";

  function pickOrder(s) {
    const seen = [];
    for (const t of s.tracks) if (t.by && !seen.includes(t.by)) seen.push(t.by);
    return seen;
  }

  // Greedy word wrap by character budget.
  function wrap(text, maxChars) {
    const words = text.split(/\s+/);
    const lines = [];
    let cur = "";
    for (const w of words) {
      if (!cur) cur = w;
      else if ((cur + " " + w).length <= maxChars) cur += " " + w;
      else {
        lines.push(cur);
        cur = w;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  // Real text measurement (Archivo 900) via canvas, so titles never overflow the sleeve.
  const ctx = document.createElement("canvas").getContext("2d");
  function measure(text, family = 'Archivo, "Helvetica Neue", Arial, sans-serif', weight = 900) {
    ctx.font = `${weight} 100px ${family}`;
    return ctx.measureText(text).width / 100; // width per 1px of font size
  }

  function fitTitle(title, width, maxSize, maxHeight = 190) {
    let best = null;
    for (let budget = 4; budget <= 26; budget++) {
      const lines = wrap(title.toUpperCase(), budget);
      const widest = Math.max(...lines.map((l) => measure(l)));
      const size = Math.min(maxSize, width / widest, maxHeight / (lines.length * 0.95));
      if (!best || size > best.size) best = { lines, size };
    }
    return best;
  }

  // ---------- Style A: label house (typographic, colour by year) ----------
  function labelSleeve(s) {
    const c = YEAR_COLOURS[year(s)] || YEAR_COLOURS[2021];
    const order = pickOrder(s);
    const layout = s.n % 3;
    const id = `a${s.n}`;
    let body = "";

    const header = `
      <text x="18" y="28" font-family="Archivo Narrow, Arial Narrow, sans-serif" font-weight="700" font-size="11" letter-spacing="2" fill="${c.fg}">WARWICK MASSIVE TUNAGE</text>
      <text x="282" y="28" text-anchor="end" font-family="Space Mono, monospace" font-size="10" fill="${c.fg}">${catNo(s)}</text>
      <line x1="18" y1="36" x2="282" y2="36" stroke="${c.fg}" stroke-width="1.2"/>`;

    const initials = order
      .map(
        (who, i) => `
        <rect x="${18 + i * 30}" y="256" width="26" height="26" fill="${INK[who]}" stroke="${c.fg}" stroke-width="${INK[who] === c.bg ? 1.5 : 0}"/>
        <text x="${31 + i * 30}" y="274" text-anchor="middle" font-family="Archivo, sans-serif" font-weight="800" font-size="11" fill="${who === "JS" ? BLACK : PAPER}">${who}</text>`,
      )
      .join("");
    const date = `<text x="282" y="276" text-anchor="end" font-family="Space Mono, monospace" font-size="10" fill="${c.fg}">${esc(monthYear(s))}</text>`;

    if (layout === 0) {
      const t = fitTitle(s.title, 264, 64, 180);
      body = t.lines
        .map(
          (l, i) =>
            `<text x="16" y="${70 + t.size * 0.82 + i * t.size * 0.92}" font-family="Archivo, sans-serif" font-weight="900" font-size="${t.size.toFixed(1)}" letter-spacing="-1" fill="${c.fg}">${esc(l)}</text>`,
        )
        .join("");
    } else if (layout === 1) {
      body = `
        <text x="300" y="250" text-anchor="end" font-family="Archivo, sans-serif" font-weight="900" font-size="230" fill="none" stroke="${c.accent}" stroke-width="3" letter-spacing="-12">${s.n}</text>`;
      const t = fitTitle(s.title, 210, 34, 120);
      body += t.lines
        .map(
          (l, i) =>
            `<text x="18" y="${66 + i * t.size * 0.95}" font-family="Archivo, sans-serif" font-weight="900" font-size="${t.size.toFixed(1)}" fill="${c.fg}">${esc(l)}</text>`,
        )
        .join("");
    } else {
      // Blocky split: colour band + paper band, title on paper.
      const t = fitTitle(s.title, 256, 46, 110);
      const blockH = 40 + t.lines.length * t.size * 0.95;
      body = `<rect x="0" y="${236 - blockH}" width="300" height="${blockH}" fill="${PAPER}"/>
        <rect x="0" y="${236 - blockH}" width="12" height="${blockH}" fill="${c.accent}"/>`;
      body += t.lines
        .map(
          (l, i) =>
            `<text x="26" y="${236 - blockH + 20 + t.size * 0.82 + i * t.size * 0.95}" font-family="Archivo, sans-serif" font-weight="900" font-size="${t.size.toFixed(1)}" fill="${BLACK}">${esc(l)}</text>`,
        )
        .join("");
      body += `<circle cx="236" cy="${(236 - blockH) / 2 + 30}" r="${Math.min(48, (236 - blockH) / 2 - 8)}" fill="none" stroke="${c.accent}" stroke-width="10"/>`;
    }

    return svg(id, c.bg, header + body + initials + date);
  }

  // ---------- Style B: generative — the 16 picks as a record ----------
  function arc(cx, cy, r0, r1, a0, a1) {
    const p = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const [x0, y0] = p(r1, a0), [x1, y1] = p(r1, a1), [x2, y2] = p(r0, a1), [x3, y3] = p(r0, a0);
    return `M${x0.toFixed(2)},${y0.toFixed(2)} A${r1},${r1} 0 ${large} 1 ${x1.toFixed(2)},${y1.toFixed(2)} L${x2.toFixed(2)},${y2.toFixed(2)} A${r0},${r0} 0 ${large} 0 ${x3.toFixed(2)},${y3.toFixed(2)} Z`;
  }

  function generativeSleeve(s) {
    const r = rng(s.n);
    const order = pickOrder(s);
    const per = Math.max(1, order.length);
    const rounds = Math.ceil(s.tracks.length / per);
    const cx = 150, cy = 146;
    const rot = r() * Math.PI * 2;
    const bg = s.n % 2 ? PAPER : "#e6dcc8";
    let shapes = "";
    // Faint grooves
    for (let g = 22; g < 128; g += 4) shapes += `<circle cx="${cx}" cy="${cy}" r="${g}" fill="none" stroke="${BLACK}" stroke-opacity="0.06" stroke-width="0.6"/>`;
    s.tracks.forEach((t, i) => {
      const round = Math.floor(i / per);
      const slot = i % per;
      const band = 96 / Math.max(rounds, 4);
      const r0 = 30 + round * band + 2;
      const r1 = r0 + band - 4;
      const span = (Math.PI * 2) / per;
      const frac = t.d ? Math.min(1, Math.max(0.25, t.d / 420000)) : 0.35;
      const a0 = rot + slot * span + 0.04;
      const a1 = a0 + (span - 0.08) * frac;
      const fill = INK[t.by] || BLACK;
      shapes += `<path d="${arc(cx, cy, r0, r1, a0, a1)}" fill="${fill}" fill-opacity="${t.yt ? 0.45 : 0.95}"/>`;
      // Duration tick past the arc end
      if (t.d && t.d > 360000) shapes += `<path d="${arc(cx, cy, r1 - 2, r1, a1 + 0.03, a1 + 0.09)}" fill="${BLACK}"/>`;
    });
    // Centre label
    shapes += `<circle cx="${cx}" cy="${cy}" r="24" fill="${BLACK}"/>
      <text x="${cx}" y="${cy + 7}" text-anchor="middle" font-family="Archivo, sans-serif" font-weight="900" font-size="20" fill="${PAPER}">${s.n}</text>
      <circle cx="${cx}" cy="${cy}" r="2.2" fill="${bg}"/>`;
    const text = `
      <text x="16" y="24" font-family="Space Mono, monospace" font-size="9.5" fill="${BLACK}">${catNo(s)}</text>
      <text x="284" y="24" text-anchor="end" font-family="Space Mono, monospace" font-size="9.5" fill="${BLACK}">${esc(monthYear(s))}</text>
      <text x="16" y="284" font-family="Archivo, sans-serif" font-weight="800" font-size="13" fill="${BLACK}">${esc(s.title)}</text>`;
    return svg(`b${s.n}`, bg, shapes + text);
  }

  // ---------- Style C: zine / print — halftone, ransom type, stamp ----------
  function zineSleeve(s) {
    const r = rng(s.n + 7);
    const id = `c${s.n}`;
    const spot = Object.values(INK)[s.n % 4];
    const darker = BLACK;
    const order = pickOrder(s);
    const defs = `
      <defs>
        <pattern id="${id}-dots" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(${15 + r() * 30})">
          <circle cx="3.5" cy="3.5" r="1.6" fill="${darker}" fill-opacity="0.22"/>
        </pattern>
        <filter id="${id}-grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="${s.n}"/><feColorMatrix values="0 0 0 0 0.1  0 0 0 0 0.08  0 0 0 0 0.05  0 0 0 0.35 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
        <filter id="${id}-rough"><feTurbulence type="fractalNoise" baseFrequency="0.35" numOctaves="2" seed="${s.n}"/><feDisplacementMap in="SourceGraphic" scale="2.5"/></filter>
      </defs>`;
    let body = `<rect width="300" height="300" fill="url(#${id}-dots)"/>`;
    // Halftone moon
    body += `<circle cx="${210 + r() * 40}" cy="${70 + r() * 40}" r="${60 + r() * 25}" fill="${PAPER}" fill-opacity="0.9"/>
      <circle cx="${210 + r() * 40}" cy="${70 + r() * 40}" r="${50 + r() * 25}" fill="url(#${id}-dots)"/>`;
    // Ransom-note title
    const words = s.title.toUpperCase().split(/\s+/);
    const fonts = ["Archivo, sans-serif", "Fraunces, Georgia, serif", "Space Mono, monospace", "Archivo Narrow, sans-serif"];
    let x = 16, y = 150;
    words.forEach((w, i) => {
      let size = 22 + r() * 12;
      const fam = fonts[i % fonts.length];
      const per = measure(w, fam, 800);
      size = Math.min(size, 250 / per);
      const wPx = per * size + 12;
      if (x + wPx > 286 && x > 16) {
        x = 16;
        y += 44;
      }
      const boxFill = [PAPER, BLACK, INK[order[i % order.length]] || BLACK][Math.floor(r() * 3)];
      const txtFill = boxFill === PAPER ? BLACK : PAPER;
      const rot = (r() - 0.5) * 8;
      body += `<g transform="rotate(${rot.toFixed(1)} ${x + wPx / 2} ${y})" filter="url(#${id}-rough)">
        <rect x="${x}" y="${y - size * 0.95}" width="${wPx}" height="${size * 1.25}" fill="${boxFill}"/>
        <text x="${x + 6}" y="${y}" font-family="${fam}" font-weight="800" font-size="${size.toFixed(1)}" fill="${txtFill}">${esc(w)}</text></g>`;
      x += wPx + 6;
    });
    // Tape strip
    body += `<rect x="${90 + r() * 60}" y="-6" width="90" height="26" fill="#f6eecb" fill-opacity="0.75" transform="rotate(${(r() - 0.5) * 16} 150 8)"/>`;
    // Rubber stamp
    const sx = 64, sy = 250;
    body += `<g transform="rotate(${-14 + r() * 10} ${sx} ${sy})" filter="url(#${id}-rough)" opacity="0.92">
        <circle cx="${sx}" cy="${sy}" r="36" fill="none" stroke="${BLACK}" stroke-width="3"/>
        <circle cx="${sx}" cy="${sy}" r="29" fill="none" stroke="${BLACK}" stroke-width="1"/>
        <text x="${sx}" y="${sy - 8}" text-anchor="middle" font-family="Space Mono, monospace" font-size="8" font-weight="700" fill="${BLACK}">SESSION</text>
        <text x="${sx}" y="${sy + 12}" text-anchor="middle" font-family="Archivo, sans-serif" font-weight="900" font-size="22" fill="${BLACK}">Nº${s.n}</text>
      </g>
      <text x="284" y="286" text-anchor="end" font-family="Space Mono, monospace" font-size="9" fill="${BLACK}">${esc(monthYear(s))} · ${order.join(" ")}</text>`;
    body += `<rect width="300" height="300" filter="url(#${id}-grain)" fill="${BLACK}" opacity="0.5"/>`;
    return svg(id, spot, defs + body);
  }

  function svg(id, bg, inner) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300" class="sleeve-svg" data-id="${id}" role="img"><rect width="300" height="300" fill="${bg}"/>${inner}</svg>`;
  }

  const STYLES = {
    label: { name: "Label house", fn: labelSleeve },
    generative: { name: "Generative record", fn: generativeSleeve },
    zine: { name: "Zine / print", fn: zineSleeve },
  };

  function render(style, s) {
    return (STYLES[style] || STYLES.label).fn(s);
  }

  function fmtDur(ms) {
    if (!ms) return "—";
    const sec = Math.round(ms / 1000);
    return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
  }

  function tracklistHTML(s) {
    const names = window.WMT_CONTRIBUTORS || {};
    return `<ol class="tracklist">${s.tracks
      .map(
        (t) => `<li>
          <span class="tl-pos">${String.fromCharCode(65 + Math.floor((t.p - 1) / 4))}${((t.p - 1) % 4) + 1}</span>
          <span class="tl-who" style="background:${INK[t.by] || "#888"}" title="${esc(names[t.by] || "")}">${esc(t.by || "?")}</span>
          <span class="tl-title">${esc(t.t)}<em>${esc(t.a)}</em></span>
          <span class="tl-dur">${t.yt ? "YT" : fmtDur(t.d)}</span>
        </li>`,
      )
      .join("")}</ol>`;
  }

  window.WMTSleeves = { render, pickOrder, catNo, year, monthYear, INK, STYLES, tracklistHTML, fmtDur, esc };
})();
