// shelf-stats.test.ts — specification harness for lib/shelf-stats.ts (SC-6,
// 05-14). Pure, no DB: runnable directly via `npx tsx lib/shelf-stats.test.ts`,
// mirroring lib/staff-card.test.ts. Only `import type` from wall-data.

import assert from "node:assert/strict";

import { trendLine, trivia, yearShelf } from "./shelf-stats";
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

// --- trivia fixtures ---------------------------------------------------
const TRIVIA_DATES: Record<number, number> = {
  1: Date.UTC(2021, 2, 1),
  2: Date.UTC(2021, 5, 1),
  3: Date.UTC(2022, 0, 1),
  4: Date.UTC(2022, 1, 1),
};

function pick(
  session: number,
  position: number,
  initials: string,
  title: string,
  artist: string,
  releaseYear: number,
  durationMs: number,
  genre: string,
): WallRow {
  return {
    sessionNumber: session,
    sessionDateMs: TRIVIA_DATES[session],
    position,
    title,
    artistName: artist,
    initials,
    name: NAMES[initials] ?? initials,
    releaseYear,
    durationMs,
    artworkUrl: null,
    genre,
  };
}

// "Life on Mars" by Dexter Wansel recurs in sessions 1, 2 and 3 (picked by MW,
// MW, then JG). Nothing else repeats.
const TRIVIA_ROWS: WallRow[] = [
  pick(1, 1, "MW", "Life on Mars", "Dexter Wansel", 1978, 300000, "Soul"),
  pick(1, 2, "MW", "Solo A", "Artist M", 1990, 200000, "Rock"),
  pick(1, 3, "JG", "Solo B", "Artist J", 1995, 180000, "Jazz"),
  pick(2, 1, "MW", "life on mars", "dexter wansel", 1978, 300000, "Soul"),
  pick(2, 2, "JG", "Twin", "Artist J", 2000, 240000, "Jazz"),
  pick(2, 3, "MW", "Twin", "Artist M", 2001, 250000, "Rock"),
  pick(3, 1, "JG", "Life on Mars", "Dexter Wansel", 1978, 300000, "Soul"),
  pick(3, 2, "MW", "Solo C", "Artist M", 2021, 100000, "Rock"),
];

// No song recurs and every artist is unique to one pick.
const NO_REPEAT_ROWS: WallRow[] = [
  pick(1, 1, "MW", "One", "Artist 1", 1980, 200000, "Rock"),
  pick(1, 2, "JG", "Two", "Artist 2", 1990, 210000, "Jazz"),
  pick(2, 1, "MW", "Three", "Artist 3", 2000, 220000, "Rock"),
  pick(2, 2, "JG", "Four", "Artist 4", 2010, 230000, "Jazz"),
];

function runTrivia() {
  assert.deepEqual(trivia([]), [], "no rows -> no stickers");

  // No repeated songs -> no repeat-based stickers at all.
  const quiet = trivia(NO_REPEAT_ROWS);
  const repeatKeys = ["replayed", "encore", "cross", "chameleon"];
  for (const key of repeatKeys) {
    assert.equal(
      quiet.some((t) => t.key === key),
      false,
      `a fixture with no repeats has no "${key}" sticker`,
    );
  }
  assert.ok(quiet.length > 0, "other facts still exist without repeats");

  const stickers = trivia(TRIVIA_ROWS);
  const byKey = new Map(stickers.map((t) => [t.key, t]));

  // Most-replayed: one song in three sessions reports a true count of 3.
  const replayed = byKey.get("replayed");
  assert.ok(replayed, "a repeated song produces a most-replayed sticker");
  assert.equal(replayed.big, "3×");
  assert.equal(replayed.who, "MW", "first picker");
  assert.equal(replayed.sessionNumber, 3, "opens the latest replay");
  assert.match(replayed.head, /Life on Mars/);
  assert.match(replayed.body, /1, 2 and 3/);

  // The count follows the rows: add a fourth session and it reads 4.
  const four = trivia([
    ...TRIVIA_ROWS,
    pick(4, 1, "JG", "Life on Mars", "Dexter Wansel", 1978, 300000, "Soul"),
  ]);
  assert.equal(four.find((t) => t.key === "replayed")?.big, "4×");

  // The only cross-person repeat, and no self-repeat ("encore") stickers
  // because the one repeat is shared by two people.
  const cross = byKey.get("cross");
  assert.ok(cross);
  assert.match(cross.head, /Life on Mars/);
  assert.equal(byKey.has("encore"), false);

  // Same title twice in one session by different artists.
  const twin = byKey.get("twin");
  assert.ok(twin);
  assert.equal(twin.sessionNumber, 2);
  assert.equal(twin.big, "2");

  // Longest / shortest pick, formatted m:ss from durationMs.
  const longest = byKey.get("longest");
  assert.ok(longest);
  assert.equal(longest.big, "5:00");
  assert.equal(longest.who, "MW");
  assert.equal(longest.sessionNumber, 1, "ties go to the earliest pick");
  const shortest = byKey.get("shortest");
  assert.ok(shortest);
  assert.equal(shortest.big, "1:40");
  assert.equal(shortest.sessionNumber, 3);

  // Total time on the most-replayed song: three plays of 5:00.
  assert.equal(byKey.get("chameleon")?.big, "15:00");

  // Oldest record and widest session span.
  assert.equal(byKey.get("oldest")?.big, "1978");
  const span = byKey.get("span");
  assert.ok(span);
  assert.equal(span.big, "43 yrs", "session 3 spans 1978 to 2021");
  assert.equal(span.sessionNumber, 3);
  assert.equal(span.who, null);

  // Artist everyone has picked: only Dexter Wansel, by both people.
  const everyone = byKey.get("everyone");
  assert.ok(everyone);
  assert.equal(everyone.big, "2/2");
  assert.match(everyone.head, /Dexter Wansel/i);

  // Fresh releases (release year >= session year - 1): one, MW's 2021 pick
  // in a 2022 session.
  const fresh = byKey.get("fresh");
  assert.ok(fresh);
  assert.equal(fresh.who, "MW");
  assert.equal(fresh.big, "1");

  // Longest session runtime: session 2 is 790s = 13 min.
  const run = byKey.get("run");
  assert.ok(run);
  assert.equal(run.big, "13 min");
  assert.equal(run.sessionNumber, 2);

  // Longest gap between sessions: 2021-06-01 -> 2022-01-01 = 214 days.
  const gap = byKey.get("gap");
  assert.ok(gap);
  assert.equal(gap.big, "214 days");
  assert.equal(gap.sessionNumber, 3);

  // Lead-offs: MW opened sessions 1 and 2, JG opened session 3.
  const lead = byKey.get("lead");
  assert.ok(lead);
  assert.equal(lead.who, "MW");
  assert.equal(lead.big, "2");

  // Attendance: everyone made all three sessions.
  assert.equal(byKey.get("attendance")?.big, "2/2");

  // Every artist here is picked more than once, so no one-off share sticker.
  assert.equal(byKey.has("once"), false);

  // Every sticker has real text and a valid link target.
  for (const t of stickers) {
    assert.ok(t.big.length > 0 && t.head.length > 0 && t.body.length > 0);
    assert.ok(t.sessionNumber === null || Number.isInteger(t.sessionNumber));
  }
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

  runTrivia();

  console.log("shelf-stats.test.ts: all assertions passed");
}

run();
