// sleeve-title.ts — D-05 / D-06: the sleeve spine title is always derived from
// sessions.theme. There is no stored sleeve title and no hand-written titles.
// Pure module, no imports, so tests run bare under tsx.

const WHOLE = 44;
const CLIP = 44;
const MIN_HEAD = 12;
// First numbered-prompt marker ("1." or "1)"), the same regex the sketch uses.
const MARK = /(?:^|\s)1[.)]\s/;
const STOP = new Set(
  "a an the of in on for to and or with by whom who that is at from".split(" "),
);

const trimEnd = (s: string) => s.replace(/[\s.:;,\-–—]+$/, "");

function dropStop(s: string): string {
  const w = s.split(" ");
  while (w.length > 2 && STOP.has(w[w.length - 1].toLowerCase())) w.pop();
  return w.join(" ");
}

/** Index of the first clause boundary outside brackets, or -1. */
function clauseEnd(s: string): number {
  let depth = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth = Math.max(0, depth - 1);
    else if (depth === 0) {
      if (/[.;:,]/.test(c) && /\s/.test(s[i + 1] ?? " ") && i >= MIN_HEAD) {
        return i;
      }
      if (
        c === " " &&
        /[-–—]/.test(s[i + 1] ?? "") &&
        s[i + 2] === " " &&
        i >= MIN_HEAD - 4
      ) {
        return i;
      }
    }
  }
  return -1;
}

/** Cuts at the last word boundary <= CLIP and appends an ellipsis. */
function clip(s: string): string {
  if (s.length <= CLIP) return s;
  const cut = s.slice(0, CLIP + 1);
  const sp = cut.lastIndexOf(" ");
  const head = sp >= MIN_HEAD ? cut.slice(0, sp) : s.slice(0, CLIP);
  return `${trimEnd(dropStop(trimEnd(head)))}…`;
}

export function catalogueNumber(n: number): string {
  return `WMT ${String(n).padStart(3, "0")}`;
}

// Fixed table, not toLocaleDateString: ICU renders September as "Sept" in
// en-GB, and the sleeve date label must read the same in every environment.
export const MONTHS = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
];

function monthYear(dateMs: number): string {
  const d = new Date(dateMs);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

function fallbackTitle(n: number, dateMs: number | null): string {
  const cat = catalogueNumber(n);
  return dateMs === null ? cat : `${cat}\n${monthYear(dateMs)}`;
}

/**
 * D-06 derive rule. Lead text before the first numbered prompt; the
 * "WMT nnn" + date fallback when the theme opens with a prompt; unnumbered
 * themes are used whole when short, else cut at a clause then word boundary.
 * Output is always <= 45 characters (a forced-break fallback is two short
 * lines).
 */
export function deriveSleeveTitle(
  theme: string,
  sessionNumber: number,
  dateMs: number | null,
): string {
  const t = theme.replace(/\s+/g, " ").trim();
  const m = MARK.exec(t);
  if (m) {
    const lead = trimEnd(t.slice(0, m.index));
    if (!lead) return fallbackTitle(sessionNumber, dateMs);
    return clip(lead);
  }
  const whole = trimEnd(t);
  if (whole.length === 0) return fallbackTitle(sessionNumber, dateMs);
  if (whole.length <= WHOLE) return whole;
  const e = clauseEnd(whole);
  return e > 0
    ? clip(trimEnd(dropStop(trimEnd(whole.slice(0, e)))))
    : clip(whole);
}
