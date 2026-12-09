// flight-lifecycle.test.ts — specification harness for lib/flight-lifecycle.ts.
// Pure logic with an injected fake clock, runnable directly via
// `npx tsx lib/flight-lifecycle.test.ts`, mirroring lib/transition-mode.test.ts.

import assert from "node:assert/strict";

import { ABANDON_MS, createFlightLifecycle } from "./flight-lifecycle";

/** A fake timer set: `advance` fires due callbacks in time order, including re-armed ones. */
function fakeClock(opts: { clearIsNoop?: boolean } = {}) {
  let now = 0;
  let nextHandle = 1;
  const timers = new Map<number, { callback: () => void; at: number }>();
  return {
    set(callback: () => void, ms: number): number {
      const handle = nextHandle++;
      timers.set(handle, { callback, at: now + ms });
      return handle;
    },
    clear(handle: number): void {
      if (opts.clearIsNoop) return;
      timers.delete(handle);
    },
    advance(ms: number): void {
      const target = now + ms;
      for (;;) {
        let dueHandle: number | null = null;
        let dueAt = Number.POSITIVE_INFINITY;
        for (const [handle, t] of timers) {
          if (t.at <= target && t.at < dueAt) {
            dueAt = t.at;
            dueHandle = handle;
          }
        }
        if (dueHandle === null) break;
        const due = timers.get(dueHandle);
        timers.delete(dueHandle);
        now = dueAt;
        due?.callback();
      }
      now = target;
    },
    pending(): number {
      return timers.size;
    },
  };
}

function setup(opts: { clearIsNoop?: boolean } = {}) {
  const clock = fakeClock(opts);
  const abandoned: number[] = [];
  const lifecycle = createFlightLifecycle({
    timers: clock,
    abandonMs: ABANDON_MS,
    onAbandon: (id) => abandoned.push(id),
  });
  return { clock, abandoned, lifecycle };
}

function run() {
  assert.equal(ABANDON_MS, 6000);

  // The ritual arms no timer: the gatefold waits for the visitor indefinitely.
  {
    const { clock, abandoned, lifecycle } = setup();
    const id = lifecycle.begin("ritual");
    assert.equal(lifecycle.current(), id);
    assert.equal(clock.pending(), 0);
    clock.advance(600000);
    assert.deepEqual(abandoned, []);
    assert.equal(clock.pending(), 0);
    assert.equal(lifecycle.current(), id);
  }

  // Snappy and reduced arm at begin: an overlay that never navigates is handed back.
  for (const mode of ["snappy", "reduced"] as const) {
    const { clock, abandoned, lifecycle } = setup();
    const id = lifecycle.begin(mode);
    assert.equal(clock.pending(), 1);
    clock.advance(ABANDON_MS - 1);
    assert.deepEqual(abandoned, []);
    clock.advance(1);
    assert.deepEqual(abandoned, [id]);
    assert.equal(lifecycle.current(), null);
    assert.equal(clock.pending(), 0);
    clock.advance(ABANDON_MS * 2);
    assert.deepEqual(abandoned, [id], `${mode}: abandons exactly once`);
  }

  // A started navigation re-arms the timer.
  {
    const { clock, abandoned, lifecycle } = setup();
    const id = lifecycle.begin("snappy");
    clock.advance(ABANDON_MS - 1);
    lifecycle.navigationStarted(id);
    assert.equal(clock.pending(), 1);
    clock.advance(ABANDON_MS - 1);
    assert.deepEqual(abandoned, [], "re-armed: not abandoned yet");
    clock.advance(1);
    assert.deepEqual(abandoned, [id]);
  }

  // Ritual: only a started navigation arms the timer.
  {
    const { clock, abandoned, lifecycle } = setup();
    const id = lifecycle.begin("ritual");
    clock.advance(60000);
    lifecycle.navigationStarted(id);
    assert.equal(clock.pending(), 1);
    clock.advance(ABANDON_MS);
    assert.deepEqual(abandoned, [id]);
  }

  // WR-01 race: a stale timer from flight A must never tear down flight B.
  {
    const { clock, abandoned, lifecycle } = setup();
    const a = lifecycle.begin("ritual");
    lifecycle.navigationStarted(a);
    clock.advance(5000);
    assert.equal(lifecycle.end(a), true);
    assert.equal(clock.pending(), 0);
    const b = lifecycle.begin("ritual");
    assert.notEqual(a, b);
    clock.advance(60000);
    assert.deepEqual(abandoned, [], "B is never abandoned by A's timer");
    assert.equal(lifecycle.current(), b);
  }

  // Stale callback: even when the timer cannot be cleared, an A-bound callback
  // that fires after B began does nothing.
  {
    const { clock, abandoned, lifecycle } = setup({ clearIsNoop: true });
    const a = lifecycle.begin("snappy");
    clock.advance(ABANDON_MS - 100);
    assert.equal(lifecycle.end(a), true);
    const b = lifecycle.begin("ritual");
    clock.advance(ABANDON_MS);
    assert.deepEqual(abandoned, [], "stale timer for A ignored");
    assert.equal(lifecycle.current(), b);
  }

  // end/navigationStarted for a flight that is no longer current do nothing.
  {
    const { clock, abandoned, lifecycle } = setup();
    const a = lifecycle.begin("ritual");
    assert.equal(lifecycle.end(a), true);
    const b = lifecycle.begin("ritual");
    assert.equal(lifecycle.end(a), false);
    assert.equal(lifecycle.current(), b);
    lifecycle.navigationStarted(a);
    assert.equal(clock.pending(), 0, "stale navigationStarted arms nothing");
    clock.advance(ABANDON_MS * 2);
    assert.deepEqual(abandoned, []);
    assert.equal(lifecycle.current(), b);
  }

  // end clears a snappy flight's timer.
  {
    const { clock, abandoned, lifecycle } = setup();
    const id = lifecycle.begin("snappy");
    assert.equal(clock.pending(), 1);
    assert.equal(lifecycle.end(id), true);
    assert.equal(clock.pending(), 0);
    assert.equal(lifecycle.current(), null);
    clock.advance(ABANDON_MS * 2);
    assert.deepEqual(abandoned, []);
  }

  // dispose clears the timer and the current flight, and the controller stays usable.
  {
    const { clock, abandoned, lifecycle } = setup();
    lifecycle.begin("snappy");
    lifecycle.dispose();
    assert.equal(clock.pending(), 0);
    assert.equal(lifecycle.current(), null);
    clock.advance(ABANDON_MS * 2);
    assert.deepEqual(abandoned, []);
    const id = lifecycle.begin("snappy");
    assert.equal(clock.pending(), 1);
    clock.advance(ABANDON_MS);
    assert.deepEqual(abandoned, [id]);
  }

  // Never more than one pending timer across a mixed sequence.
  {
    const { clock, lifecycle } = setup();
    const a = lifecycle.begin("snappy");
    assert.ok(clock.pending() <= 1);
    lifecycle.navigationStarted(a);
    assert.ok(clock.pending() <= 1);
    const b = lifecycle.begin("snappy");
    assert.ok(clock.pending() <= 1);
    lifecycle.navigationStarted(b);
    lifecycle.navigationStarted(b);
    assert.ok(clock.pending() <= 1);
    lifecycle.end(b);
    assert.ok(clock.pending() <= 1);
  }

  console.log("flight-lifecycle: all assertions passed");
}

run();
