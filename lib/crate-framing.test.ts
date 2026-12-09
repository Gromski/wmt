// crate-framing.test.ts — specification harness for lib/crate-framing.ts (G-05-9).
// Pure projection maths, no DOM or three.js — runnable directly via
// `npx tsx lib/crate-framing.test.ts`, mirroring lib/crates.test.ts. The
// goldens are a three.js r187 re-projection of the scene's pulled transform.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  applyFraming,
  type CanvasRect,
  easeFraming,
  fovFor,
  freeRect,
  IDENTITY_FRAMING,
  lean,
  pulledSleeveRect,
  pullFraming,
} from "./crate-framing";

const near = (actual: number, expected: number, eps: number, label: string) =>
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `${label}: ${actual} is not within ${eps} of ${expected}`,
  );

function nearRect(
  actual: CanvasRect,
  [left, top, right, bottom]: number[],
  eps: number,
  label: string,
) {
  near(actual.left, left, eps, `${label} left`);
  near(actual.top, top, eps, `${label} top`);
  near(actual.right, right, eps, `${label} right`);
  near(actual.bottom, bottom, eps, `${label} bottom`);
}

function run() {
  // (a) goldens: pulledSleeveRect(W, H, 1) against a three r187 re-projection.
  const goldens: [number, number, number[]][] = [
    [1068, 572, [382.69, 86.42, 685.31, 369.22]],
    [1068, 774, [329.25, 116.94, 738.75, 499.61]],
    [1068, 860, [306.5, 129.94, 761.5, 555.12]],
    [972, 774, [281.25, 116.94, 690.75, 499.61]],
    [716, 733, [164.1, 110.75, 551.9, 473.15]],
    [500, 400, [177.34, 104.16, 322.66, 239.96]],
  ];
  for (const [w, h, rect] of goldens) {
    nearRect(pulledSleeveRect(w, h, 1), rect, 0.05, `golden ${w}x${h}`);
  }

  // (b) the defect, pinned: unframed, the sleeve runs under the 380px panel.
  assert.ok(
    pulledSleeveRect(1068, 774, 1).right > 1068 - 380,
    "unframed 1068x774 sleeve must overlap the panel (the G-05-9 defect)",
  );

  // (c) the reported window.
  const reported = pullFraming({
    width: 1068,
    height: 774,
    item: 1,
    insets: { top: 60, right: 380, bottom: 0, left: 0 },
  });
  near(reported.zoom, 1, 1e-9, "reported zoom");
  near(reported.offsetX, 190, 1e-6, "reported offsetX");
  near(reported.offsetY, 0, 1e-9, "reported offsetY");
  const framed = applyFraming(
    pulledSleeveRect(1068, 774, 1),
    1068,
    774,
    reported,
  );
  assert.ok(framed.right <= 680, `framed right ${framed.right} must be <= 680`);
  assert.ok(framed.left >= 8, `framed left ${framed.left} must be >= 8`);

  // (d) grid: the framed sleeve lies inside the free rect.
  let cases = 0;
  for (const width of [600, 640, 716, 868, 972, 1068]) {
    for (const height of [376, 496, 572, 644, 774, 860, 1032]) {
      for (const item of [0, 1, 7, 15]) {
        for (const top of [60, 112]) {
          const insets = {
            top,
            right: Math.min(380, 0.88 * width),
            bottom: 0,
            left: 0,
          };
          const f = pullFraming({ width, height, item, insets });
          const label = `${width}x${height} item ${item} top ${top}`;
          assert.ok(f.zoom > 0 && f.zoom <= 1, `${label}: zoom ${f.zoom}`);
          const r = applyFraming(
            pulledSleeveRect(width, height, item),
            width,
            height,
            f,
          );
          const free = freeRect(width, height, insets);
          const eps = 1e-6;
          assert.ok(r.left >= free.left - eps, `${label}: left ${r.left}`);
          assert.ok(r.right <= free.right + eps, `${label}: right ${r.right}`);
          assert.ok(r.top >= free.top - eps, `${label}: top ${r.top}`);
          assert.ok(
            r.bottom <= free.bottom + eps,
            `${label}: bottom ${r.bottom}`,
          );
          cases++;
        }
      }
    }
  }
  assert.equal(cases, 6 * 7 * 4 * 2);

  // (e) phones keep today's behaviour.
  for (const width of [323, 450, 599]) {
    assert.deepEqual(
      pullFraming({
        width,
        height: 560,
        item: 1,
        insets: { top: 60, right: 0.88 * width, bottom: 0, left: 0 },
      }),
      IDENTITY_FRAMING,
      `phone ${width}`,
    );
  }

  // (f) degenerate input is the identity, never NaN.
  const insets = { top: 60, right: 380, bottom: 0, left: 0 };
  const degenerate = [
    { width: 0, height: 774, item: 1, insets },
    { width: 1068, height: 0, item: 1, insets },
    {
      width: 1068,
      height: 774,
      item: 1,
      insets: { ...insets, top: Number.NaN },
    },
    { width: 1068, height: 774, item: 1, insets: { ...insets, right: 1052 } },
    { width: 1068, height: 774, item: 1, insets: { ...insets, right: 1068 } },
    { width: Number.NaN, height: 774, item: 1, insets },
  ];
  for (const input of degenerate) {
    assert.deepEqual(
      pullFraming(input),
      IDENTITY_FRAMING,
      JSON.stringify(input),
    );
  }

  // (g) easing, fov branch, and the unchanged lean curve.
  const target = { zoom: 0.8, offsetX: 190, offsetY: 10 };
  assert.deepEqual(easeFraming(target, 0), IDENTITY_FRAMING);
  assert.deepEqual(easeFraming(target, 1), target);
  const half = easeFraming(target, 0.5);
  near(half.zoom, 0.9, 1e-12, "half zoom");
  near(half.offsetX, 95, 1e-12, "half offsetX");
  near(half.offsetY, 5, 1e-12, "half offsetY");
  assert.equal(fovFor(599), 48);
  assert.equal(fovFor(600), 34);
  near(lean(0), 0.33, 1e-9, "lean(0)");
  near(lean(1), 0.99, 1e-9, "lean(1)");
  near(lean(-1), -0.135, 1e-9, "lean(-1)");
  near(lean(5), 1.07, 1e-9, "lean(5)");
  near(lean(-9), -0.18, 1e-9, "lean(-9)");

  // (h) source guard: crate-scene.ts consumes the lib and carries no pose literals.
  const source = readFileSync(
    join(process.cwd(), "components/crate/crate-scene.ts"),
    "utf8",
  )
    .split("\n")
    .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line));
  const code = source.join("\n");
  assert.ok(
    code.includes('"@/lib/crate-framing"'),
    "crate-scene.ts must import from @/lib/crate-framing",
  );
  assert.ok(
    code.includes("setViewOffset("),
    "crate-scene.ts must call setViewOffset",
  );
  const poseLiteral =
    /3\.9 \+ pullT|0\.7 \+ pullT|8\.2|0\.0175|1\.9|0\.15 - k|w < 600 \? 48 : 34|2\.2, 2\.2, 0\.035|position\.y = 1\.1|\[-?1\.1, -?1\.1\]/;
  for (const line of source) {
    assert.ok(
      !poseLiteral.test(line),
      `pose literal left in crate-scene.ts: ${line.trim()}`,
    );
  }
  assert.ok(
    !source.some((line) =>
      /^(export )?function lean\b|^const GAP\b/.test(line),
    ),
    "crate-scene.ts must not declare its own lean() or GAP",
  );

  console.log("crate-framing.test.ts: all assertions passed");
}

run();
