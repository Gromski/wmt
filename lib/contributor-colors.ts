// Phase 5 D-11 — single source of truth for contributor identity colours.
// Two views of the same data:
//   * CONTRIBUTOR_COLORS — CSS-var strings for DOM / Recharts consumers
//     (ContributorChip, analytics components). They re-theme with day/night
//     automatically because globals.css defines --ink-xx / --on-xx per theme.
//   * PRINT_INK / PRINT_ON_INK — day-theme hex maps for canvas, three.js and
//     SVG, where CSS variables cannot be read. Sleeves are theme-independent
//     print objects, so these are always the day values (D-11 darkens day MW
//     and IT so paper text on them passes 4.5:1).
// lib/contrast.test.ts locks PRINT_INK against the --ink-* tokens in globals.css.
export const CONTRIBUTOR_COLORS: Record<string, { bg: string; fg: string }> = {
  MW: { bg: "var(--ink-mw)", fg: "var(--on-mw)" },
  JG: { bg: "var(--ink-jg)", fg: "var(--on-jg)" },
  JS: { bg: "var(--ink-js)", fg: "var(--on-js)" },
  IT: { bg: "var(--ink-it)", fg: "var(--on-it)" },
};

export const PRINT_INK: Record<"MW" | "JG" | "JS" | "IT", string> = {
  MW: "#c23a25",
  JG: "#2747b0",
  JS: "#e3a512",
  IT: "#187559",
};

export const PRINT_ON_INK: Record<"MW" | "JG" | "JS" | "IT", string> = {
  MW: "#f3ecdf",
  JG: "#f3ecdf",
  JS: "#1c1a16",
  IT: "#f3ecdf",
};

/** Print colours for a picker; an unknown or null picker (unattributed slot) gets plain ink on paper. */
export function printInk(initials: string | null | undefined): {
  ink: string;
  on: string;
} {
  if (initials && Object.hasOwn(PRINT_INK, initials)) {
    const key = initials as keyof typeof PRINT_INK;
    return { ink: PRINT_INK[key], on: PRINT_ON_INK[key] };
  }
  return { ink: "#1c1a16", on: "#f3ecdf" };
}
