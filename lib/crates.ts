// crates.ts — pure crate grouping for the 3D /sessions dig (D-04, D-14).
// Sessions are filed into crates of two years each, counted from the earliest
// year in the data, so a first 2027 session creates a fourth crate on its own.
// No imports: the tests run bare under tsx.

export type CrateItem =
  | {
      kind: "divider";
      year: number;
      /** Sessions in this year. */
      count: number;
      /** Lowest and highest session number in this year (the catalogue range). */
      first: number;
      last: number;
    }
  | { kind: "record"; sessionNumber: number; year: number };

export type Crate = {
  index: number;
  /** "2021 – 22", or "2027" when the crate holds a single year. */
  label: string;
  /** Years present in the crate, oldest first. */
  years: number[];
  /** Newest year first: each year's divider, then its sessions newest first. */
  items: CrateItem[];
};

function crateLabel(years: number[]): string {
  if (years.length === 1) return String(years[0]);
  const first = years[0];
  const last = years[years.length - 1];
  return `${first} – ${String(last).slice(2)}`;
}

/**
 * Group sessions into crates of two years. Crates run oldest to newest
 * (left to right); inside a crate the newest year comes first, each year as a
 * divider followed by its sessions newest first.
 */
export function groupIntoCrates(
  sessions: { sessionNumber: number; year: number }[],
): Crate[] {
  if (sessions.length === 0) return [];
  const minYear = Math.min(...sessions.map((s) => s.year));

  const byCrate = new Map<number, Map<number, number[]>>();
  for (const s of sessions) {
    const crateIndex = Math.floor((s.year - minYear) / 2);
    let years = byCrate.get(crateIndex);
    if (!years) {
      years = new Map();
      byCrate.set(crateIndex, years);
    }
    const list = years.get(s.year);
    if (list) list.push(s.sessionNumber);
    else years.set(s.year, [s.sessionNumber]);
  }

  const crates: Crate[] = [];
  const orderedKeys = [...byCrate.keys()].sort((a, b) => a - b);
  for (const key of orderedKeys) {
    const years = byCrate.get(key) as Map<number, number[]>;
    const yearsAsc = [...years.keys()].sort((a, b) => a - b);
    const items: CrateItem[] = [];
    for (const year of [...yearsAsc].reverse()) {
      const numbers = [...(years.get(year) as number[])].sort((a, b) => b - a);
      items.push({
        kind: "divider",
        year,
        count: numbers.length,
        first: numbers[numbers.length - 1],
        last: numbers[0],
      });
      for (const sessionNumber of numbers) {
        items.push({ kind: "record", sessionNumber, year });
      }
    }
    crates.push({
      index: crates.length,
      label: crateLabel(yearsAsc),
      years: yearsAsc,
      items,
    });
  }
  return crates;
}

/**
 * Where the dig opens: the newest crate, on its first record (item 1, right
 * behind the newest divider).
 */
export function latestPosition(crates: Crate[]): {
  crate: number;
  item: number;
} {
  if (crates.length === 0) return { crate: 0, item: 0 };
  const crate = crates.length - 1;
  const item = crates[crate].items.findIndex((i) => i.kind === "record");
  return { crate, item: item === -1 ? 0 : item };
}
