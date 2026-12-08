// crates.test.ts — specification harness for lib/crates.ts. Pure grouping, no
// DOM or three.js — runnable directly via `npx tsx lib/crates.test.ts`,
// mirroring lib/repeats.test.ts.

import assert from "node:assert/strict";

import { type Crate, groupIntoCrates, latestPosition } from "./crates";

/** The real archive: sessions numbered in date order, 2021:9 2022:5 2023:6 2024:5 2025:4 2026:4. */
function realSessions(): { sessionNumber: number; year: number }[] {
  const counts: [number, number][] = [
    [2021, 9],
    [2022, 5],
    [2023, 6],
    [2024, 5],
    [2025, 4],
    [2026, 4],
  ];
  const out: { sessionNumber: number; year: number }[] = [];
  let n = 1;
  for (const [year, count] of counts) {
    for (let i = 0; i < count; i++) out.push({ sessionNumber: n++, year });
  }
  return out;
}

const records = (c: Crate) => c.items.filter((i) => i.kind === "record");

function run() {
  // Real data: three crates labelled by year pair, 14 / 11 / 8 records.
  const crates = groupIntoCrates(realSessions());
  assert.equal(crates.length, 3);
  assert.deepEqual(
    crates.map((c) => c.label),
    ["2021 – 22", "2023 – 24", "2025 – 26"],
  );
  assert.deepEqual(
    crates.map((c) => records(c).length),
    [14, 11, 8],
  );
  assert.deepEqual(
    crates.map((c) => c.index),
    [0, 1, 2],
  );
  assert.deepEqual(crates[2].years, [2025, 2026]);

  // Newest year's divider first, then its sessions newest first.
  const newest = crates[2].items;
  assert.deepEqual(newest[0], {
    kind: "divider",
    year: 2026,
    count: 4,
    first: 30,
    last: 33,
  });
  assert.deepEqual(
    newest.slice(1, 5).map((i) => (i.kind === "record" ? i.sessionNumber : -1)),
    [33, 32, 31, 30],
  );
  // ...then the older year's divider and its sessions, still newest first.
  assert.equal(newest[5].kind, "divider");
  assert.equal(newest[5].kind === "divider" && newest[5].year, 2025);
  assert.deepEqual(
    newest.slice(6).map((i) => (i.kind === "record" ? i.sessionNumber : -1)),
    [29, 28, 27, 26],
  );
  // Every crate is dividers + records, one divider per year.
  for (const c of crates) {
    assert.equal(c.items.filter((i) => i.kind === "divider").length, 2);
    assert.equal(c.items.length, records(c).length + 2);
  }

  // latestPosition: newest crate, item 1 (right behind the newest divider).
  assert.deepEqual(latestPosition(crates), { crate: 2, item: 1 });
  const opening = crates[2].items[1];
  assert.ok(opening.kind === "record" && opening.sessionNumber === 33);

  // A first 2027 session creates a 4th crate labelled "2027".
  const withNew = groupIntoCrates([
    ...realSessions(),
    { sessionNumber: 34, year: 2027 },
  ]);
  assert.equal(withNew.length, 4);
  assert.equal(withNew[3].label, "2027");
  assert.deepEqual(withNew[3].years, [2027]);
  assert.equal(withNew[3].items.length, 2);
  assert.deepEqual(withNew[3].items[0], {
    kind: "divider",
    year: 2027,
    count: 1,
    first: 34,
    last: 34,
  });
  assert.deepEqual(withNew[3].items[1], {
    kind: "record",
    sessionNumber: 34,
    year: 2027,
  });
  assert.deepEqual(
    withNew.slice(0, 3).map((c) => c.label),
    ["2021 – 22", "2023 – 24", "2025 – 26"],
  );
  assert.deepEqual(latestPosition(withNew), { crate: 3, item: 1 });

  // A single-year dataset: one crate carrying that year's label.
  const single = groupIntoCrates([
    { sessionNumber: 1, year: 2024 },
    { sessionNumber: 2, year: 2024 },
  ]);
  assert.equal(single.length, 1);
  assert.equal(single[0].label, "2024");
  assert.deepEqual(latestPosition(single), { crate: 0, item: 1 });

  // Grouping counts pairs from the earliest year in the data, not from 2021.
  const offset = groupIntoCrates([
    { sessionNumber: 1, year: 2022 },
    { sessionNumber: 2, year: 2023 },
    { sessionNumber: 3, year: 2024 },
  ]);
  assert.deepEqual(
    offset.map((c) => c.label),
    ["2022 – 23", "2024"],
  );

  // Input order does not matter.
  const shuffled = groupIntoCrates([...realSessions()].reverse());
  assert.deepEqual(shuffled, crates);

  // Nothing to file: no crates and a harmless opening position.
  assert.deepEqual(groupIntoCrates([]), []);
  assert.deepEqual(latestPosition([]), { crate: 0, item: 0 });

  console.log("crates.test.ts: all assertions passed");
}

run();
