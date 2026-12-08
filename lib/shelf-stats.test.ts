// shelf-stats.test.ts — specification harness for lib/shelf-stats.ts (SC-6,
// 05-14). Pure, no DB: runnable directly via `npx tsx lib/shelf-stats.test.ts`,
// mirroring lib/staff-card.test.ts. Only `import type` from wall-data.

import assert from "node:assert/strict";

import { trendLine, yearShelf } from "./shelf-stats";
import type { WallRow } from "./wall-data";

const ART = "https://is1-ssl.mzstatic.com/image/{w}x{h}bb.jpg";

// Sessions 1-2 were played in 2021, 3-4 in 2022, 5 in 2024 (2023 has none).
const YEAR_OF_SESSION: Record<number, number> = {
  1: 2021,
  2: 2021,
  3: 2022,
  4: 2022,
  5: 2024,
};
const dateFor = (session: number) => Date.UTC(YEAR_OF_SESSION[session], 2, 1);

const NAMES: Record<string, string> = { MW: "Mark Wright", JG: "Jack Groves" };

function row(
  session: number,
  position: number,
  initials: string,
  title: string,
  artist: string,
  releaseYear: number | null,
  genre: string | null,
  artworkUrl: string | null = null,
): WallRow {
  return {
    sessionNumber: session,
    sessionDateMs: dateFor(session),
    position,
    title,
    artistName: artist,
    initials,
    name: NAMES[initials] ?? initials,
    releaseYear,
    durationMs: null,
    artworkUrl,
    genre,
  };
}

function run() {
  const rows: WallRow[] = [
    // 2021: both people. MW 1980 + 1985 (avg 1982.5 -> rounds to 1983).
    row(1, 1, "MW", "A", "Art 1", 1980, "Rock", `${ART}?1`),
    row(1, 2, "JG", "B", "Art 2", 2000, "Jazz", `${ART}?2`),
    row(2, 1, "MW", "C", "Art 3", 1985, "Rock", `${ART}?3`),
    // 2022: MW only, six picks so the cover cap bites.
    row(3, 1, "MW", "D1", "Art 4", 1990, "Funk", `${ART}?4`),
    row(3, 2, "MW", "D2", "Art 5", 1990, "Funk", `${ART}?5`),
    row(3, 3, "MW", "D3", "Art 6", 1990, "Soul", `${ART}?6`),
    row(4, 1, "MW", "D4", "Art 7", 1990, "Funk", `${ART}?7`),
    row(4, 2, "MW", "D5", "Art 8", 1990, "Funk", `${ART}?8`),
    row(4, 3, "MW", "D6", "Art 9", 1990, null, `${ART}?9`),
    // 2024: both again.
    row(5, 1, "MW", "E", "Art 10", 1991, "Electronic"),
    row(5, 2, "JG", "F", "Art 11", 1996, "Jazz"),
  ];

  // --- yearShelf: one column per distinct year, ascending, gaps omitted ---
  const shelf = yearShelf(rows);
  assert.deepEqual(
    shelf.map((c) => c.year),
    [2021, 2022, 2024],
    "columns are the distinct session years, ascending",
  );
  assert.deepEqual(yearShelf([]), [], "no rows -> no columns");

  // Slots only for people who picked that year.
  assert.deepEqual(
    shelf.map((c) => c.slots.map((s) => s.initials)),
    [["MW", "JG"], ["MW"], ["MW", "JG"]],
  );

  const mw2021 = shelf[0].slots[0];
  assert.equal(mw2021.picks, 2);
  assert.equal(mw2021.name, "Mark Wright");
  assert.equal(mw2021.avgReleaseYear, 1983, "1982.5 rounds to 1983");
  assert.equal(mw2021.topFamily, "Rock");
  assert.equal(mw2021.covers.length, 2);

  // Five-cover cap, and the family tie-break counts picks (Soul & funk wins).
  const mw2022 = shelf[1].slots[0];
  assert.equal(mw2022.picks, 6);
  assert.equal(mw2022.covers.length, 5, "covers are capped at 5");
  assert.equal(mw2022.topFamily, "Soul & funk");
  assert.equal(mw2022.avgReleaseYear, 1990);

  // A slot with no artwork has no covers; a missing genre gives no family.
  const mw2024 = shelf[2].slots[0];
  assert.equal(mw2024.covers.length, 0);
  assert.equal(mw2024.topFamily, "Electronic");

  // --- trendLine: first vs last active year ---
  const getting = trendLine(
    [
      row(1, 1, "MW", "A", "X", 1984, "Rock"),
      row(5, 1, "MW", "B", "Y", 1991, "Rock"),
    ],
    "MW",
  );
  assert.ok(getting);
  assert.equal(getting.kind, "getting newer");
  assert.equal(getting.a, 1984);
  assert.equal(getting.b, 1991);
  assert.equal(getting.fromYear, 2021);
  assert.equal(getting.toYear, 2024);

  const back = trendLine(
    [
      row(1, 1, "MW", "A", "X", 1995, "Rock"),
      row(5, 1, "MW", "B", "Y", 1990, "Rock"),
    ],
    "MW",
  );
  assert.ok(back);
  assert.equal(back.kind, "digging further back", "a -5 year change");

  const steady = trendLine(
    [
      row(1, 1, "MW", "A", "X", 1990, "Rock"),
      row(5, 1, "MW", "B", "Y", 1992, "Rock"),
    ],
    "MW",
  );
  assert.ok(steady);
  assert.equal(steady.kind, "holding steady", "+2 years is under 3");
  const steadyDown = trendLine(
    [
      row(1, 1, "MW", "A", "X", 1990, "Rock"),
      row(5, 1, "MW", "B", "Y", 1988, "Rock"),
    ],
    "MW",
  );
  assert.equal(steadyDown?.kind, "holding steady", "-2 years is under 3");
  const threshold = trendLine(
    [
      row(1, 1, "MW", "A", "X", 1990, "Rock"),
      row(5, 1, "MW", "B", "Y", 1993, "Rock"),
    ],
    "MW",
  );
  assert.equal(threshold?.kind, "getting newer", "exactly 3 years is a move");

  // Only the named person counts, and nobody with no picks has a trend.
  assert.equal(trendLine(rows, "ZZ"), null);
  assert.equal(
    trendLine(rows, "JG")?.kind,
    "digging further back",
    "JG 2000 -> 1996",
  );

  console.log("shelf-stats.test.ts: all assertions passed");
}

run();
