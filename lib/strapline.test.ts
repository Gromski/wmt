// strapline.test.ts — runnable directly via `npx tsx lib/strapline.test.ts`.

import assert from "node:assert/strict";

import { buildStrapline, numberWord } from "./strapline";

function sessionsFor(years: number[]) {
  return years.map((year, i) => ({ sessionNumber: i + 1, year }));
}

function run() {
  // Real archive: 2021-2026 is three crates of two years.
  assert.equal(
    buildStrapline(sessionsFor([2021, 2021, 2022, 2023, 2024, 2025, 2026])),
    "Three crates. Six years. Dig in.",
  );
  // A first 2027 session opens a fourth crate and a seventh year.
  assert.equal(
    buildStrapline(sessionsFor([2021, 2022, 2023, 2024, 2025, 2026, 2027])),
    "Four crates. Seven years. Dig in.",
  );
  // Singular nouns.
  assert.equal(
    buildStrapline(sessionsFor([2024])),
    "One crate. One year. Dig in.",
  );
  // Empty data never throws.
  assert.equal(buildStrapline([]), "Zero crates. Zero years. Dig in.");
  // Words up to twenty, digits beyond.
  assert.equal(numberWord(20), "twenty");
  assert.equal(numberWord(21), "21");

  console.log("strapline.test.ts: all assertions passed");
}

run();
