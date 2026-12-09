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
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();

// Primitives that must carry no outline reset at all.
const PRIMITIVES = ["components/ui/select.tsx", "components/ui/toggle.tsx"];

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

  console.log("focus-ring.test.ts: all assertions passed");
}

run();
