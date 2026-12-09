// disposer.test.ts — specification harness for lib/disposer.ts. Pure logic,
// runnable directly via `npx tsx lib/disposer.test.ts`.

import assert from "node:assert/strict";

import { createDisposer } from "./disposer";

function run() {
  // run() calls each cleanup exactly once, in reverse registration order.
  {
    const calls: number[] = [];
    const d = createDisposer();
    assert.equal(d.done, false);
    d.add(() => calls.push(1));
    d.add(() => calls.push(2));
    d.add(() => calls.push(3));
    assert.deepEqual(d.run(), []);
    assert.deepEqual(calls, [3, 2, 1]);
    assert.equal(d.done, true);

    // Idempotent: a second run calls nothing and returns [].
    assert.deepEqual(d.run(), []);
    assert.deepEqual(calls, [3, 2, 1]);
  }

  // A throwing cleanup does not stop the others; run() does not throw.
  {
    const calls: string[] = [];
    const boom = new Error("boom");
    const d = createDisposer();
    d.add(() => calls.push("a"));
    d.add(() => {
      throw boom;
    });
    d.add(() => calls.push("c"));
    const errors = d.run();
    assert.deepEqual(calls, ["c", "a"]);
    assert.deepEqual(errors, [boom]);
  }

  // add() after run() calls the cleanup immediately; a throw is swallowed.
  {
    const d = createDisposer();
    d.run();
    let called = 0;
    d.add(() => {
      called++;
    });
    assert.equal(called, 1, "a late cleanup runs immediately");
    assert.doesNotThrow(() =>
      d.add(() => {
        throw new Error("late boom");
      }),
    );
    // And it is not registered twice: a further run() does not re-call it.
    d.run();
    assert.equal(called, 1);
  }

  console.log("disposer.test.ts: all assertions passed");
}

run();
