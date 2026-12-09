// disposer.ts — a LIFO cleanup registry that survives throwing cleanups and
// late registrations. Pure, no DOM. Used by components/crate/crate-scene.ts so
// one path releases everything a scene acquired, on dispose and on a build
// failure alike (WR-02).

export type Disposer = {
  /** Register a cleanup. After run() it is called immediately instead. */
  add(cleanup: () => void): void;
  /** Call every cleanup once, newest first; returns the errors thrown. */
  run(): unknown[];
  readonly done: boolean;
};

export function createDisposer(): Disposer {
  const cleanups: (() => void)[] = [];
  let done = false;

  return {
    add(cleanup) {
      if (!done) {
        cleanups.push(cleanup);
        return;
      }
      // Too late to wait for run(): a resource acquired after teardown must
      // not outlive it.
      try {
        cleanup();
      } catch {
        // Best effort; nothing useful to do with it here.
      }
    },
    run() {
      if (done) return [];
      done = true;
      const errors: unknown[] = [];
      for (let i = cleanups.length - 1; i >= 0; i--) {
        try {
          cleanups[i]();
        } catch (err) {
          errors.push(err);
        }
      }
      cleanups.length = 0;
      return errors;
    },
    get done() {
      return done;
    },
  };
}
