// sleeve-title.test.ts — specification harness for lib/sleeve-title.ts (D-05,
// D-06). The 33 real session themes are committed as fixtures (extracted once
// from the archive) so the test stays pure: no DB access. Runnable directly via
// `npx tsx lib/sleeve-title.test.ts`, mirroring lib/repeats.test.ts.

import assert from "node:assert/strict";

import { catalogueNumber, deriveSleeveTitle } from "./sleeve-title";

// 12 Mar 2024, UTC: the date used for sessions whose title falls back to
// "WMT nnn" plus a month and year.
const DATED = Date.UTC(2024, 2, 12);

const FIXTURES: { n: number; theme: string; expected: string }[] = [
  {
    n: 1,
    theme:
      "Something old (childhood), something new (recent), something borrowed (cover version), something blue (cheers you)",
    expected: "Something old (childhood)",
  },
  {
    n: 2,
    theme: "4 tracks from the 4 most memorable holidays",
    expected: "4 tracks from the 4 most memorable holidays",
  },
  {
    n: 3,
    theme:
      "A song about being in love, an angry song, one that reminds you of your mum, favourite live version",
    expected: "A song about being in love",
  },
  {
    n: 4,
    theme:
      "Oscars Month - Track from a score, track by an actor, track from an OST, great video",
    expected: "Oscars Month",
  },
  {
    n: 5,
    theme: "Four continents, four tracks",
    expected: "Four continents, four tracks",
  },
  {
    n: 6,
    theme:
      "White horseman: Pestilence, Red horseman: War, Black horseman: Famine, Pale horseman: Death",
    expected: "White horseman",
  },
  {
    n: 7,
    theme:
      "Track by somone you've met; Track by someone with the same birthday; Track by someone born where you were born; Track by someone with the same christian name",
    expected: "Track by somone you've met",
  },
  {
    n: 8,
    theme:
      "One track for a vocal, one for guitar, one for rhythm section (bass and/or percussion), and one free choice",
    expected: "One track for a vocal",
  },
  {
    n: 9,
    theme:
      "Four tracks that remind you of Christmas, but a maximum of one can be a Christmas song",
    expected: "Four tracks that remind you of Christmas",
  },
  {
    n: 10,
    theme:
      "Four amazing tracks featuring a killer solo performed on any instrument other than drums, bass, guitar or keyboard/piano",
    expected: "Four amazing tracks featuring a killer solo\u2026",
  },
  {
    n: 11,
    theme:
      "1. A tune by a group including someone most famous for being in another band 2. A tune by a supergroup - I.e. at least two members most famous for being solo artists or in other bands 3. A tune by a band with a weird lineup. No singers or solo instrumentalists with weird accompaniment - the core band has to be unusual. 4. A tune by an all-female band",
    expected: `WMT ${String(11).padStart(3, "0")}\nMAR 2024`,
  },
  {
    n: 12,
    theme:
      "Soul from the 60s, disco from the 70s, pop from the 80s and hip-hop from the 90s",
    expected: "Soul from the 60s",
  },
  { n: 13, theme: "Pick your own theme", expected: "Pick your own theme" },
  {
    n: 14,
    theme:
      "4 tracks about real events or real people in history, each from a different decade",
    expected: "4 tracks about real events or real people\u2026",
  },
  { n: 15, theme: "Family", expected: "Family" },
  {
    n: 16,
    theme:
      "Most played song of '22, favourite song of '22, favourite album of '22, song to replace another in one of our lists",
    expected: "Most played song of '22",
  },
  {
    n: 17,
    theme:
      "1. Tune connected to a film or TV series set in space (or including samples from a space-related film or TV series). I will let you off with Blade Runner because the soundtrack is mint and there are some great tunes that sample it. 2. Artist or tune includes name of celestial body 3. About or related to Space Travel 4. About or related to extra terrestrials",
    expected: `WMT ${String(17).padStart(3, "0")}\nMAR 2024`,
  },
  {
    n: 18,
    theme: "1. Mammal 2. Bird 3. Reptile/Amphibian 4. Insect/Arachnid",
    expected: `WMT ${String(18).padStart(3, "0")}\nMAR 2024`,
  },
  {
    n: 19,
    theme: "Hat, top half, bottom half, feet",
    expected: "Hat, top half, bottom half, feet",
  },
  {
    n: 20,
    theme: "Two ingredients, a condiment and a cooking technique",
    expected: "Two ingredients",
  },
  { n: 21, theme: "Drugs", expected: "Drugs" },
  {
    n: 22,
    theme: "3 ways to die and 1 way to be reborn",
    expected: "3 ways to die and 1 way to be reborn",
  },
  {
    n: 23,
    theme: "Three tracks with different lengths of time and one time piece",
    expected: "Three tracks with different lengths of time\u2026",
  },
  { n: 24, theme: "Gods and monster", expected: "Gods and monster" },
  { n: 25, theme: "Rainbow, 4 colours", expected: "Rainbow, 4 colours" },
  {
    n: 26,
    theme: "Sex. 1. Bums. 2. Breasts. 3. Lovemaking. 4. Infidelity",
    expected: "Sex",
  },
  {
    n: 27,
    theme:
      "1. Ranks 2. Weapons 3. Vehicles 4. Names (people, events, places, Gods)",
    expected: `WMT ${String(27).padStart(3, "0")}\nMAR 2024`,
  },
  {
    n: 28,
    theme: "One hit wonders from four decades",
    expected: "One hit wonders from four decades",
  },
  {
    n: 29,
    theme:
      "Complete Nonsense. 1. A band or track with a nonsense name . 2. A misunderstood or impossible to understand lyric (in English) 3. Something in a bonkers language 4. Related to the words Neil or Hunt",
    expected: "Complete Nonsense",
  },
  {
    n: 30,
    theme:
      "4 tracks from musicians or bands for whom, surprisingly, music was not their first job or career. A professional or academic, a manual labourer, a different kind of performer or artist in an unrelated creative field, and a criminal",
    expected: "4 tracks from musicians or bands",
  },
  { n: 31, theme: "Four card suits", expected: "Four card suits" },
  {
    n: 32,
    theme: "North, East, South, West",
    expected: "North, East, South, West",
  },
  {
    n: 33,
    theme:
      "1. You are going to an \u2018old school jungle/dnb' night. As you walk into the club, what is playing? 2. \u2060You are 18 and in the flush of young love. The young lady you\u2019ve had your eye on has come back to your place and the house is empty. You're getting busy for the first time and this on the stereo\u2026. 3. \u2060You\u2019ve had a bit of bad news and you need a musical pick-me-up. 4. \u2060You are driving through London late at night in the summer feeling both urban but also pretty free",
    expected: `WMT ${String(33).padStart(3, "0")}\nMAR 2024`,
  },
];

