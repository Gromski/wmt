// strapline.ts — the /sessions masthead strapline, built from data so it stays
// true once a 2027 session exists (UI-SPEC: "{n} crates. {y} years. Dig in.").
// Imports stay relative so the test runs bare under tsx.

import { groupIntoCrates } from "./crates";

const WORDS = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
  "twenty",
];

/** 0-20 as a word, larger numbers as digits. */
export function numberWord(n: number): string {
  return Number.isInteger(n) && n >= 0 && n < WORDS.length
    ? WORDS[n]
    : String(n);
}

function capitalise(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** "Three crates. Six years. Dig in." for the real archive. */
export function buildStrapline(
  sessions: { sessionNumber: number; year: number }[],
): string {
  const crates = groupIntoCrates(sessions).length;
  const years = new Set(sessions.map((s) => s.year)).size;
  const crateNoun = crates === 1 ? "crate" : "crates";
  const yearNoun = years === 1 ? "year" : "years";
  return `${capitalise(numberWord(crates))} ${crateNoun}. ${capitalise(numberWord(years))} ${yearNoun}. Dig in.`;
}
