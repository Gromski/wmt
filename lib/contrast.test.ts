// contrast.test.ts — WCAG contrast lock for the Phase 5 record-shop tokens
// (D-11, D-12, D-19). Reads app/globals.css, parses the :root (day) and .dark
// (night) custom properties, and asserts the contrast and distinctness rules
// the later slices depend on. Runnable from the repo root via
// `npx tsx lib/contrast.test.ts`.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { PRINT_INK, PRINT_ON_INK } from "./contributor-colors";
import { YEAR_COLORS } from "./year-colors";

type Tokens = Record<string, string>;

function parseBlock(css: string, selector: string): Tokens {
  const escaped = selector.replace(/[.]/g, "\\.");
  const match = css.match(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`));
  assert.ok(match, `could not find the ${selector} block in globals.css`);
  const tokens: Tokens = {};
  for (const [, name, value] of match[1].matchAll(
    /(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g,
  )) {
    tokens[name] = value.toLowerCase();
  }
  return tokens;
}

function luminance(hex: string): number {
  const channel = (i: number) => {
    const c = Number.parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2);
}

function ratio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function atLeast(min: number, label: string, fg: string, bg: string) {
  const r = ratio(fg, bg);
  assert.ok(
    r >= min,
    `${label}: ${fg} on ${bg} is ${r.toFixed(2)}:1, needs >= ${min}:1`,
  );
}

function need(tokens: Tokens, name: string): string {
  const value = tokens[name];
  assert.ok(value, `missing hex token ${name}`);
  return value;
}

const PEOPLE = ["mw", "jg", "js", "it"] as const;

function run() {
  const css = readFileSync(join(process.cwd(), "app/globals.css"), "utf8");
  const day = parseBlock(css, ":root");
  const night = parseBlock(css, ".dark");

  // --- Day (D-01, D-11) ---
  for (const p of PEOPLE) {
    atLeast(
      4.5,
      `day --on-${p} on --ink-${p}`,
      need(day, `--on-${p}`),
      need(day, `--ink-${p}`),
    );
  }
  atLeast(
    4.5,
    "day foreground on background",
    need(day, "--foreground"),
    need(day, "--background"),
  );
  atLeast(
    4.5,
    "day muted-foreground on background",
    need(day, "--muted-foreground"),
    need(day, "--background"),
  );
  atLeast(
    4.5,
    "day shop-accent-text on background",
    need(day, "--shop-accent-text"),
    need(day, "--background"),
  );
  atLeast(
    4.5,
    "day destructive on background",
    need(day, "--destructive"),
    need(day, "--background"),
  );
  atLeast(
    4.5,
    "day destructive on card",
    need(day, "--destructive"),
    need(day, "--card"),
  );
  atLeast(
    3,
    "day input border on background",
    need(day, "--input"),
    need(day, "--background"),
  );

  // --- Night (D-12) ---
  const nd = need(night, "--destructive");
  for (const surface of ["--background", "--card", "--secondary"]) {
    atLeast(4.5, `night destructive on ${surface}`, nd, need(night, surface));
  }
  assert.notEqual(
    nd,
    need(night, "--shop-accent"),
    "night --destructive must differ from the night accent (D-12)",
  );
  assert.notEqual(
    nd,
    need(night, "--ink-mw"),
    "night --destructive must differ from night MW ink (D-12)",
  );
  for (const p of PEOPLE) {
    atLeast(
      4.5,
      `night --on-${p} on --ink-${p}`,
      need(night, `--on-${p}`),
      need(night, `--ink-${p}`),
    );
  }
  atLeast(
    4.5,
    "night foreground on background",
    need(night, "--foreground"),
    need(night, "--background"),
  );
  atLeast(
    4.5,
    "night muted-foreground on background",
    need(night, "--muted-foreground"),
    need(night, "--background"),
  );

  // --- Year colours (D-19) ---
  for (const [year, c] of Object.entries(YEAR_COLORS)) {
    atLeast(4.5, `year ${year} fg on bg`, c.fg, c.bg);
  }

  // --- D-11 parity: CSS tokens, chart tokens and PRINT_INK agree (day) ---
  PEOPLE.forEach((p, i) => {
    const key = p.toUpperCase() as keyof typeof PRINT_INK;
    assert.equal(
      PRINT_INK[key].toLowerCase(),
      need(day, `--ink-${p}`),
      `PRINT_INK.${key} must equal day --ink-${p}`,
    );
    assert.equal(
      PRINT_ON_INK[key].toLowerCase(),
      need(day, `--on-${p}`),
      `PRINT_ON_INK.${key} must equal day --on-${p}`,
    );
    assert.equal(
      need(day, `--chart-${i + 1}`),
      need(day, `--ink-${p}`),
      `day --chart-${i + 1} must equal --ink-${p}`,
    );
    assert.equal(
      need(night, `--chart-${i + 1}`),
      need(night, `--ink-${p}`),
      `night --chart-${i + 1} must equal --ink-${p}`,
    );
  });

  console.log("contrast.test.ts: all assertions passed");
}

run();
