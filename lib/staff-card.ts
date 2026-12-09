// lib/staff-card.ts — Phase 5 SC-6. Pure, tested facts and templated copy for
// the staff cards on /analytics. No I/O. Every number a card shows (note,
// stickers, "Most likely to…", footer) is computed here from the wall rows
// and the existing stats; no hand-written note copy ships, so the cards stay
// true as sessions are added.
//
// Relative imports and `import type` only from the DB-touching modules, so
// the harness runs under `npx tsx`.

import { FAMILIES, type Family, familyOf } from "./genre-families";
import { buildRepeatIndex, repeatKey } from "./repeats";
import type { WallRow } from "./wall-data";
import type { WrappedStats } from "./wrapped";

export type StaffFacts = {
  initials: string;
  name: string;
  firstName: string;
  picks: number;
  artists: number;
  minutes: number;
  oldest: number | null;
  newest: number | null;
  oldestPickInShop: boolean;
  longestPickInShop: boolean;
  longestPickMs: number | null;
  wildcardRank: number; // 1 = the wildcard, 0 = unknown
  freshPicks: number;
  freshestInShop: boolean;
  leadOffs: number;
  mostLeadOffsInShop: boolean;
  sessionsAttended: number;
  totalSessions: number;
  repeats: number;
  signatureGenre: string;
  topFamilies: { family: Family; pct: number }[];
  topDecades: { decade: string; pct: number }[];
  topArtist: string;
  topArtistCount: number;
  exclusiveGenres: string[];
  filedUnder: { genre: string; count: number }[];
  topArtists: { artist: string; count: number; artworkUrl: string | null }[];
  decadeCounts: Record<string, number>; // decade start year ("1980") -> picks
};

export type NoteSegment = { text: string; bold?: boolean };
export type Sticker = { big: string; label: string };

function sessionYear(ms: number): number {
  return new Date(ms).getUTCFullYear();
}

// A pick is "fresh" when it came out the year it was played or the year before.
function freshCount(rows: WallRow[]): number {
  let count = 0;
  for (const r of rows) {
    if (r.releaseYear === null || r.sessionDateMs === null) continue;
    if (r.releaseYear >= sessionYear(r.sessionDateMs) - 1) count += 1;
  }
  return count;
}

function leadOffCount(rows: WallRow[]): number {
  return new Set(
    rows.filter((r) => r.position === 1).map((r) => r.sessionNumber),
  ).size;
}

function groupByPerson(rows: WallRow[]): Map<string, WallRow[]> {
  const groups = new Map<string, WallRow[]>();
  for (const r of rows) {
    const list = groups.get(r.initials) ?? [];
    list.push(r);
    groups.set(r.initials, list);
  }
  return groups;
}

function countBy<T>(items: T[], key: (item: T) => string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) {
    const k = key(item);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return counts;
}

/**
 * Decade axis shared by every staff card so the strips stay comparable (WR-04).
 * Decade starts as strings (the `StaffFacts.decadeCounts` key rule), stepping
 * 10, from min(floor, earliest decade in the data) to max(ceiling, latest
 * decade in the data). Extends below 1940 only when the archive holds older
 * picks. Nulls and non-finite years are ignored.
 */
export function decadeAxis(
  releaseYears: readonly (number | null)[],
  floor = 1940,
  ceiling = 2020,
): string[] {
  let first = floor;
  let last = ceiling;
  for (const y of releaseYears) {
    if (y === null || !Number.isFinite(y)) continue;
    const decade = Math.floor(y / 10) * 10;
    if (decade < first) first = decade;
    if (decade > last) last = decade;
  }
  const axis: string[] = [];
  for (let d = first; d <= last; d += 10) axis.push(String(d));
  return axis;
}

const byCountThenName = (a: [string, number], b: [string, number]) =>
  b[1] - a[1] || a[0].localeCompare(b[0]);

const pct = (part: number, whole: number) =>
  whole === 0 ? 0 : Math.round((part / whole) * 100);

