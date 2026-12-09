// staff-card.test.ts — specification harness for lib/staff-card.ts (SC-6).
// Pure, no DB: runnable directly via `npx tsx lib/staff-card.test.ts`,
// mirroring lib/repeats.test.ts. Only `import type` from the modules that
// pull in the DB.

import assert from "node:assert/strict";

import {
  buildStaffFacts,
  cardFooter,
  decadeAxis,
  mostLikelyTo,
  noteSentences,
  roundStickers,
  type StaffFacts,
} from "./staff-card";
import type { WallRow } from "./wall-data";
import type { WrappedStats } from "./wrapped";

const ART = "https://is1-ssl.mzstatic.com/image/{w}x{h}bb.jpg";

// Sessions 1-5 were played in 2021, 6+ in 2022.
const dateFor = (session: number) => Date.UTC(session <= 5 ? 2021 : 2022, 2, 1);

function row(
  session: number,
  position: number,
  initials: string,
  title: string,
  artist: string,
  year: number | null,
  durationMs: number | null,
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
    name: initials,
    releaseYear: year,
    durationMs,
    artworkUrl,
    genre,
  };
}

const ALL: WallRow[] = [
  // MW
  row(1, 1, "MW", "Song A1", "Aardvark", 1985, 240000, "House", ART),
  row(2, 1, "MW", "Song A1", "Aardvark", 1985, 240000, "House"),
  row(3, 2, "MW", "Song A2", "Aardvark", 1990, 180000, "Techno"),
  row(6, 1, "MW", "Alpha", "Bonobo", 1982, 300000, "Funk"),
  // JG
  row(1, 2, "JG", "Calypso Old", "Lord K", 1940, 300000, "World"),
  row(2, 2, "JG", "B2", "Cobra", 1965, 200000, "Reggae"),
  row(3, 3, "JG", "B3", "Cobra", 1966, 220000, "Reggae"),
  // JS
  row(1, 3, "JS", "Long Jam", "Ibex", 1975, 720000, "Rock"),
  row(2, 3, "JS", "Short", "Ibex", 1976, 100000, "Rock"),
  // IT
  row(6, 2, "IT", "New One", "Dingo", 2022, 200000, "Jazz"),
  row(7, 1, "IT", "Recent", "Egret", 2021, 210000, "Jazz"),
  row(7, 2, "IT", "Old", "Egret", 1970, 210000, "Jazz"),
];

const forPerson = (initials: string) =>
  ALL.filter((r) => r.initials === initials);

function wrappedFor(
  initials: string,
  signatureGenre: string,
  topArtist: string,
): WrappedStats {
  return {
    initials,
    name: initials,
    signatureGenre,
    topArtist,
    groupUniquePick: null,
    eraRange: { oldest: null, newest: null },
    headlineCounts: { tracks: 0, distinctArtists: 0, sessions: 0 },
    repeatedPicks: [],
  };
}

function factsFor(
  initials: string,
  signature: string,
  topArtist: string,
  divergenceRank: number,
): StaffFacts {
  return buildStaffFacts({
    initials,
    rows: forPerson(initials),
    wrapped: wrappedFor(initials, signature, topArtist),
    divergenceRank,
    allRows: ALL,
    totalSessions: 10,
  });
}

// A fully-populated baseline so sticker/likely tests can flip one fact at a time.
function base(overrides: Partial<StaffFacts> = {}): StaffFacts {
  return {
    initials: "MW",
    name: "Mark Wright",
    firstName: "Mark",
    picks: 100,
    artists: 80,
    minutes: 400,
    oldest: 1960,
    newest: 2020,
    oldestPickInShop: false,
    longestPickInShop: false,
    longestPickMs: 600000,
    wildcardRank: 3,
    freshPicks: 0,
    freshestInShop: false,
    leadOffs: 0,
    mostLeadOffsInShop: false,
    sessionsAttended: 7,
    totalSessions: 10,
    repeats: 0,
    signatureGenre: "Funk",
    topFamilies: [{ family: "Soul & funk", pct: 40 }],
    topDecades: [{ decade: "1970s", pct: 50 }],
    topArtist: "Aardvark",
    topArtistCount: 1,
    exclusiveGenres: [],
    filedUnder: [],
    topArtists: [],
    decadeCounts: {},
    ...overrides,
  };
}

const label = (s: { big: string; label: string }) => `${s.big} ${s.label}`;

