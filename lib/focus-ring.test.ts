// focus-ring.test.ts — specification harness for the Phase 5 keyboard focus
// indicator (UI-SPEC focus rule, WCAG 2.4.7, review finding CR-01). The one
// indicator is the global `:focus-visible { outline: 2px solid var(--ring);
// outline-offset: 2px }` rule in app/globals.css `@layer base`. Runnable
// directly via `npx tsx lib/focus-ring.test.ts`.
//
// Why a primitive must NOT carry a bare `outline-none`: any utility sits in
// the `utilities` layer and beats the `@layer base` rule. Adding
// `focus-visible:outline-2` back is not a fix either: in Tailwind 4.3 the
// reset sets `--tw-outline-style: none` and `outline-2` reads
// `outline-style: var(--tw-outline-style)`, so the pair still draws nothing
// unless `focus-visible:outline-solid` is also present. Removing the reset
// is the fix that works.

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();

// Primitives that must carry no outline reset at all.
const PRIMITIVES = [
  "components/ui/select.tsx",
  "components/ui/toggle.tsx",
  "components/ui/button.tsx",
  "components/ui/input.tsx",
];

// Token-level exemptions from the outline-reset rule. An entry exempts only
// the identical token in that file, on a line containing the needle.
const ALLOWLIST = [
  {
    file: "components/transition/Gatefold.tsx",
    token: "outline-none",
    needle: "fixed inset-0 z-[9000]",
    reason:
      "tabIndex -1 dialog layer: a programmatic focus target, not a control",
  },
  {
    file: "components/ui/select.tsx",
    token: "outline-hidden",
    needle: "focus:bg-accent",
    reason:
      "SelectItem highlights with focus:bg-accent; Radix moves focus between items with arrow keys and items are never tab stops",
  },
];

// A class token is an outline reset when it is `outline-none` or `outline-hidden`, bare or behind
// any variant prefix (`focus:`, `focus-visible:`, stacked, arbitrary-variant),
// optionally important.
const RESET_TOKEN = /(^|[:!])outline-(none|hidden)!?$/;

// Every .tsx under a directory, recursively, as repo-relative paths.
function tsxFiles(rel: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(join(ROOT, rel), { withFileTypes: true })) {
    const child = `${rel}/${entry.name}`;
    if (entry.isDirectory()) out.push(...tsxFiles(child));
    else if (entry.name.endsWith(".tsx")) out.push(child);
  }
  return out;
}

