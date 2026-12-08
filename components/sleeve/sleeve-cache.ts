// sleeve-cache.ts — client-only font gate, CORS image loader, sleeve painter
// and per-session canvas cache (D-08, D-09, D-10). The cached 512px canvas is
// what the grid, the crate textures and the gatefold all reuse. Every export
// throws when called without a DOM.

import { ARTWORK_SIZES, artworkUrl } from "@/lib/artwork";
import { printInk } from "@/lib/contributor-colors";
import {
  CANVAS_PX,
  FOOTER_Y,
  fitTitle,
  MOSAIC,
  MOSAIC_CAPACITY,
  MOSAIC_TILES,
  mosaicTracks,
  positionLabel,
  SLEEVE_UNITS,
  type SleeveSession,
  SPINE_X,
  STRIP,
  TILE,
  tileTreatment,
} from "@/lib/sleeve-layout";

const PAPER = "#f3ecdf";
const INK = "#1c1a16";
const MAX_IN_FLIGHT = 6;

function assertBrowser(): void {
  if (typeof document === "undefined") {
    throw new Error("sleeve-cache is client-only: no document available");
  }
}

/**
 * First family of a next/font CSS variable. next/font family names can be
 * hashed under webpack, so canvas code never hard-codes "Archivo".
 */
export function fontFamily(cssVar: string): string {
  assertBrowser();
  const first = getComputedStyle(document.documentElement)
    .getPropertyValue(cssVar)
    .split(",")[0]
    .trim();
  if (!first) return "sans-serif";
  return /^["']/.test(first) ? first : `"${first}"`;
}

const FAMILIES = {
  archivo: "--font-archivo",
  narrow: "--font-archivo-narrow",
  mono: "--font-space-mono",
} as const;

function font(
  weight: number,
  size: number,
  key: keyof typeof FAMILIES,
): string {
  const fallback = key === "mono" ? "monospace" : "sans-serif";
  return `${weight} ${size}px ${fontFamily(FAMILIES[key])}, ${fallback}`;
}

let fontsPromise: Promise<void> | null = null;
let fontsLoaded = false;

/** D-10: nothing paints until Archivo 900, Archivo Narrow 700 and Space Mono 400 are loaded. */
export function sleeveFontsReady(): Promise<void> {
  assertBrowser();
  if (!fontsPromise) {
    const a = fontFamily(FAMILIES.archivo);
    const n = fontFamily(FAMILIES.narrow);
    const m = fontFamily(FAMILIES.mono);
    fontsPromise = Promise.all([
      document.fonts.load(`900 100px ${a}`, "WMT 0123456789"),
      document.fonts.load(`700 10px ${n}`, "WARWICK MASSIVE TUNAGE"),
      document.fonts.load(`400 10px ${m}`, "WMT 0123456789 JANFEB"),
    ])
      .then(() => document.fonts.ready)
      .then(() => {
        fontsLoaded = true;
      })
      .catch(() => {
        // A font failure must not leave the grid blank: paint with fallbacks.
        fontsLoaded = true;
      });
  }
  return fontsPromise;
}

// ---- CORS image loader -----------------------------------------------------

const images = new Map<string, HTMLImageElement | "failed">();
const imageWaiters = new Map<string, Set<() => void>>();
const queued = new Set<string>();
const queue: string[] = [];
let inFlight = 0;

function settle(url: string, result: HTMLImageElement | "failed"): void {
  images.set(url, result);
  inFlight--;
  const waiters = imageWaiters.get(url);
  imageWaiters.delete(url);
  if (waiters) for (const w of waiters) w();
  pump();
}

function pump(): void {
  while (inFlight < MAX_IN_FLIGHT && queue.length > 0) {
    const url = queue.shift() as string;
    queued.delete(url);
    inFlight++;
    const img = new Image();
    // D-09: crossOrigin BEFORE src, so the canvas is never tainted.
    img.crossOrigin = "anonymous";
    img.onload = () => settle(url, img);
    img.onerror = () => settle(url, "failed");
    img.src = url;
  }
}

/** Current state of a URL; queues the load (and a repaint callback) when unseen. */
function imageFor(
  url: string,
  onReady: () => void,
): HTMLImageElement | "failed" | undefined {
  const known = images.get(url);
  if (known) return known;
  let waiters = imageWaiters.get(url);
  if (!waiters) {
    waiters = new Set();
    imageWaiters.set(url, waiters);
  }
  waiters.add(onReady);
  if (!queued.has(url)) {
    queued.add(url);
    queue.push(url);
    pump();
  }
  return undefined;
}

// ---- Painter -------------------------------------------------------------------

function text(
  g: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  fontString: string,
  fill: string,
  align: CanvasTextAlign = "left",
  spacing = 0,
): void {
  g.font = fontString;
  g.fillStyle = fill;
  g.textBaseline = "alphabetic";
  if (spacing === 0) {
    g.textAlign = align;
    g.fillText(s, x, y);
    return;
  }
  // The DOM lib types always include letterSpacing; older engines lack it.
  if ("letterSpacing" in (g as object)) {
    g.textAlign = align;
    g.letterSpacing = `${spacing}px`;
    g.fillText(s, x, y);
    g.letterSpacing = "0px";
    return;
  }
  // Per-character fallback for engines without ctx.letterSpacing.
  g.textAlign = "left";
  let total = 0;
  for (const ch of s) total += g.measureText(ch).width + spacing;
  let cx =
    align === "right" ? x - total : align === "center" ? x - total / 2 : x;
  for (const ch of s) {
    g.fillText(ch, cx, y);
    cx += g.measureText(ch).width + spacing;
  }
}

function pickSquares(
  g: CanvasRenderingContext2D,
  session: SleeveSession,
  x: number,
  y: number,
  size: number,
): void {
  session.pickOrder.forEach((who, i) => {
    const { ink, on } = printInk(who);
    const sx = x + i * (size + 4);
    g.fillStyle = ink;
    g.fillRect(sx, y, size, size);
    text(
      g,
      who,
      sx + size / 2,
      y + size * 0.68,
      font(900, size * 0.42, "archivo"),
      on,
      "center",
    );
  });
}

function tracksStamp(
  g: CanvasRenderingContext2D,
  session: SleeveSession,
): void {
  const n = session.trackCount;
  const label = `${n} ${n === 1 ? "TRACK" : "TRACKS"}`;
  const emptyTop = Math.ceil(n / MOSAIC_TILES) * TILE;
  const cy = emptyTop < MOSAIC ? (emptyTop + MOSAIC) / 2 : MOSAIC - 14;
  g.save();
  g.translate(MOSAIC / 2, cy);
  g.rotate((-5 * Math.PI) / 180);
  g.font = font(400, 13, "mono");
  const w = g.measureText(label).width + 16;
  g.fillStyle = PAPER;
  g.fillRect(-w / 2, -11, w, 22);
  g.strokeStyle = INK;
  g.lineWidth = 1.5;
  g.strokeRect(-w / 2, -11, w, 22);
  text(g, label, 0, 4.5, font(400, 13, "mono"), INK, "center");
  g.restore();
}

function drawTiles(
  g: CanvasRenderingContext2D,
  session: SleeveSession,
  repaint: () => void,
): void {
  const { colors } = session;
  const tracks = mosaicTracks(session);
  for (let i = 0; i < MOSAIC_CAPACITY; i++) {
    const x = (i % MOSAIC_TILES) * TILE;
    const y = Math.floor(i / MOSAIC_TILES) * TILE;
    const track = tracks[i];
    const treatment = tileTreatment(track);
    if (treatment === "empty") {
      g.fillStyle = colors.accent;
      g.globalAlpha = 0.25;
      g.fillRect(x, y, TILE, TILE);
      g.globalAlpha = 1;
      continue;
    }
    const { ink, on } = printInk(track.initials);
    let drawn = false;
    if (treatment === "art" && track.artwork) {
      const img = imageFor(
        artworkUrl(track.artwork, ARTWORK_SIZES.mosaic),
        repaint,
      );
      if (img && img !== "failed") {
        g.drawImage(img, x, y, TILE, TILE);
        drawn = true;
      }
    }
    if (!drawn) {
      // Picker colour first; repainted as each cover resolves.
      g.fillStyle = ink;
      g.fillRect(x, y, TILE, TILE);
      if (treatment === "youtube") {
        text(
          g,
          "▶ YT",
          x + TILE / 2,
          y + TILE / 2 + 4,
          font(900, Math.max(9, TILE * 0.16), "archivo"),
          on,
          "center",
        );
      } else {
        text(
          g,
          positionLabel(track.position, session.roundSize),
          x + TILE / 2,
          y + TILE / 2 + 3,
          font(400, 10, "mono"),
          on,
          "center",
        );
      }
    }
    g.fillStyle = ink;
    g.fillRect(x, y + TILE - STRIP, TILE, STRIP);
  }
}

function paintSleeve(
  canvas: HTMLCanvasElement,
  session: SleeveSession,
  repaint: () => void,
): void {
  const g = canvas.getContext("2d");
  if (!g) return;
  const { colors } = session;
  g.setTransform(
    CANVAS_PX / SLEEVE_UNITS,
    0,
    0,
    CANVAS_PX / SLEEVE_UNITS,
    0,
    0,
  );
  g.globalAlpha = 1;
  g.fillStyle = PAPER;
  g.fillRect(0, 0, SLEEVE_UNITS, SLEEVE_UNITS);
  g.fillStyle = colors.bg;
  g.fillRect(0, 0, SLEEVE_UNITS, SLEEVE_UNITS);

  drawTiles(g, session, repaint);
  if (session.trackCount < MOSAIC_CAPACITY) tracksStamp(g, session);

  // Vertical title spine, reading bottom to top, at most 2 lines.
  g.save();
  g.translate(287, 214);
  g.rotate(-Math.PI / 2);
  const measure = (s: string, size: number) => {
    g.font = font(900, size, "archivo");
    return g.measureText(s).width;
  };
  const fit = fitTitle(session.title, measure, {
    width: 204,
    maxSize: 34,
    maxHeight: SLEEVE_UNITS - SPINE_X - 17,
    maxLines: 2,
    minSize: 10,
  });
  fit.lines
    .slice()
    .reverse()
    .forEach((line, i) => {
      text(
        g,
        line,
        0,
        -i * fit.size * 0.92,
        font(900, fit.size, "archivo"),
        colors.fg,
      );
    });
  g.restore();

  // Footer band.
  const fy = FOOTER_Y + 21;
  text(
    g,
    "WARWICK MASSIVE TUNAGE",
    14,
    fy,
    font(700, 10.5, "narrow"),
    colors.fg,
    "left",
    2,
  );
  text(
    g,
    session.catalogue,
    286,
    fy,
    font(400, 10, "mono"),
    colors.fg,
    "right",
  );
  g.fillStyle = colors.fg;
  g.fillRect(14, FOOTER_Y + 27, 272, 1);
  pickSquares(g, session, 14, FOOTER_Y + 37, 24);
  text(
    g,
    session.dateLabel,
    286,
    FOOTER_Y + 55,
    font(400, 10, "mono"),
    colors.fg,
    "right",
  );
}

// ---- Per-session cache ---------------------------------------------------------

type Entry = { canvas: HTMLCanvasElement; scheduled: boolean };

const sleeves = new Map<number, Entry>();
const subscribers = new Map<number, Set<() => void>>();

function notify(sessionNumber: number): void {
  const subs = subscribers.get(sessionNumber);
  if (subs) for (const cb of subs) cb();
}

function schedulePaint(entry: Entry, session: SleeveSession): void {
  if (entry.scheduled) return;
  entry.scheduled = true;
  requestAnimationFrame(() => {
    entry.scheduled = false;
    paintSleeve(entry.canvas, session, () => schedulePaint(entry, session));
    notify(session.sessionNumber);
  });
}

function begin(entry: Entry, session: SleeveSession): void {
  // Tiles first (picker colours), then each resolved image repaints.
  paintSleeve(entry.canvas, session, () => schedulePaint(entry, session));
  notify(session.sessionNumber);
}

/**
 * The cached 512px sleeve canvas for a session. Created on first call; painted
 * once the shop fonts are loaded and repainted as each cover resolves.
 */
export function getSleeve(session: SleeveSession): HTMLCanvasElement {
  assertBrowser();
  let entry = sleeves.get(session.sessionNumber);
  if (!entry) {
    const canvas = document.createElement("canvas");
    canvas.width = CANVAS_PX;
    canvas.height = CANVAS_PX;
    entry = { canvas, scheduled: false };
    sleeves.set(session.sessionNumber, entry);
    const created = entry;
    if (fontsLoaded) begin(created, session);
    else void sleeveFontsReady().then(() => begin(created, session));
  }
  return entry.canvas;
}

/** Repaint notifications for one session's sleeve; returns an unsubscribe. */
export function subscribeSleeve(
  sessionNumber: number,
  cb: () => void,
): () => void {
  assertBrowser();
  let subs = subscribers.get(sessionNumber);
  if (!subs) {
    subs = new Set();
    subscribers.set(sessionNumber, subs);
  }
  subs.add(cb);
  return () => {
    subs.delete(cb);
  };
}
