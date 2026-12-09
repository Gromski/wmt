// spotify-playlist-match.ts — parse the public Spotify embed page and match a
// session's DB tracks to the playlist's tracks (quick 261209-ow5).
// Pure helper: no I/O, no @/lib/db. The script does the fetching and writing.

import {
  artistKeys,
  artistNameSet,
  artistsMatch,
  normalizeForMatch,
  titleKeys,
} from "./apple-catalog-match";

export type SpotifyTrack = {
  spotifyId: string;
  title: string;
  artist: string;
  durationMs: number | null;
  index: number;
};

export type SpotifyPlaylist = {
  name: string;
  tracks: SpotifyTrack[];
  skipped: number;
};

const SPOTIFY_ID_RE = /^[0-9A-Za-z]{22}$/;
const EMBED_PREFIX = "https://open.spotify.com/embed/playlist/";
const TRACK_URI_PREFIX = "spotify:track:";

/** Spotify IDs are exactly 22 base62 characters. */
export function isSpotifyId(id: string): boolean {
  return SPOTIFY_ID_RE.test(id);
}

/** Public embed page for a playlist; throws for anything that is not an ID. */
export function spotifyEmbedUrl(playlistId: string): string {
  if (!isSpotifyId(playlistId)) {
    throw new Error("invalid Spotify playlist id");
  }
  return `${EMBED_PREFIX}${playlistId}`;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Captures the body of the first <script> whose attributes carry the id. */
function extractNextData(html: string): string | null {
  const scriptRe = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  for (const m of html.matchAll(scriptRe)) {
    if (/\bid\s*=\s*["']?__NEXT_DATA__["']?(?=[\s>"']|$)/.test(m[1] ?? "")) {
      return m[2] ?? "";
    }
  }
  return null;
}

/**
 * Reads the track list out of a public embed page's __NEXT_DATA__ JSON.
 * Items that are not plain Spotify tracks are skipped and counted. Error
 * messages never include the page body.
 */
export function parseEmbedHtml(html: string): SpotifyPlaylist {
  const raw = extractNextData(html);
  if (raw === null) throw new Error("no __NEXT_DATA__ script");

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new Error("__NEXT_DATA__ is not valid JSON");
  }

  const props = isRecord(json) ? json.props : undefined;
  const pageProps = isRecord(props) ? props.pageProps : undefined;
  const state = isRecord(pageProps) ? pageProps.state : undefined;
  const data = isRecord(state) ? state.data : undefined;
  const entity = isRecord(data) ? data.entity : undefined;
  if (!isRecord(entity) || !Array.isArray(entity.trackList)) {
    throw new Error("embed JSON has no entity.trackList");
  }

  const tracks: SpotifyTrack[] = [];
  let skipped = 0;
  for (const it of entity.trackList as unknown[]) {
    if (!isRecord(it)) {
      skipped++;
      continue;
    }
    const { uri, title, subtitle, duration, entityType } = it;
    if (
      (entityType !== undefined && entityType !== "track") ||
      typeof uri !== "string" ||
      !uri.startsWith(TRACK_URI_PREFIX) ||
      !isSpotifyId(uri.slice(TRACK_URI_PREFIX.length)) ||
      typeof title !== "string" ||
      typeof subtitle !== "string"
    ) {
      skipped++;
      continue;
    }
    tracks.push({
      spotifyId: uri.slice(TRACK_URI_PREFIX.length),
      title,
      artist: subtitle,
      durationMs:
        typeof duration === "number" && Number.isFinite(duration)
          ? duration
          : null,
      index: tracks.length,
    });
  }

  return {
    name: typeof entity.name === "string" ? entity.name : "",
    tracks,
    skipped,
  };
}

/** Share of the pair score carried by the title. */
export const TITLE_WEIGHT = 0.6;
/** Share of the pair score carried by the artist. */
export const ARTIST_WEIGHT = 0.4;
/** Pairs scoring below this are never matched. */
export const MIN_PAIR_SCORE = 0.5;
/** Duration delta (ms) that counts as "the same recording" for rule (b). */
export const CLOSE_DURATION_MS = 3000;
/** A known duration delta above this (ms) always downgrades to uncertain. */
export const MAX_CONFIDENT_DURATION_DELTA_MS = 10000;

export type SessionTrack = {
  trackId: number;
  position: number;
  title: string;
  artistName: string;
  durationMs: number | null;
  spotifyId: string | null;
};

export type MatchedPair = {
  db: SessionTrack;
  spotify: SpotifyTrack;
  title: number;
  artist: number;
  score: number;
  durationDeltaMs: number | null;
  status: "confident" | "uncertain";
};

export type SessionMatch = {
  matched: MatchedPair[];
  spotifyOnly: SpotifyTrack[];
  appleOnly: SessionTrack[];
};

/** 2 x shared distinct tokens / (distinct tokens of both sides); 0 if either is empty. */
function tokenDice(a: string, b: string): number {
  const ta = new Set(a.split(" ").filter((t) => t !== ""));
  const tb = new Set(b.split(" ").filter((t) => t !== ""));
  if (ta.size === 0 || tb.size === 0) return 0;
  let shared = 0;
  for (const t of ta) if (tb.has(t)) shared++;
  return (2 * shared) / (ta.size + tb.size);
}

/** Title with every (...) / [...] segment and any " - ..." tail removed. */
function baseTitleKey(title: string): string {
  const stripped = title
    .replace(/\([^()]*\)|\[[^[\]]*\]/g, " ")
    .split(" - ")[0];
  const key = normalizeForMatch(stripped ?? "").replace(/^(?:the|an?) /, "");
  return key === "" ? titleKeys(title).core : key;
}