// True when the line has a bare `outline-none` class token. Variant-prefixed
// pieces (`focus:outline-none`) and the different `outline-hidden` token are
// not bare.
function hasBareReset(line: string): boolean {
  return line.split(/[\s"'`]+/).includes("outline-none");
}

function read(rel: string): string {
  return readFileSync(join(ROOT, rel), "utf8");
}

function run() {
  // (a) the global focus rule exists in @layer base
  const css = read("app/globals.css");
  const baseStart = css.indexOf("@layer base");
  assert.ok(baseStart >= 0, "app/globals.css has an @layer base block");
  const base = css.slice(baseStart);
  const ruleMatch = base.match(/:focus-visible\s*\{([^}]*)\}/);
  assert.ok(ruleMatch, "@layer base contains a :focus-visible rule");
  const body = ruleMatch[1].replace(/\s+/g, " ");
  assert.ok(
    body.includes("outline: 2px solid var(--ring)"),
    ":focus-visible draws a 2px solid var(--ring) outline",
  );
  assert.ok(
    body.includes("outline-offset: 2px"),
    ":focus-visible offsets the outline by 2px",
  );

  // (b) shared primitives carry no bare outline reset
  for (const rel of PRIMITIVES) {
    read(rel)
      .split("\n")
      .forEach((line, i) => {
        assert.ok(
          !hasBareReset(line),
          `${rel}:${i + 1} carries a bare outline reset that cancels the global focus outline`,
        );
      });
  }

  // (c) repo-wide: no outline reset of any form outside the token allowlist.
  // The UI-SPEC outline is the only indicator, so there is no ring exemption.
  const offenders: string[] = [];
  const faintRings: string[] = [];
  for (const rel of [...tsxFiles("app"), ...tsxFiles("components")]) {
    read(rel)
      .split("\n")
      .forEach((line, i) => {
        for (const token of line.split(/[\s"'`]+/).filter(Boolean)) {
          if (RESET_TOKEN.test(token)) {
            const allowed = ALLOWLIST.some(
              (a) =>
                a.file === rel && a.token === token && line.includes(a.needle),
            );
            if (!allowed) offenders.push(`${rel}:${i + 1} ${token}`);
          }
          // (e) no focus-variant ring utility (the faint shadcn ring the
          // UI-SPEC replaced)
          if (/(^|:)focus(-visible)?:ring-/.test(token)) {
            faintRings.push(`${rel}:${i + 1} ${token}`);
          }
        }
      });
  }
  assert.deepEqual(
    offenders,
    [],
    `outline reset outside the allowlist: ${offenders.join(", ")}`,
  );
  assert.deepEqual(
    faintRings,
    [],
    `focus ring utility (the UI-SPEC outline replaces it): ${faintRings.join(", ")}`,
  );

  // (d) clip sites. A source scan cannot see clipping in general, so the known
  // clip sites are pinned here and the browser check proves the pixels.
  const tokens = (line: string): string[] =>
    line.split(/[\s"'`]+/).filter(Boolean);

  // Crate canvas: it fills an overflow-hidden frame, so any indicator on or
  // outside its own box is clipped away. The frame draws it instead.
  const crateFile = "components/crate/CrateView.tsx";
  const crateLines = read(crateFile).split("\n");
  const canvasAt = crateLines.findIndex((l) => l.includes("<canvas"));
  assert.ok(canvasAt >= 0, `${crateFile} has a <canvas`);
  const canvasClassAt = crateLines.findIndex(
    (l, i) => i > canvasAt && l.includes("className="),
  );
  assert.ok(canvasClassAt >= 0, `${crateFile} canvas has a className`);
  for (const token of tokens(crateLines[canvasClassAt])) {
    assert.ok(
      !token.includes("focus") && !/(^|:)(outline|ring)(-|$)/.test(token),
      `${crateFile}:${canvasClassAt + 1} canvas token "${token}": the crate canvas fills an overflow-hidden frame, so an indicator on or outside its box is clipped; the frame draws it`,
    );
  }
  const clipLines = crateLines
    .map((l, i) => ({ l, n: i + 1 }))
    .filter(({ l }) => l.includes("overflow-hidden"));
  assert.equal(
    clipLines.length,
    1,
    `${crateFile} has exactly one overflow-hidden line (found ${clipLines.map((c) => c.n).join(", ") || "none"})`,
  );
  const frameTokens = tokens(clipLines[0].l);
  for (const needed of [
    "has-[canvas:focus-visible]:outline-solid",
    "has-[canvas:focus-visible]:outline-2",
    "has-[canvas:focus-visible]:outline-offset-2",
    "has-[canvas:focus-visible]:outline-ring",
  ]) {
    assert.ok(
      frameTokens.includes(needed),
      `${crateFile}:${clipLines[0].n} crate frame is missing ${needed}`,
    );
  }

  // Crate navigation: below the sm breakpoint its scroller clips on both axes.
  // The 4px padding holds a 2px outline at 2px offset, and the negative margin
  // keeps the chips where they were.
  const chromeFile = "components/crate/CrateChrome.tsx";
  const chromeLines = read(chromeFile).split("\n");
  const navAt = chromeLines.findIndex((l) =>
    l.includes('aria-label="Crate navigation"'),
  );
  assert.ok(navAt >= 0, `${chromeFile} has the Crate navigation`);
  const navClassAt = chromeLines.findIndex(
    (l, i) => i > navAt && l.includes("className="),
  );
  assert.ok(navClassAt >= 0, `${chromeFile} crate navigation has a className`);
  const navTokens = tokens(chromeLines[navClassAt]);
  if (navTokens.includes("overflow-x-auto")) {
    for (const needed of ["-m-1", "p-1"]) {
      assert.ok(
        navTokens.includes(needed),
        `${chromeFile}:${navClassAt + 1} crate navigation scrolls but lacks ${needed}, so chip outlines are clipped`,
      );
    }
  }

  console.log("focus-ring.test.ts: all assertions passed");
}

run();
