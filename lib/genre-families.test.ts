// genre-families.test.ts — specification harness for lib/genre-families.ts.
// Pure, no DB: runnable directly via `npx tsx lib/genre-families.test.ts`,
// mirroring lib/repeats.test.ts.

import assert from "node:assert/strict";

import {
  FAMILIES,
  familyOf,
  familyShares,
  GENRE_FAMILY,
  sharedMax,
  shopAverage,
} from "./genre-families";
import { APPLE_GENRE_MAP, GENRE_MAP } from "./genre-whitelist";

function run() {
  // Coverage: every canonical genre the app can emit maps to a family. A new
  // genre added to either whitelist fails here, naming the genre.
  const canonical = new Set([
    ...Object.values(GENRE_MAP),
    ...Object.values(APPLE_GENRE_MAP),
  ]);
  for (const genre of canonical) {
    assert.ok(
      Object.hasOwn(GENRE_FAMILY, genre),
      `genre-families: canonical genre "${genre}" has no family. Add it to GENRE_FAMILY in lib/genre-families.ts.`,
    );
  }

  // Every family a genre maps to is a real axis or Other.
  for (const [genre, family] of Object.entries(GENRE_FAMILY)) {
    assert.ok(
      family === "Other" || (FAMILIES as readonly string[]).includes(family),
      `genre-families: "${genre}" maps to unknown family "${family}"`,
    );
  }

  // Eight axes, in radar order from 12 o'clock.
  assert.equal(FAMILIES.length, 8);
  assert.equal(FAMILIES[0], "Soul & funk");
  assert.equal(FAMILIES[7], "Reggae & world");

  // "Unspecified" and Classical go to Other; so does anything unknown.
  assert.equal(GENRE_FAMILY.Unspecified, "Other");
  assert.equal(GENRE_FAMILY.Classical, "Other");
  assert.equal(familyOf("Unspecified"), "Other");
  assert.equal(familyOf(null), "Other");
  assert.equal(familyOf("Not A Genre"), "Other");
  assert.equal(familyOf("Dub"), "Other"); // raw tag, not a canonical genre
  assert.equal(familyOf("Reggae"), "Reggae & world");

  // familyShares over an empty breakdown is all zeros across the 8 axes.
  const empty = familyShares([]);
  assert.deepEqual(Object.keys(empty), [...FAMILIES]);
  for (const family of FAMILIES) assert.equal(empty[family], 0);

  // Shares are of ALL the person's tracks, Other and Unspecified included.
  const shares = familyShares([
    { genre: "Rock", count: 3 },
    { genre: "Soul", count: 1 },
    { genre: "Unspecified", count: 4 },
  ]);
  assert.equal(shares.Rock, 3 / 8);
  assert.equal(shares["Soul & funk"], 1 / 8);
  assert.equal(shares.Jazz, 0);

  // Two genres in one family add up.
  const merged = familyShares([
    { genre: "House", count: 2 },
    { genre: "Techno", count: 2 },
  ]);
  assert.equal(merged.Electronic, 1);

  // shopAverage is the per-family mean; an empty list is all zeros.
  const a = familyShares([{ genre: "Rock", count: 1 }]);
  const b = familyShares([{ genre: "Jazz", count: 1 }]);
  const average = shopAverage([a, b]);
  assert.equal(average.Rock, 0.5);
  assert.equal(average.Jazz, 0.5);
  assert.equal(average.Electronic, 0);
  assert.equal(shopAverage([]).Rock, 0);

  // sharedMax is the largest single share across all people, never per card.
  const c = familyShares([
    { genre: "Rock", count: 1 },
    { genre: "Jazz", count: 3 },
  ]);
  assert.equal(sharedMax([a, b, c]), 1);
  assert.equal(sharedMax([c]), 0.75);
  assert.equal(sharedMax([]), 0);

  console.log("genre-families.test.ts: all assertions passed");
}

run();
