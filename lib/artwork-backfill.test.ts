// artwork-backfill.test.ts — specification harness for lib/artwork-backfill.ts.
// Pure: all I/O is injected. Runnable via `npx tsx lib/artwork-backfill.test.ts`.

import assert from "node:assert/strict";

import { backfillArtwork } from "./artwork-backfill";

const tpl = (id: string) =>
  `https://is1-ssl.mzstatic.com/image/thumb/${id}/{w}x{h}bb.jpg`;

type Song = { id: string; attributes?: { artwork?: { url?: string } } };
type Update = { appleId: string; artworkUrl: string };

const songFor = (id: string): Song => ({
  id,
  attributes: { artwork: { url: tpl(id) } },
});

async function run() {
  // 250 ids with duplicates and blanks -> 3 sequential chunks of <= 100.
  {
    const ids: string[] = [];
    for (let i = 1; i <= 250; i++) ids.push(String(i));
    const input = [...ids, "1", "2", "", ""];
    const requested: string[][] = [];
    const written: Update[][] = [];
    let inFlight = 0;
    let maxInFlight = 0;
    const result = await backfillArtwork({
      appleIds: input,
      fetchChunk: async (chunk) => {
        inFlight++;
        maxInFlight = Math.max(maxInFlight, inFlight);
        requested.push(chunk);
        await Promise.resolve();
        inFlight--;
        return chunk.map(songFor);
      },
      write: async (u) => {
        written.push(u);
        return u.length;
      },
      sleep: async () => {},
    });
    assert.deepEqual(
      requested.map((c) => c.length),
      [100, 100, 50],
    );
    assert.equal(maxInFlight, 1, "chunks are requested sequentially");
    assert.equal(result.requested, 250);
    assert.equal(result.updated, 250);
    assert.equal(written.length, 3, "write is called once per chunk");
    assert.deepEqual(result.notInCatalog, []);
    assert.deepEqual(result.failedChunks, []);
  }

  // Ids missing from a response land in notInCatalog; invalid templates are
  // reported and never passed to write; write gets only { appleId, artworkUrl }.
  {
    const written: Update[][] = [];
    const result = await backfillArtwork({
      appleIds: ["10", "11", "12", "13"],
      fetchChunk: async () => [
        songFor("10"),
        {
          id: "12",
          attributes: { artwork: { url: "https://evil.example/{w}x{h}" } },
        },
        { id: "13", attributes: {} },
      ],
      write: async (u) => {
        written.push(u);
        return u.length;
      },
      sleep: async () => {},
    });
    assert.deepEqual(result.notInCatalog, ["11"]);
    assert.deepEqual(result.invalidTemplate, ["12", "13"]);
    assert.equal(result.updated, 1);
    assert.deepEqual(written, [[{ appleId: "10", artworkUrl: tpl("10") }]]);
    for (const u of written.flat()) {
      assert.deepEqual(Object.keys(u).sort(), ["appleId", "artworkUrl"]);
    }
  }

  // 429 then success retries the same chunk and sleeps for Retry-After.
  {
    let calls = 0;
    const sleeps: number[] = [];
    const result = await backfillArtwork({
      appleIds: ["20"],
      fetchChunk: async (chunk) => {
        calls++;
        if (calls === 1) throw { status: 429, retryAfterSeconds: 1 };
        return chunk.map(songFor);
      },
      write: async (u) => u.length,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    });
    assert.equal(calls, 2);
    assert.deepEqual(sleeps, [1000]);
    assert.equal(result.updated, 1);
    assert.deepEqual(result.failedChunks, []);
  }

  // Three 429s record the chunk in failedChunks and the run continues.
  {
    const ids = Array.from({ length: 150 }, (_, i) => String(1000 + i));
    const sleeps: number[] = [];
    let calls = 0;
    const result = await backfillArtwork({
      appleIds: ids,
      fetchChunk: async (chunk) => {
        calls++;
        if (chunk[0] === "1000") throw { status: 429, retryAfterSeconds: 1 };
        return chunk.map(songFor);
      },
      write: async (u) => u.length,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    });
    assert.equal(calls, 4, "3 attempts on chunk 1, then chunk 2 proceeds");
    assert.deepEqual(sleeps, [1000, 2000], "backoff doubles per retry");
    assert.equal(result.failedChunks.length, 1);
    assert.equal(result.failedChunks[0].length, 100);
    assert.equal(result.updated, 50);
  }

  // Non-429 errors are not retried; the chunk is failed and the run continues.
  {
    let calls = 0;
    const result = await backfillArtwork({
      appleIds: ["30"],
      fetchChunk: async () => {
        calls++;
        throw { status: 500 };
      },
      write: async (u) => u.length,
      sleep: async () => {},
    });
    assert.equal(calls, 1);
    assert.deepEqual(result.failedChunks, [["30"]]);
  }

  console.log("artwork-backfill.test.ts: all assertions passed");
}

run();
