// Phase 5 UI-SPEC §Year colours (D-19) — theme-independent sleeve, divider
// tab and year-chip colours. Pure module, no imports. D-19 darkens 2022 and
// 2023 to the same hexes as D-11's MW / IT so every year chip's paper text
// passes 4.5:1. Year colours are never used for people.

export type YearColors = { bg: string; fg: string; accent: string };

export const YEAR_COLORS: Record<number, YearColors> = {
  2021: { bg: "#2747b0", fg: "#f3ecdf", accent: "#e3a512" },
  2022: { bg: "#c23a25", fg: "#f3ecdf", accent: "#1c1a16" },
  2023: { bg: "#187559", fg: "#f3ecdf", accent: "#e3a512" },
  2024: { bg: "#e3a512", fg: "#1c1a16", accent: "#d9412b" },
  2025: { bg: "#5b3a8c", fg: "#f3ecdf", accent: "#e3a512" },
  2026: { bg: "#1c1a16", fg: "#f3ecdf", accent: "#d9412b" },
};

/**
 * Look up a year's colours. Throws for an undefined year instead of cycling or
 * reusing another year's colours: this is called while prerendering /sessions,
 * so the first 2027 session fails `next build` loudly until a colour is chosen
 * (UI-SPEC unresolved item; no 2027 colour is invented here).
 */
export function yearColors(year: number): YearColors {
  const c = YEAR_COLORS[year];
  if (!c) {
    throw new Error(
      `No year colour defined for ${year}: add it to lib/year-colors.ts (no cycling, per UI-SPEC)`,
    );
  }
  return c;
}

/** The UI-SPEC `--year` rule: the bg, or the accent when the bg is ink, so drop caps and year text stay visible. */
export function yearTextColor(year: number): string {
  const c = yearColors(year);
  return c.bg === "#1c1a16" ? c.accent : c.bg;
}
