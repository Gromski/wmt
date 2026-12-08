// crate-labels.ts — the words the crate chrome shows and announces (UI-SPEC
// info card and live region). Pure, no DOM: the tests run bare under tsx, so
// imports stay relative.

import { catalogueNumber } from "./sleeve-title";

const FULL_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** "1 session" when n is 1, else "{n} sessions" (UI-SPEC zero-one-many). */
export function sessionsLabel(n: number): string {
  return `${n} ${n === 1 ? "session" : "sessions"}`;
}

/** "WMT 004–011", or one catalogue number when the year has a single session. */
export function catalogueRange(first: number, last: number): string {
  return first === last
    ? catalogueNumber(first)
    : `${catalogueNumber(first)}–${String(last).padStart(3, "0")}`;
}

/** "12 March 2024" in UTC (sessions are dated as UTC midnights), null when undated. */
export function longDate(dateMs: number | null): string | null {
  if (dateMs === null) return null;
  const d = new Date(dateMs);
  return `${d.getUTCDate()} ${FULL_MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** Sleeve titles carry a newline when they fall back to "WMT nnn" + month. */
export function flatTitle(title: string): string {
  return title.replace(/\s*\n\s*/g, " ");
}

/** The polite live-region text for a selected record. */
export function announceRecord(input: {
  sessionNumber: number;
  title: string;
  dateMs: number | null;
  pulled: boolean;
}): string {
  const cat = catalogueNumber(input.sessionNumber);
  const title = flatTitle(input.title);
  // A fallback title already opens with the catalogue number.
  const head = title.startsWith(cat) ? title : `${cat}, ${title}`;
  if (input.pulled) {
    return `${head}, pulled up. Tracklist open. Press Escape to put it back.`;
  }
  const date = longDate(input.dateMs);
  return `${head}${date ? `, ${date}` : ""}. Press Enter to pull it up.`;
}

/** The polite live-region text for a selected year divider. */
export function announceDivider(input: {
  year: number;
  count: number;
}): string {
  return `${input.year}, ${sessionsLabel(input.count)}. Press Enter to step into ${input.year}.`;
}