/**
 * Title similarity in [0, 1]. Structural tiers (identical, same after removing
 * remaster/feat. noise, same base title) outrank the fuzzy token overlap, which
 * is capped at 0.8.
 */
export function titleSimilarity(a: string, b: string): number {
  const ka = titleKeys(a);
  const kb = titleKeys(b);
  if (ka.exact !== "" && ka.exact === kb.exact) return 1;
  const squashedA = ka.exact.replace(/ /g, "");
  if (squashedA !== "" && squashedA === kb.exact.replace(/ /g, "")) return 1;
  if (ka.core !== "" && ka.core === kb.core) return 0.95;
  const baseA = baseTitleKey(a);
  if (baseA !== "" && baseA === baseTitleKey(b)) return 0.85;
  return 0.8 * tokenDice(ka.core, kb.core);
}

/** Artist similarity in [0, 1]: same credits, any shared credited name, else token overlap. */
export function artistSimilarity(a: string, b: string): number {
  if (artistsMatch(a, b)) return 1;
  const na = artistNameSet(a);
  const nb = artistNameSet(b);
  for (const n of na) if (nb.has(n)) return 0.8;
  return tokenDice(artistKeys(a).full, artistKeys(b).full);
}

type Candidate = MatchedPair & { dbIndex: number };

function classify(
  title: number,
  artist: number,
  delta: number | null,
): "confident" | "uncertain" {
  if (delta !== null && delta > MAX_CONFIDENT_DURATION_DELTA_MS) {
    return "uncertain";
  }
  if (title >= 0.95 && artist >= 0.8) return "confident";
  if (
    title >= 0.85 &&
    artist >= 0.5 &&
    delta !== null &&
    delta <= CLOSE_DURATION_MS
  ) {
    return "confident";
  }
  return "uncertain";
}

/**
 * One-to-one match of a session's DB tracks to its Spotify playlist. Title and
 * artist carry the score; duration only breaks ties and gates "confident".
 * Deterministic greedy assignment, best pairs first.
 */
export function matchSessionTracks(
  dbTracks: SessionTrack[],
  spotifyTracks: SpotifyTrack[],
): SessionMatch {
  const sortedDb = [...dbTracks].sort((x, y) => x.position - y.position);

  const candidates: Candidate[] = [];
  sortedDb.forEach((d, dbIndex) => {
    for (const s of spotifyTracks) {
      const title = titleSimilarity(d.title, s.title);
      const artist = artistSimilarity(d.artistName, s.artist);
      const delta =
        d.durationMs !== null && s.durationMs !== null
          ? Math.abs(d.durationMs - s.durationMs)
          : null;
      candidates.push({
        db: d,
        spotify: s,
        title,
        artist,
        score: TITLE_WEIGHT * title + ARTIST_WEIGHT * artist,
        durationDeltaMs: delta,
        status: classify(title, artist, delta),
        dbIndex,
      });
    }
  });

  candidates.sort(
    (p, q) =>
      q.score - p.score ||
      (p.durationDeltaMs ?? Number.POSITIVE_INFINITY) -
        (q.durationDeltaMs ?? Number.POSITIVE_INFINITY) ||
      Math.abs(p.dbIndex - p.spotify.index) -
        Math.abs(q.dbIndex - q.spotify.index) ||
      p.db.position - q.db.position ||
      p.spotify.index - q.spotify.index,
  );

  const usedDb = new Set<number>();
  const usedSpotify = new Set<number>();
  const matched: MatchedPair[] = [];
  for (const c of candidates) {
    if (c.score < MIN_PAIR_SCORE) continue;
    if (usedDb.has(c.db.trackId) || usedSpotify.has(c.spotify.index)) continue;
    usedDb.add(c.db.trackId);
    usedSpotify.add(c.spotify.index);
    const { dbIndex: _dbIndex, ...pair } = c;
    matched.push(pair);
  }
  matched.sort((p, q) => p.db.position - q.db.position);

  return {
    matched,
    spotifyOnly: spotifyTracks.filter((s) => !usedSpotify.has(s.index)),
    appleOnly: sortedDb.filter((d) => !usedDb.has(d.trackId)),
  };
}

export type SpotifyWritePlan = {
  writes: { trackId: number; spotifyId: string }[];
  alreadySet: number;
  conflicts: {
    trackId: number;
    position: number;
    existing: string;
    proposed: string;
  }[];
  uncertain: number;
};

/**
 * Which matched pairs may be written. Only confident pairs with a valid ID;
 * an existing different ID is a conflict, kept unless `force`.
 */
export function planSpotifyWrites(
  matched: MatchedPair[],
  opts: { force: boolean },
): SpotifyWritePlan {
  const plan: SpotifyWritePlan = {
    writes: [],
    alreadySet: 0,
    conflicts: [],
    uncertain: 0,
  };
  for (const m of matched) {
    if (m.status !== "confident") {
      plan.uncertain++;
      continue;
    }
    const proposed = m.spotify.spotifyId;
    if (!isSpotifyId(proposed)) continue;
    const existing = m.db.spotifyId;
    if (existing === null || existing === "") {
      plan.writes.push({ trackId: m.db.trackId, spotifyId: proposed });
    } else if (existing === proposed) {
      plan.alreadySet++;
    } else {
      plan.conflicts.push({
        trackId: m.db.trackId,
        position: m.db.position,
        existing,
        proposed,
      });
      if (opts.force) {
        plan.writes.push({ trackId: m.db.trackId, spotifyId: proposed });
      }
    }
  }
  return plan;
}