export function buildStaffFacts({
  initials,
  rows,
  wrapped,
  divergenceRank,
  allRows,
  totalSessions,
}: {
  initials: string;
  rows: WallRow[]; // this person's picks
  wrapped: WrappedStats;
  divergenceRank: number; // 1-based position in divergenceRanking; 1 = the wildcard
  allRows: WallRow[]; // every attributed pick in the archive
  totalSessions: number;
}): StaffFacts {
  const name = wrapped.name || rows[0]?.name || initials;
  const firstName = name.trim().split(/\s+/)[0] ?? name;

  const picks = rows.length;
  const artistCounts = countBy(rows, (r) => r.artistName);
  const minutes = Math.round(
    rows.reduce((sum, r) => sum + (r.durationMs ?? 0), 0) / 60000,
  );

  // Release years.
  const years = rows
    .map((r) => r.releaseYear)
    .filter((y): y is number => y !== null);
  const oldest = years.length > 0 ? Math.min(...years) : null;
  const newest = years.length > 0 ? Math.max(...years) : null;
  const archiveYears = allRows
    .map((r) => r.releaseYear)
    .filter((y): y is number => y !== null);
  const archiveOldest =
    archiveYears.length > 0 ? Math.min(...archiveYears) : null;
  const oldestPickInShop = oldest !== null && oldest === archiveOldest;

  // Longest pick.
  const durations = rows
    .map((r) => r.durationMs)
    .filter((d): d is number => d !== null);
  const longestPickMs = durations.length > 0 ? Math.max(...durations) : null;
  const archiveLongest = Math.max(0, ...allRows.map((r) => r.durationMs ?? 0));
  const longestPickInShop =
    longestPickMs !== null &&
    longestPickMs > 0 &&
    longestPickMs >= archiveLongest;

  // Fresh picks and lead-offs, compared against every person.
  const people = groupByPerson(allRows);
  const freshPicks = freshCount(rows);
  const mostFresh = Math.max(
    0,
    ...[...people.values()].map((r) => freshCount(r)),
  );
  const freshestInShop = freshPicks > 0 && freshPicks >= mostFresh;
  const leadOffs = leadOffCount(rows);
  const mostLeadOffs = Math.max(
    0,
    ...[...people.values()].map((r) => leadOffCount(r)),
  );
  const mostLeadOffsInShop = leadOffs > 0 && leadOffs >= mostLeadOffs;

  // Repeats: distinct songs this person picked that recur across sessions.
  const repeatIndex = buildRepeatIndex(
    allRows.map((r) => ({
      title: r.title,
      artistName: r.artistName,
      sessionNumber: r.sessionNumber,
    })),
  );
  const repeats = new Set(
    rows
      .map((r) => repeatKey(r.title, r.artistName))
      .filter((key) => repeatIndex.has(key)),
  ).size;

  // Families, as a share of all this person's picks (Other is not an axis).
  const familyCounts = new Map<Family, number>();
  for (const r of rows) {
    const family = familyOf(r.genre);
    if (family === "Other") continue;
    familyCounts.set(family, (familyCounts.get(family) ?? 0) + 1);
  }
  const topFamilies = [...familyCounts.entries()]
    .sort(
      (a, b) => b[1] - a[1] || FAMILIES.indexOf(a[0]) - FAMILIES.indexOf(b[0]),
    )
    .slice(0, 3)
    .map(([family, count]) => ({ family, pct: pct(count, picks) }));

  // Decades, as a share of this person's dated picks.
  const decadeCounts: Record<string, number> = {};
  for (const y of years) {
    const decade = String(Math.floor(y / 10) * 10);
    decadeCounts[decade] = (decadeCounts[decade] ?? 0) + 1;
  }
  const topDecades = Object.entries(decadeCounts)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 2)
    .map(([decade, count]) => ({
      decade: `${decade}s`,
      pct: pct(count, years.length),
    }));

  // Genres: "Filed under" and the ones only this person has touched.
  const realGenre = (g: string | null): g is string =>
    g !== null && g !== "Unspecified";
  const genreCounts = countBy(
    rows.map((r) => r.genre).filter(realGenre),
    (g) => g,
  );
  const filedUnder = [...genreCounts.entries()]
    .sort(byCountThenName)
    .slice(0, 6)
    .map(([genre, count]) => ({ genre, count }));
  const othersGenres = new Set(
    allRows
      .filter((r) => r.initials !== initials)
      .map((r) => r.genre)
      .filter(realGenre),
  );
  const exclusiveGenres = [...genreCounts.keys()]
    .filter((g) => !othersGenres.has(g))
    .sort((a, b) => a.localeCompare(b));

  // Top of the pile: top 5 artists, each with the first artwork template found.
  const coverFor = (artist: string): string | null =>
    rows.find((r) => r.artistName === artist && r.artworkUrl)?.artworkUrl ??
    allRows.find((r) => r.artistName === artist && r.artworkUrl)?.artworkUrl ??
    null;
  const topArtists = [...artistCounts.entries()]
    .sort(byCountThenName)
    .slice(0, 5)
    .map(([artist, count]) => ({
      artist,
      count,
      artworkUrl: coverFor(artist),
    }));

  const topArtist = wrapped.topArtist || topArtists[0]?.artist || "";

  return {
    initials,
    name,
    firstName,
    picks,
    artists: artistCounts.size,
    minutes,
    oldest,
    newest,
    oldestPickInShop,
    longestPickInShop,
    longestPickMs,
    wildcardRank: divergenceRank,
    freshPicks,
    freshestInShop,
    leadOffs,
    mostLeadOffsInShop,
    sessionsAttended: new Set(rows.map((r) => r.sessionNumber)).size,
    totalSessions,
    repeats,
    signatureGenre: wrapped.signatureGenre,
    topFamilies,
    topDecades,
    topArtist,
    topArtistCount: artistCounts.get(topArtist) ?? 0,
    exclusiveGenres,
    filedUnder,
    topArtists,
    decadeCounts,
  };
}

