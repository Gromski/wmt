// sleeve-layout.ts — pure sleeve model, builder, geometry, title fit and tile
// rules (D-05..D-10). No DOM, no I/O: the painter in
// components/sleeve/sleeve-cache.ts consumes these, and the tests run bare
// under tsx, so imports stay relative.

import { isAppleArtworkTemplate } from "./artwork";
import { catalogueNumber, deriveSleeveTitle, MONTHS } from "./sleeve-title";
import { type YearColors, yearColors } from "./year-colors";

export type SleeveTrack = {
  position: number;
  title: string;
  artistName: string;
  initials: string | null;
  /**
   * Apple artwork template ({w}x{h}); sized at paint time via artworkUrl().
   * Allow-listed in buildSleeveSession, the single read boundary for the
   * sleeve canvas/cache, crate-scene textures, TracklistPanel, Gatefold,
   * FlightOverlay/FlightDisc and CrateView's cover prefetch. A value that
   * fails the mzstatic check is null here and is treated like missing art.
   */
  artwork: string | null;
  youtube: boolean;
};

export type SleeveSession = {
  sessionNumber: number;
  catalogue: string;
  title: string;
  year: number;
  dateLabel: string;
  colors: YearColors;
  pickOrder: string[];
  roundSize: number;
  trackCount: number;
  /** EVERY track of the session; the mosaic draws only the first 16. */
  tracks: SleeveTrack[];
};

export type SleeveInput = {
  sessionNumber: number;
  theme: string;
  dateMs: number | null;
  tracks: {
    position: number;
    title: string;
    artistName: string;
    initials: string | null;
    artworkUrl: string | null;
    youtubeUrl: string | null;
  }[];
};

// ---- Geometry (300-unit design space drawn at CANVAS_PX) ------------------

export const SLEEVE_UNITS = 300;
export const CANVAS_PX = 512;
export const MOSAIC = 225;
export const MOSAIC_TILES = 4;
export const TILE = MOSAIC / MOSAIC_TILES;
export const STRIP = 4;
export const SPINE_X = MOSAIC;
export const FOOTER_Y = MOSAIC;
export const MOSAIC_CAPACITY = MOSAIC_TILES * MOSAIC_TILES;