function run() {
  assert.equal(FIXTURES.length, 33, "one fixture per real session theme");

  // Every real theme maps to its expected sleeve title, and never overflows.
  for (const f of FIXTURES) {
    const got = deriveSleeveTitle(f.theme, f.n, DATED);
    assert.equal(got, f.expected, `S${f.n} sleeve title`);
    assert.ok(
      got.length <= 45,
      `S${f.n} title is ${got.length} chars, over the 45 cap`,
    );
  }

  const byN = (n: number) => {
    const f = FIXTURES.find((x) => x.n === n);
    assert.ok(f, `fixture S${n} exists`);
    return f.theme;
  };

  // Named cases from CONTEXT / RESEARCH.
  assert.equal(deriveSleeveTitle(byN(29), 29, DATED), "Complete Nonsense");
  for (const n of [11, 17, 18, 27, 33]) {
    assert.ok(
      deriveSleeveTitle(byN(n), n, DATED).startsWith(`WMT 0${n}\n`),
      `S${n} opens with a numbered prompt so it falls back to the catalogue number`,
    );
  }
  assert.equal(deriveSleeveTitle(byN(26), 26, DATED), "Sex");
  assert.equal(
    deriveSleeveTitle(byN(30), 30, DATED),
    "4 tracks from musicians or bands",
  );
  assert.equal(deriveSleeveTitle(byN(4), 4, DATED), "Oscars Month");

  // Prompt-first theme with no date: just the catalogue number, no second line.
  assert.equal(deriveSleeveTitle(byN(17), 17, null), "WMT 017");

  // The fallback month is UTC and short, uppercase (September is "SEP").
  assert.equal(
    deriveSleeveTitle("1. First prompt", 5, Date.UTC(2023, 8, 30, 23, 59)),
    "WMT 005\nSEP 2023",
  );

  // Edge shapes the real data does not exercise.
  assert.equal(deriveSleeveTitle("  Family.  ", 1, null), "Family");
  assert.equal(deriveSleeveTitle("Duo 1) A track", 1, null), "Duo");
  assert.ok(
    deriveSleeveTitle(
      "Averyveryverylongwordwithoutanyspacesorbreaksatallthatkeepsgoing",
      1,
      null,
    ).length <= 45,
    "an unbreakable word is still capped at 45 chars",
  );

  assert.equal(catalogueNumber(7), "WMT 007");
  assert.equal(catalogueNumber(33), "WMT 033");
  assert.equal(catalogueNumber(120), "WMT 120");

  console.log("sleeve-title.test.ts: all assertions passed");
}

run();
