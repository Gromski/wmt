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

/**
 * The ritual's phase durations (UI-SPEC "Crate -> deck transition"). Every other
 * mode scales these by MODE_FACTOR rather than keeping a separate timeline
 * (crate-to-deck-transition.md "Motion patterns"). `scrim` is the crate fade
 * under the snappy rise; `cue` is the needle-arm ease on the deck.
 */
export const RITUAL_MS = {
  travel: 650,
  open: 900,
  rise: 550,
  scrim: 650,
  flight: 700,
  cue: 1100,
} as const;

/** Snappy is x0.6; the first-open ritual is x1; reduced has its own cross-fade. */
export const MODE_FACTOR: Record<TransitionMode, number> = {
  ritual: 1,
  snappy: 0.6,
  reduced: 1,
};

/** Reduced motion: the whole crate-to-deck change is this paper cross-fade. */
export const REDUCED_FADE_MS = 200;

/** Whole-millisecond phase durations for one mode. */
export type TransitionTimings = {
  travel: number;
  open: number;
  rise: number;
  scrim: number;
  flight: number;
  cue: number;
  fade: number;
};

/**
 * The timing table the crate overlay, the gatefold and the deck all read, so
 * the deck's landing wait always matches the overlay's flight. Reduced has no
 * flight; its cue (the deck's arm ease on a direct load) stays 1100.
 */
export function transitionTimings(mode: TransitionMode): TransitionTimings {
  if (mode === "reduced") {
    return {
      travel: 0,
      open: 0,
      rise: 0,
      scrim: 0,
      flight: 0,
      cue: RITUAL_MS.cue,
      fade: REDUCED_FADE_MS,
    };
  }
  const k = MODE_FACTOR[mode];
  return {
    travel: Math.round(RITUAL_MS.travel * k),
    open: Math.round(RITUAL_MS.open * k),
    rise: Math.round(RITUAL_MS.rise * k),
    scrim: Math.round(RITUAL_MS.scrim * k),
    flight: Math.round(RITUAL_MS.flight * k),
    cue: Math.round(RITUAL_MS.cue * k),
    fade: 0,
  };
}

/**
 * Click to the arm settling on the record, excluding the ritual's indefinite
 * wait for the visitor. The snappy overlay runs the rise and the scrim fade
 * together.
 */
export function needleDownMs(mode: TransitionMode): number {
  const t = transitionTimings(mode);
  if (mode === "reduced") return t.fade;
  if (mode === "snappy") return Math.max(t.rise, t.scrim) + t.flight + t.cue;
  return t.travel + t.open + t.rise + t.flight + t.cue;
}