const plain = (text: string): NoteSegment => ({ text });
const bold = (text: string): NoteSegment => ({ text, bold: true });

/**
 * The staff note as sentences of text segments; every number is bold. Built
 * only from facts, so a person with no repeats gets no repeat sentence, and
 * so on. Rendered as React text, never as an HTML string.
 */
export function noteSentences(facts: StaffFacts): NoteSegment[][] {
  const sentences: NoteSegment[][] = [];

  // Genre lead.
  if (facts.signatureGenre && facts.signatureGenre !== "Unspecified") {
    const own = familyOf(facts.signatureGenre);
    const others = facts.topFamilies
      .filter((f) => f.family !== own)
      .slice(0, 2)
      .map((f) => f.family.toLowerCase());
    const sentence: NoteSegment[] = [
      plain("Leads with "),
      bold(facts.signatureGenre),
    ];
    if (others.length > 0)
      sentence.push(plain(`, then ${others.join(" and ")}`));
    sentence.push(plain("."));
    sentences.push(sentence);
  }

  // Decades.
  const [first, second] = facts.topDecades;
  if (first) {
    const sentence: NoteSegment[] = [
      plain("Lives in the "),
      bold(first.decade),
      plain(" ("),
      bold(`${first.pct}%`),
      plain(" of dated picks)"),
    ];
    if (second) {
      sentence.push(
        plain(" and the "),
        bold(second.decade),
        plain(" ("),
        bold(`${second.pct}%`),
        plain(")"),
      );
    }
    sentence.push(plain("."));
    sentences.push(sentence);
  }

  // Top artist.
  if (facts.topArtist && facts.topArtistCount >= 2) {
    sentences.push([
      plain("Keeps coming back to "),
      bold(facts.topArtist),
      plain(" ("),
      bold(String(facts.topArtistCount)),
      plain(" picks)."),
    ]);
  }

  // Oldest record in the shop.
  if (facts.oldestPickInShop && facts.oldest !== null) {
    sentences.push([
      plain("Dug out the oldest record in the shop ("),
      bold(String(facts.oldest)),
      plain(")."),
    ]);
  }

  // Repeats.
  if (facts.repeats > 0) {
    sentences.push([
      plain("Goes back for seconds: "),
      bold(String(facts.repeats)),
      plain(
        ` ${facts.repeats === 1 ? "song" : "songs"} picked more than once.`,
      ),
    ]);
  }

  // Genres nobody else has.
  if (facts.exclusiveGenres.length > 0) {
    const n = facts.exclusiveGenres.length;
    sentences.push([
      bold(String(n)),
      plain(` ${n === 1 ? "genre" : "genres"} nobody else has touched.`),
    ]);
  }

  // Fresh picks.
  if (facts.freshPicks > 0) {
    sentences.push([
      bold(String(facts.freshPicks)),
      plain(
        ` ${facts.freshPicks === 1 ? "pick" : "picks"} came out the year they were played or the year before.`,
      ),
    ]);
  }

  return sentences.slice(0, 5);
}

