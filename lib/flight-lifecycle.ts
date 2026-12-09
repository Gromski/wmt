// flight-lifecycle.ts — the crate-to-deck flight's abandon timer (WR-01, SC-5).
// Pure, no DOM, timers injected so tests drive a fake clock. One controller owns
// the only abandon timer; every timer is bound to its flight id and does
// nothing once that flight has ended, so a stale timer from flight A can never
// tear down flight B.

import type { TransitionMode } from "./transition-mode";

/**
 * Longest a started navigation may leave the crate on screen before it is
 * handed back.
 */
export const ABANDON_MS = 6000;

export type FlightTimers = {
  set(callback: () => void, ms: number): number;
  clear(handle: number): void;
};

export type FlightLifecycle = {
  /** Start a flight. A ritual arms no timer (the gatefold waits indefinitely). */
  begin(mode: TransitionMode): number;
  /** The navigation to the deck started: re-arm the timer for this flight. */
  navigationStarted(id: number): void;
  /** The flight ended (Esc). Returns false when `id` is no longer current. */
  end(id: number): boolean;
  /** The id of the flight in progress, or null. */
  current(): number | null;
  /** Clear the timer and the current flight; the controller stays usable. */
  dispose(): void;
};

export function createFlightLifecycle(opts: {
  timers: FlightTimers;
  abandonMs: number;
  onAbandon: (id: number) => void;
}): FlightLifecycle {
  const { timers, abandonMs, onAbandon } = opts;
  let currentId: number | null = null;
  let nextId = 1;
  let handle: number | null = null;

  const clearTimer = () => {
    if (handle !== null) {
      timers.clear(handle);
      handle = null;
    }
  };

  const arm = (id: number) => {
    clearTimer();
    handle = timers.set(() => {
      // A stale callback (its flight already ended) does nothing.
      if (currentId !== id) return;
      handle = null;
      currentId = null;
      onAbandon(id);
    }, abandonMs);
  };

  return {
    begin(mode) {
      clearTimer();
      const id = nextId++;
      currentId = id;
      if (mode !== "ritual") arm(id);
      return id;
    },
    navigationStarted(id) {
      if (currentId !== id) return;
      arm(id);
    },
    end(id) {
      if (currentId !== id) return false;
      clearTimer();
      currentId = null;
      return true;
    },
    current() {
      return currentId;
    },
    dispose() {
      clearTimer();
      currentId = null;
    },
  };
}
