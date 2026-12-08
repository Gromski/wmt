// lib/shelf-stats.ts — Phase 5 SC-6 (05-14). Pure derivations for the year
// shelf, its trend lines and the trivia wall. No DB, no I/O: everything is
// computed from WallRow[] so the tests run under `npx tsx` and every number
// on the page traces back to the rows.

import { type FamilyOrOther, familyOf } from "./genre-families";
import type { WallRow } from "./wall-data";

/** UTC year of a session date, the same reading the page uses for "since". */
function sessionYear(row: WallRow): number | null {
  return row.sessionDateMs === null
    ? null
    : new Date(row.sessionDateMs).getUTCFullYear();
}

function average(values: number[]): number | null {
  return values.length === 0
    ? null
    : Math.round(values.reduce((sum, v) => sum + v, 0) / values.length);
}

export type YearCover = {
  artworkUrl: string; // validated Apple template; render via artworkUrl()
  title: string;
  artistName: string;
  sessionNumber: number;
};

export type YearSlot = {
  initials: string;
  name: string;
  picks: number;
  topFamily: FamilyOrOther | null;
  avgReleaseYear: number | null;
  covers: YearCover[];
};

export type YearColumn = {
  year: number;
  slots: YearSlot[];
};

const MAX_COVERS = 5;

/**
 * One column per distinct session year, ascending, with a slot for each person
 * who picked that year (people with no picks in a year get no slot). Slots keep
 * the order people first appear in the rows.
 */
export function yearShelf(rows: WallRow[]): YearColumn[] {
  const people: string[] = [];
  const byYear = new Map<number, Map<string, WallRow[]>>();
  for (const row of rows) {
    const year = sessionYear(row);
    if (year === null) continue;
    if (!people.includes(row.initials)) people.push(row.initials);
    const perPerson = byYear.get(year) ?? new Map<string, WallRow[]>();
    const list = perPerson.get(row.initials) ?? [];
    list.push(row);
    perPerson.set(row.initials, list);
    byYear.set(year, perPerson);
  }

  return [...byYear.keys()]
    .sort((a, b) => a - b)
    .map((year) => {
      const perPerson = byYear.get(year) ?? new Map<string, WallRow[]>();
      const slots: YearSlot[] = [];
      for (const initials of people) {
        const picks = perPerson.get(initials);
        if (!picks || picks.length === 0) continue;
        slots.push({
          initials,
          name: picks[0].name,
          picks: picks.length,
          topFamily: topFamily(picks),
          avgReleaseYear: average(
            picks
              .map((p) => p.releaseYear)
              .filter((y): y is number => y !== null),
          ),
          covers: coversOf(picks),
        });
      }
      return { year, slots };
    });
}

/** The most-picked genre family; ties go to the family seen first. */
function topFamily(picks: WallRow[]): FamilyOrOther | null {
  const counts = new Map<FamilyOrOther, number>();
  for (const pick of picks) {
    if (!pick.genre) continue;
    const family = familyOf(pick.genre);
    counts.set(family, (counts.get(family) ?? 0) + 1);
  }
  let best: FamilyOrOther | null = null;
  let bestCount = 0;
  for (const [family, count] of counts) {
    if (count > bestCount) {
      best = family;
      bestCount = count;
    }
  }
  return best;
}

function coversOf(picks: WallRow[]): YearCover[] {
  const seen = new Set<string>();
  const covers: YearCover[] = [];
  for (const pick of picks) {
    if (!pick.artworkUrl || seen.has(pick.artworkUrl)) continue;
    seen.add(pick.artworkUrl);
    covers.push({
      artworkUrl: pick.artworkUrl,
      title: pick.title,
      artistName: pick.artistName,
      sessionNumber: pick.sessionNumber,
    });
    if (covers.length === MAX_COVERS) break;
  }
  return covers;
}

export type TrendKind =
  | "getting newer"
  | "digging further back"
  | "holding steady";

export type TrendLine = {
  kind: TrendKind;
  /** Average release year in the person's first active year. */
  a: number;
  /** Average release year in the person's last active year. */
  b: number;
  fromYear: number;
  toYear: number;
};

/**
 * Sketch 005's trend rule: the person's average release year in their first
 * active year against their last. A change under 3 years reads as steady.
 * Null when the person has no dated picks with a release year.
 */
export function trendLine(rows: WallRow[], initials: string): TrendLine | null {
  const byYear = new Map<number, number[]>();
  for (const row of rows) {
    if (row.initials !== initials || row.releaseYear === null) continue;
    const year = sessionYear(row);
    if (year === null) continue;
    const list = byYear.get(year) ?? [];
    list.push(row.releaseYear);
    byYear.set(year, list);
  }
  const years = [...byYear.keys()].sort((x, y) => x - y);
  if (years.length === 0) return null;
  const fromYear = years[0];
  const toYear = years[years.length - 1];
  const a = average(byYear.get(fromYear) ?? []) ?? 0;
  const b = average(byYear.get(toYear) ?? []) ?? 0;
  const change = b - a;
  const kind: TrendKind =
    Math.abs(change) < 3
      ? "holding steady"
      : change > 0
        ? "getting newer"
        : "digging further back";
  return { kind, a, b, fromYear, toYear };
}

export type TriviaSticker = {
  key: string;
  /** Initials of the person the fact belongs to, or null for a group fact. */
  who: string | null;
  /** Session the sticker opens, or null when the fact is not about one. */
  sessionNumber: number | null;
  big: string;
  head: string;
  body: string;
};

// RED skeleton (05-14 Task 2): the implementation lands in the GREEN commit.
export function trivia(_rows: WallRow[]): TriviaSticker[] {
  return [];
}
