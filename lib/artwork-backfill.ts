// artwork-backfill.ts — non-destructive artwork backfill core.
// Pure, no DB, no network: every side effect is an injected port. The only
// write operation available is `write`, which the caller implements as
// UPDATE ... SET artwork_url WHERE apple_id = ? AND artwork_url IS NULL.

import { type AppleArtwork, extractArtworkTemplate } from "./artwork";

export type BackfillResult = {
  requested: number;
  updated: number;
  notInCatalog: string[];
  invalidTemplate: string[];
  failedChunks: string[][];
};

export type BackfillDeps = {
  appleIds: string[];
  fetchChunk: (
    ids: string[],
  ) => Promise<{ id: string; attributes?: { artwork?: AppleArtwork } }[]>;
  write: (
    updates: { appleId: string; artworkUrl: string }[],
  ) => Promise<number>;
  sleep?: (ms: number) => Promise<void>;
  log?: (line: string) => void;
};

const CHUNK_SIZE = 100;
const MAX_ATTEMPTS = 3;
const DEFAULT_RETRY_MS = 2000;

function statusOf(err: unknown): number | null {
  if (typeof err === "object" && err !== null && "status" in err) {
    const s = (err as { status: unknown }).status;
    return typeof s === "number" ? s : null;
  }
  return null;
}

function retryAfterMsOf(err: unknown): number {
  if (typeof err === "object" && err !== null && "retryAfterSeconds" in err) {
    const s = (err as { retryAfterSeconds: unknown }).retryAfterSeconds;
    if (typeof s === "number" && s > 0) return s * 1000;
  }
  return DEFAULT_RETRY_MS;
}

export async function backfillArtwork(
  deps: BackfillDeps,
): Promise<BackfillResult> {
  const sleep =
    deps.sleep ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));
  const log = deps.log ?? (() => {});

  const ids = Array.from(new Set(deps.appleIds.filter((id) => id !== "")));
  const result: BackfillResult = {
    requested: ids.length,
    updated: 0,
    notInCatalog: [],
    invalidTemplate: [],
    failedChunks: [],
  };

  for (let i = 0; i < ids.length; i += CHUNK_SIZE) {
    const chunk = ids.slice(i, i + CHUNK_SIZE);

    let songs:
      | { id: string; attributes?: { artwork?: AppleArtwork } }[]
      | null = null;
    let waitMs = 0;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        songs = await deps.fetchChunk(chunk);
        break;
      } catch (err) {
        if (statusOf(err) !== 429 || attempt === MAX_ATTEMPTS) break;
        waitMs = waitMs === 0 ? retryAfterMsOf(err) : waitMs * 2;
        log(`rate limited, retrying chunk in ${waitMs}ms`);
        await sleep(waitMs);
      }
    }
    if (songs === null) {
      result.failedChunks.push(chunk);
      continue;
    }

    const byId = new Map(songs.map((s) => [s.id, s]));
    const updates: { appleId: string; artworkUrl: string }[] = [];
    for (const id of chunk) {
      const song = byId.get(id);
      if (!song) {
        result.notInCatalog.push(id);
        continue;
      }
      const template = extractArtworkTemplate(song.attributes?.artwork);
      if (template === null) {
        result.invalidTemplate.push(id);
        continue;
      }
      updates.push({ appleId: id, artworkUrl: template });
    }
    if (updates.length > 0) {
      result.updated += await deps.write(updates);
    }
  }

  return result;
}
