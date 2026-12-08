// year-colors.test.ts — specification harness for lib/year-colors.ts (Phase 5
// D-19). Pure, no DB/import-chain dependencies — runnable directly via
// `npx tsx lib/year-colors.test.ts`, mirroring lib/repeats.test.ts.

import assert from "node:assert/strict";

import { YEAR_COLORS, yearColors, yearTextColor } from "./year-colors";

function run() {
  // Every defined year returns the table entry.
  for (const year of [2021, 2022, 2023, 2024, 2025, 2026]) {
    const c = yearColors(year);
    assert.ok(c, `yearColors(${year}) returned nothing`);
    assert.match(c.bg, /^#[0-9a-f]{6}$/i, `${year} bg`);
    assert.match(c.fg, /^#[0-9a-f]{6}$/i, `${year} fg`);
    assert.match(c.accent, /^#[0-9a-f]{6}$/i, `${year} accent`);
  }

  // D-19: 2022 and 2023 use the darkened MW / IT hexes.
  assert.equal(yearColors(2022).bg, "#c23a25");
  assert.equal(yearColors(2023).bg, "#187559");
  assert.equal(yearColors(2026).bg, "#1c1a16");

  // Fail loudly: no cycling, no fallback, no invented 2027 colour.
  assert.throws(
    () => yearColors(2027),
    (err: unknown) =>
      err instanceof Error &&
      err.message.includes("2027") &&
      err.message.includes("lib/year-colors.ts"),
  );
  assert.equal(
    Object.hasOwn(YEAR_COLORS, 2027),
    false,
    "no 2027 colour may be invented in this phase",
  );

  // yearTextColor: accent when the year background is ink, else the bg itself.
  assert.equal(yearTextColor(2026), "#d9412b");
  assert.equal(yearTextColor(2022), "#c23a25");
  assert.equal(yearTextColor(2024), "#e3a512");

  console.log("year-colors.test.ts: all assertions passed");
}

run();
