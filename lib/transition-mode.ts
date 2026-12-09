// transition-mode.ts — which crate-to-deck transition a record gets (D-04), and
// the per-browser memory of which sessions have been opened. Pure: no imports,
// no globals. Storage is injected so the tests (and the click handler) decide
// what to pass; browser storage is user-editable, may be full, and may throw
// (private mode, blocked cookies), so every access is guarded (T-05-20).

/** localStorage key holding a JSON array of opened session numbers. */
export const OPENED_KEY = "wmt:opened-sessions";

export type TransitionMode = "ritual" | "snappy" | "reduced";

/** Opened sessions kept; the archive is ~33 sessions, this is a ceiling for tampered data. */
const MAX_OPENED = 500;

/**
 * Reduced motion always gets the 200ms cross-fade. Otherwise the first open of
 * a session gets the gatefold ritual, a later open (or a viewport too narrow
 * for the gatefold) gets the snappy flight.
 */
export function chooseMode(input: {
  reducedMotion: boolean;
  /** This session has been opened in this browser before. */
  opened: boolean;
  /** The viewport is wide enough for the gatefold (>= 360px). */
  fitsRitual: boolean;
}): TransitionMode {
  if (input.reducedMotion) return "reduced";
  if (input.opened || !input.fitsRitual) return "snappy";
  return "ritual";
}

/**
 * The opened session numbers. Anything unexpected (no storage, a throwing
 * getItem, invalid JSON, a non-array) yields an empty set; inside an array only
 * integers are kept, and at most MAX_OPENED of them.
 */
export function readOpened(
  storage: Pick<Storage, "getItem"> | null,
): Set<number> {
  const opened = new Set<number>();
  if (!storage) return opened;
  try {
    const raw = storage.getItem(OPENED_KEY);
    if (raw === null) return opened;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return opened;
    for (const value of parsed) {
      if (typeof value === "number" && Number.isInteger(value)) {
        opened.add(value);
        if (opened.size >= MAX_OPENED) break;
      }
    }
  } catch {
    return new Set();
  }
  return opened;
}

/** Remember that a session was opened. Idempotent; never throws. */
export function markOpened(
  storage: Pick<Storage, "getItem" | "setItem"> | null,
  sessionNumber: number,
): void {
  if (!storage || !Number.isInteger(sessionNumber)) return;
  try {
    const opened = readOpened(storage);
    if (opened.has(sessionNumber)) return;
    opened.add(sessionNumber);
    // Past the ceiling, forget the oldest rather than refuse the new one.
    const kept = Array.from(opened).slice(-MAX_OPENED);
    storage.setItem(OPENED_KEY, JSON.stringify(kept));
  } catch {
    // Quota exceeded or storage unavailable: the ritual just plays again next time.
  }
}

// RED skeleton: timing table not implemented yet.
export type TransitionTimings = {
  travel: number;
  open: number;
  rise: number;
  scrim: number;
  flight: number;
  cue: number;
  fade: number;
};
export function transitionTimings(_mode: TransitionMode): TransitionTimings {
  return { travel: 0, open: 0, rise: 0, scrim: 0, flight: 0, cue: 0, fade: 0 };
}
export function needleDownMs(_mode: TransitionMode): number {
  return 0;
}
