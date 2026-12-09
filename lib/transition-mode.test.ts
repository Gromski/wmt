// transition-mode.test.ts — specification harness for lib/transition-mode.ts.
// Pure logic with injected fake storages, runnable directly via
// `npx tsx lib/transition-mode.test.ts`, mirroring lib/repeats.test.ts.

import assert from "node:assert/strict";

import { ABANDON_MS } from "./flight-lifecycle";
import {
  chooseMode,
  markOpened,
  needleDownMs,
  OPENED_KEY,
  readOpened,
  transitionTimings,
} from "./transition-mode";

/** A Storage stand-in: a Map, optionally throwing on read and/or write. */
function fakeStorage(
  initial?: string,
  opts: { getThrows?: boolean; setThrows?: boolean } = {},
) {
  const data = new Map<string, string>();
  if (initial !== undefined) data.set(OPENED_KEY, initial);
  return {
    data,
    getItem(key: string): string | null {
      if (opts.getThrows) throw new Error("SecurityError");
      return data.get(key) ?? null;
    },
    setItem(key: string, value: string): void {
      if (opts.setThrows) throw new Error("QuotaExceededError");
      data.set(key, value);
    },
  };
}

function run() {
  // The key is part of the contract (UI-SPEC).
  assert.equal(OPENED_KEY, "wmt:opened-sessions");

  // chooseMode: reduced motion always wins.
  for (const opened of [true, false]) {
    for (const fitsRitual of [true, false]) {
      assert.equal(
        chooseMode({ reducedMotion: true, opened, fitsRitual }),
        "reduced",
        `reduced motion with opened=${opened} fitsRitual=${fitsRitual}`,
      );
    }
  }
  // A first open with room is the ritual.
  assert.equal(
    chooseMode({ reducedMotion: false, opened: false, fitsRitual: true }),
    "ritual",
  );
  // A later open is snappy.
  assert.equal(
    chooseMode({ reducedMotion: false, opened: true, fitsRitual: true }),
    "snappy",
  );
  // Too narrow for the gatefold is snappy, even on a first open.
  assert.equal(
    chooseMode({ reducedMotion: false, opened: false, fitsRitual: false }),
    "snappy",
  );

  // readOpened: nothing usable yields an empty set.
  assert.deepEqual(readOpened(null), new Set());
  assert.deepEqual(readOpened(fakeStorage()), new Set());
  assert.deepEqual(
    readOpened(fakeStorage(undefined, { getThrows: true })),
    new Set(),
  );
  assert.deepEqual(readOpened(fakeStorage("{not json")), new Set());
  assert.deepEqual(readOpened(fakeStorage('{"a":1}')), new Set());
  assert.deepEqual(readOpened(fakeStorage("7")), new Set());
  assert.deepEqual(readOpened(fakeStorage('"3"')), new Set());
  assert.deepEqual(readOpened(fakeStorage("null")), new Set());

  // readOpened: a valid array round-trips.
  assert.deepEqual(readOpened(fakeStorage("[3,12,33]")), new Set([3, 12, 33]));

  // readOpened: in a mixed array only integers survive.
  assert.deepEqual(
    readOpened(
      fakeStorage(
        JSON.stringify([
          1,
          "2",
          3.5,
          null,
          { n: 4 },
          [5],
          true,
          7,
          Number.POSITIVE_INFINITY,
          -2,
        ]),
      ),
    ),
    new Set([1, 7, -2]),
  );

  // readOpened: capped at 500 entries.
  const many = Array.from({ length: 800 }, (_, i) => i + 1);
  const capped = readOpened(fakeStorage(JSON.stringify(many)));
  assert.equal(capped.size, 500);
  assert.ok(capped.has(1) && capped.has(500) && !capped.has(501));

  // markOpened: writes, and is idempotent.
  const s = fakeStorage();
  markOpened(s, 29);
  assert.deepEqual(JSON.parse(s.data.get(OPENED_KEY) ?? "null"), [29]);
  markOpened(s, 29);
  assert.deepEqual(JSON.parse(s.data.get(OPENED_KEY) ?? "null"), [29]);
  markOpened(s, 4);
  assert.deepEqual(JSON.parse(s.data.get(OPENED_KEY) ?? "null"), [29, 4]);
  assert.equal(readOpened(s).has(29), true);

  // markOpened keeps what garbage storage held only when it was valid.
  const mixed = fakeStorage('[1,"x",2]');
  markOpened(mixed, 3);
  assert.deepEqual(JSON.parse(mixed.data.get(OPENED_KEY) ?? "null"), [1, 2, 3]);
  const garbage = fakeStorage("{oops");
  markOpened(garbage, 8);
  assert.deepEqual(JSON.parse(garbage.data.get(OPENED_KEY) ?? "null"), [8]);

  // markOpened never throws: no storage, a throwing setItem or getItem, junk numbers.
  assert.doesNotThrow(() => markOpened(null, 1));
  assert.doesNotThrow(() =>
    markOpened(fakeStorage(undefined, { setThrows: true }), 1),
  );
  assert.doesNotThrow(() =>
    markOpened(fakeStorage(undefined, { getThrows: true }), 1),
  );
  const untouched = fakeStorage();
  markOpened(untouched, Number.NaN);
  markOpened(untouched, 2.5);
  assert.equal(untouched.data.has(OPENED_KEY), false);

  // markOpened never grows past the cap: the oldest is forgotten.
  const full = fakeStorage(JSON.stringify(many.slice(0, 500)));
  markOpened(full, 9999);
  const after = JSON.parse(full.data.get(OPENED_KEY) ?? "[]") as number[];
  assert.equal(after.length, 500);
  assert.equal(after[after.length - 1], 9999);
  assert.equal(after.includes(1), false);

  // Timing table (SC-5): one source for the overlay, the gatefold and the deck.
  assert.deepEqual(transitionTimings("ritual"), {
    travel: 650,
    open: 900,
    rise: 550,
    scrim: 650,
    flight: 700,
    cue: 1100,
    fade: 0,
  });
  const ritual = transitionTimings("ritual");
  const snappy = transitionTimings("snappy");
  for (const phase of [
    "travel",
    "open",
    "rise",
    "scrim",
    "flight",
    "cue",
  ] as const) {
    assert.equal(
      snappy[phase],
      Math.round(ritual[phase] * 0.6),
      `snappy ${phase} is the ritual phase x0.6`,
    );
  }
  assert.equal(snappy.fade, 0);
  assert.deepEqual(transitionTimings("reduced"), {
    travel: 0,
    open: 0,
    rise: 0,
    scrim: 0,
    flight: 0,
    cue: 1100,
    fade: 200,
  });

  // Click to needle-down: snappy stays about 1.2s, reduced is the 200ms fade.
  assert.ok(needleDownMs("snappy") >= 1000 && needleDownMs("snappy") <= 1500);
  assert.equal(needleDownMs("reduced"), 200);
  assert.ok(needleDownMs("ritual") > needleDownMs("snappy"));

  // A normal snappy run never trips the abandon timer.
  assert.ok(ABANDON_MS > needleDownMs("snappy") + 1000);

  console.log("transition-mode.test.ts: all assertions passed");
}

run();