function mmss(ms: number): string {
  const total = Math.round(ms / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = String(total % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

/** Up to three conditional round stickers, in priority order. */
export function roundStickers(facts: StaffFacts): Sticker[] {
  const stickers: Sticker[] = [];
  if (facts.repeats >= 3) {
    stickers.push({ big: `${facts.repeats}×`, label: "REPEATS" });
  }
  if (facts.oldestPickInShop && facts.oldest !== null) {
    stickers.push({ big: String(facts.oldest), label: "OLDEST IN SHOP" });
  }
  if (facts.longestPickInShop && facts.longestPickMs !== null) {
    stickers.push({ big: mmss(facts.longestPickMs), label: "LONGEST PICK" });
  }
  if (facts.wildcardRank === 1) {
    stickers.push({ big: "#1", label: "WILDCARD" });
  }
  if (facts.freshestInShop && facts.freshPicks > 0) {
    stickers.push({ big: String(facts.freshPicks), label: "NEW RELEASES" });
  }
  if (facts.mostLeadOffsInShop && facts.leadOffs > 0) {
    stickers.push({ big: String(facts.leadOffs), label: "LEAD-OFFS" });
  }
  stickers.push({
    big: `${facts.sessionsAttended}/${facts.totalSessions}`,
    label: "SESSIONS",
  });
  return stickers.slice(0, 3);
}

/** One templated "Most likely to…" line from the strongest fact. */
export function mostLikelyTo(facts: StaffFacts): string {
  if (facts.repeats >= 3) return "say “I’ve played this before, but…”";
  if (facts.oldestPickInShop && facts.oldest !== null) {
    return `play something recorded in ${facts.oldest}`;
  }
  if (facts.freshestInShop && facts.freshPicks > 0) {
    return "bring a track that came out last month";
  }
  if (facts.exclusiveGenres.length >= 3) {
    return "turn up with a genre nobody else has touched";
  }
  if (facts.wildcardRank === 1) {
    return "ambush the theme with something nobody saw coming";
  }
  if (facts.topArtist && facts.topArtistCount >= 3) {
    return `play ${facts.topArtist} at you`;
  }
  if (facts.signatureGenre && facts.signatureGenre !== "Unspecified") {
    return `reach for ${facts.signatureGenre} first`;
  }
  return "pick a record and commit";
}

/** `{n} picks · {n} artists · {n} min · {a}–{b}` (span dropped when undated). */
export function cardFooter(facts: StaffFacts): string {
  const parts = [
    `${facts.picks} picks`,
    `${facts.artists} artists`,
    `${facts.minutes} min`,
  ];
  if (facts.oldest !== null && facts.newest !== null) {
    parts.push(`${facts.oldest}–${facts.newest}`);
  }
  return parts.join(" · ");
}
