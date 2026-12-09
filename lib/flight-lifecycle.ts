// flight-lifecycle.ts — RED skeleton: the API with no behaviour yet.
import type { TransitionMode } from "./transition-mode";

export const ABANDON_MS = 6000;

export type FlightTimers = {
  set(callback: () => void, ms: number): number;
  clear(handle: number): void;
};

export type FlightLifecycle = {
  begin(mode: TransitionMode): number;
  navigationStarted(id: number): void;
  end(id: number): boolean;
  current(): number | null;
  dispose(): void;
};

export function createFlightLifecycle(_opts: {
  timers: FlightTimers;
  abandonMs: number;
  onAbandon: (id: number) => void;
}): FlightLifecycle {
  return {
    begin: () => 0,
    navigationStarted: () => {},
    end: () => false,
    current: () => null,
    dispose: () => {},
  };
}