function run() {
  // ---- buildStaffFacts ----
  const mw = factsFor("MW", "House", "Aardvark", 1);
  assert.equal(mw.picks, 4);
  assert.equal(mw.artists, 2);
  assert.equal(mw.minutes, 16);
  assert.equal(mw.oldest, 1982);
  assert.equal(mw.newest, 1990);
  assert.equal(mw.leadOffs, 3);
  assert.equal(mw.mostLeadOffsInShop, true);
  assert.equal(mw.sessionsAttended, 4);
  assert.equal(mw.totalSessions, 10);
  assert.equal(mw.repeats, 1); // "Song A1" in sessions 1 and 2
  assert.equal(mw.wildcardRank, 1);
  assert.equal(mw.signatureGenre, "House");
  assert.equal(mw.topArtist, "Aardvark");
  assert.equal(mw.topArtistCount, 3);
  assert.equal(mw.oldestPickInShop, false);
  assert.equal(mw.freshPicks, 0);
  assert.deepEqual(mw.exclusiveGenres.slice().sort(), [
    "Funk",
    "House",
    "Techno",
  ]);
  assert.deepEqual(mw.topFamilies, [
    { family: "Electronic", pct: 75 },
    { family: "Soul & funk", pct: 25 },
  ]);
  assert.deepEqual(mw.topDecades, [
    { decade: "1980s", pct: 75 },
    { decade: "1990s", pct: 25 },
  ]);
  assert.deepEqual(mw.filedUnder, [
    { genre: "House", count: 2 },
    { genre: "Funk", count: 1 },
    { genre: "Techno", count: 1 },
  ]);
  // Cover = the first artwork template found for that artist.
  assert.deepEqual(mw.topArtists, [
    { artist: "Aardvark", count: 3, artworkUrl: ART },
    { artist: "Bonobo", count: 1, artworkUrl: null },
  ]);
  assert.equal(mw.decadeCounts["1980"], 3);
  assert.equal(mw.decadeCounts["1990"], 1);

  const jg = factsFor("JG", "Reggae", "Cobra", 2);
  assert.equal(jg.oldestPickInShop, true); // 1940 is the archive's oldest
  assert.equal(jg.oldest, 1940);
  assert.equal(jg.leadOffs, 0);
  assert.equal(jg.mostLeadOffsInShop, false);

  const js = factsFor("JS", "Rock", "Ibex", 3);
  assert.equal(js.longestPickInShop, true); // 12:00 Long Jam
  assert.equal(js.longestPickMs, 720000);
  assert.equal(js.minutes, 14); // 820000 ms rounds to 14
  assert.equal(js.repeats, 0);

  const it = factsFor("IT", "Jazz", "Egret", 4);
  // Fresh = release year >= the session's year minus one.
  assert.equal(it.freshPicks, 2);
  assert.equal(it.freshestInShop, true);
  assert.equal(it.leadOffs, 1);
  assert.equal(it.mostLeadOffsInShop, false);

  // ---- roundStickers ----
  // At most 3, in priority order, only when each condition holds.
  const all = roundStickers(
    base({
      repeats: 4,
      oldestPickInShop: true,
      longestPickInShop: true,
      wildcardRank: 1,
      freshestInShop: true,
      freshPicks: 5,
      mostLeadOffsInShop: true,
      leadOffs: 6,
    }),
  );
  assert.equal(all.length, 3);
  assert.deepEqual(all.map(label), [
    "4× REPEATS",
    "1960 OLDEST IN SHOP",
    "10:00 LONGEST PICK",
  ]);

  // REPEATS only from 3 upward.
  assert.equal(
    roundStickers(base({ repeats: 2 })).some((s) => s.label === "REPEATS"),
    false,
  );
  assert.equal(
    roundStickers(base({ repeats: 3 })).some((s) => s.label === "REPEATS"),
    true,
  );

  // Full priority order below the cap: wildcard, new releases, lead-offs.
  assert.deepEqual(
    roundStickers(
      base({
        wildcardRank: 1,
        freshestInShop: true,
        freshPicks: 2,
        mostLeadOffsInShop: true,
        leadOffs: 3,
      }),
    ).map(label),
    ["#1 WILDCARD", "2 NEW RELEASES", "3 LEAD-OFFS"],
  );

  // Nothing special: only the attendance sticker remains.
  assert.deepEqual(roundStickers(base()).map(label), ["7/10 SESSIONS"]);

  // A condition that does not hold gives no sticker even when the number is > 0.
  assert.equal(
    roundStickers(base({ freshPicks: 3, freshestInShop: false })).some(
      (s) => s.label === "NEW RELEASES",
    ),
    false,
  );

  // ---- noteSentences ----
  const note = noteSentences(mw);
  const text = note.map((s) => s.map((seg) => seg.text).join("")).join(" ");
  assert.ok(note.length >= 2, "a note has several sentences");
  assert.ok(text.includes("House"), "names the signature genre");
  assert.ok(text.includes("Aardvark"), "names the top artist");

  // Every number in the output is a number in the facts.
  for (const f of [mw, jg, js, it]) {
    const t = noteText(f);
    const ok = allowedNumbers(f);
    for (const n of t.match(/\d+/g) ?? []) {
      assert.ok(
        ok.has(Number(n)),
        `${f.initials} note contains ${n}, which is not in its facts: ${t}`,
      );
    }
  }

  // Numbers render bold.
  for (const sentence of note) {
    for (const seg of sentence) {
      if (/\d/.test(seg.text)) assert.equal(seg.bold, true, seg.text);
    }
  }

  // No repeats, no repeat sentence; with repeats there is one.
  assert.equal(noteText(js).includes("more than once"), false);
  assert.equal(noteText(mw).includes("more than once"), true);

  // Oldest-in-shop and exclusive-genre sentences appear only when true.
  assert.equal(noteText(jg).includes("oldest record in the shop"), true);
  assert.equal(noteText(mw).includes("oldest record in the shop"), false);
  assert.equal(
    noteText(base({ exclusiveGenres: [] })).includes("nobody else"),
    false,
  );
  assert.equal(
    noteText(base({ exclusiveGenres: ["A", "B"] })).includes("nobody else"),
    true,
  );

  // ---- mostLikelyTo ----
  assert.equal(mostLikelyTo(mw), mostLikelyTo(mw)); // deterministic
  assert.ok(mostLikelyTo(base()).length > 0);
  assert.ok(mostLikelyTo(base({ repeats: 4 })).includes("played this before"));
  assert.ok(
    mostLikelyTo(base({ oldestPickInShop: true, oldest: 1940 })).includes(
      "1940",
    ),
  );

  // ---- cardFooter ----
  assert.equal(cardFooter(mw), "4 picks · 2 artists · 16 min · 1982–1990");
  assert.equal(
    cardFooter(
      base({ picks: 0, artists: 0, minutes: 0, oldest: null, newest: null }),
    ),
    "0 picks · 0 artists · 0 min",
  );

  // decadeAxis (WR-04): data-driven, shared strip axis.
  const defaultAxis = [
    "1940",
    "1950",
    "1960",
    "1970",
    "1980",
    "1990",
    "2000",
    "2010",
    "2020",
  ];
  assert.deepEqual(decadeAxis([]), defaultAxis);
  assert.deepEqual(decadeAxis([1985, null]), defaultAxis);
  assert.equal(decadeAxis([1935])[0], "1930");
  assert.deepEqual(decadeAxis([1925, 2031]), [
    "1920",
    "1930",
    "1940",
    "1950",
    "1960",
    "1970",
    "1980",
    "1990",
    "2000",
    "2010",
    "2020",
    "2030",
  ]);
  const probeYears = [1899, 1935, 1961, 2024, 2031, null, Number.NaN];
  const probeAxis = decadeAxis(probeYears);
  for (let i = 1; i < probeAxis.length; i++) {
    assert.equal(Number(probeAxis[i]) - Number(probeAxis[i - 1]), 10);
  }
  for (const y of probeYears) {
    if (y === null || !Number.isFinite(y)) continue;
    assert.ok(
      probeAxis.includes(String(Math.floor(y / 10) * 10)),
      `axis misses the decade of ${y}`,
    );
  }

  console.log("staff-card.test.ts: all assertions passed");
}

function allowedNumbers(f: StaffFacts): Set<number> {
  return new Set<number>([
    f.picks,
    f.artists,
    f.minutes,
    f.oldest ?? -1,
    f.newest ?? -1,
    f.freshPicks,
    f.leadOffs,
    f.sessionsAttended,
    f.totalSessions,
    f.repeats,
    f.topArtistCount,
    f.exclusiveGenres.length,
    ...f.topFamilies.map((x) => x.pct),
    ...f.topDecades.map((d) => d.pct),
    ...f.topDecades.map((d) => Number.parseInt(d.decade, 10)),
  ]);
}

function noteText(facts: StaffFacts): string {
  return noteSentences(facts)
    .map((s) => s.map((seg) => seg.text).join(""))
    .join(" ");
}

run();