function dateLabelFor(dateMs: number | null): string {
  if (dateMs === null) return "DATE TBD";
  const d = new Date(dateMs);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function buildSleeveSession(
  input: SleeveInput,
  fallbackYear: number = new Date().getUTCFullYear(),
): SleeveSession {
  const sorted = [...input.tracks].sort((a, b) => a.position - b.position);
  const tracks: SleeveTrack[] = sorted.map((t) => ({
    position: t.position,
    title: t.title,
    artistName: t.artistName,
    initials: t.initials,
    artwork:
      t.artworkUrl !== null && isAppleArtworkTemplate(t.artworkUrl)
        ? t.artworkUrl
        : null,
    youtube: t.youtubeUrl !== null && t.youtubeUrl !== "",
  }));

  const pickOrder: string[] = [];
  for (const t of tracks) {
    if (t.initials && !pickOrder.includes(t.initials)) {
      pickOrder.push(t.initials);
    }
  }

  const year =
    input.dateMs === null
      ? fallbackYear
      : new Date(input.dateMs).getUTCFullYear();

  return {
    sessionNumber: input.sessionNumber,
    catalogue: catalogueNumber(input.sessionNumber),
    title: deriveSleeveTitle(input.theme, input.sessionNumber, input.dateMs),
    year,
    dateLabel: dateLabelFor(input.dateMs),
    // Throws for a year without a colour: the build fails loudly (UI-SPEC).
    colors: yearColors(year),
    pickOrder,
    roundSize: pickOrder.length || 4,
    trackCount: tracks.length,
    tracks,
  };
}

/** The only tracks the mosaic draws: the first 16. */
export function mosaicTracks(session: SleeveSession): SleeveTrack[] {
  return session.tracks.slice(0, MOSAIC_CAPACITY);
}

/**
 * Side/position label. Positions inside the first four rounds read A1..D4
 * (A1..D3 with three pickers); later positions are the bonus side E1, E2...
 */
export function positionLabel(position: number, roundSize: number): string {
  const idx = position - 1;
  if (idx < 4 * roundSize) {
    const round = Math.floor(idx / roundSize);
    return `${"ABCD"[round]}${(idx % roundSize) + 1}`;
  }
  return `E${idx - 4 * roundSize + 1}`;
}

export type TileTreatment = "empty" | "art" | "youtube" | "missing";

export function tileTreatment(track: SleeveTrack | undefined): TileTreatment {
  if (!track) return "empty";
  if (track.artwork) return "art";
  if (track.youtube) return "youtube";
  return "missing";
}

// ---- Title wrapping and fitting ------------------------------------------

/** Greedy word wrap at maxChars; "\n" is a forced break. */
export function wrapWords(text: string, maxChars: number): string[] {
  const lines: string[] = [];
  for (const para of text.split("\n")) {
    let cur = "";
    for (const w of para.split(/\s+/).filter(Boolean)) {
      if (!cur) cur = w;
      else if (`${cur} ${w}`.length <= maxChars) cur += ` ${w}`;
      else {
        lines.push(cur);
        cur = w;
      }
    }
    if (cur) lines.push(cur);
  }
  return lines;
}

export type FitOptions = {
  width: number;
  maxSize: number;
  maxHeight: number;
  maxLines?: number;
  minSize: number;
};

export type Measure = (text: string, size: number) => number;

function ellipsize(
  text: string,
  size: number,
  width: number,
  measure: Measure,
) {
  let t = text.replace(/…$/, "");
  while (t.length > 0 && measure(`${t}…`, size) > width) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

/** Width-driven wrap at a fixed size; over-long words are split by character. */
function wrapToWidth(
  text: string,
  size: number,
  width: number,
  measure: Measure,
): string[] {
  const lines: string[] = [];
  for (const para of text.split("\n")) {
    let cur = "";
    for (const w of para.split(/\s+/).filter(Boolean)) {
      const trial = cur ? `${cur} ${w}` : w;
      if (measure(trial, size) <= width) {
        cur = trial;
        continue;
      }
      if (cur) lines.push(cur);
      cur = "";
      let rest = w;
      while (measure(rest, size) > width && rest.length > 1) {
        let n = rest.length - 1;
        while (n > 1 && measure(rest.slice(0, n), size) > width) n--;
        lines.push(rest.slice(0, n));
        rest = rest.slice(n);
      }
      cur = rest;
    }
    if (cur) lines.push(cur);
  }
  return lines;
}

/**
 * Port of the sketch's fit(). Tries wrap budgets 4..30 and keeps the largest
 * size at >= minSize within maxLines. NEVER returns null (RESEARCH Pitfall 7):
 * when nothing fits it lays the text out at minSize and truncates the last
 * line with an ellipsis.
 */
export function fitTitle(
  title: string,
  measure: Measure,
  opts: FitOptions,
): { lines: string[]; size: number } {
  const maxLines = opts.maxLines ?? 4;
  const text = title.toUpperCase();
  let best: { lines: string[]; size: number } | null = null;
  for (let budget = 4; budget <= 30; budget++) {
    const lines = wrapWords(text, budget);
    if (lines.length === 0 || lines.length > maxLines) continue;
    const widest = Math.max(...lines.map((l) => measure(l, 100) / 100));
    const size = Math.min(
      opts.maxSize,
      opts.width / widest,
      opts.maxHeight / (lines.length * 0.95),
    );
    if (size < opts.minSize) continue;
    if (!best || size > best.size) best = { lines, size };
  }
  if (best) return best;

  const size = opts.minSize;
  const lines = wrapToWidth(text, size, opts.width, measure);
  if (lines.length === 0) return { lines: [""], size };
  if (lines.length <= maxLines) return { lines, size };
  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = ellipsize(kept[maxLines - 1], size, opts.width, measure);
  return { lines: kept, size };
}
