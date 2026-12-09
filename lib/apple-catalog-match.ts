// apple-catalog-match.ts — recovery of Apple Music catalog IDs that the
// library-playlist `?include=catalog` relationship drops (quick 261207-jub).
// Pure helper — deliberately does NOT import @/lib/db or @/lib/auth. Network
// access happens only through the injected `deps`.

import {
  APPLE_STOREFRONT,
  type AppleCatalogSong,
} from "@/lib/apple-music-client";
import { extractArtworkTemplate } from "@/lib/artwork";

export type MissingCatalogTrack = {
  key: number;
  title: string;
  artistName: string;
  albumName: string | null;
  durationMs: number | null;
  playParamsCatalogId: string | null;
};

export type CatalogRecovery = {
  key: number;
  method: "playParams" | "search";
  appleId: string;
  isrc: string | null;
  releaseYear: number | null;
  genreNames: string[];
  matchedTitle: string;
  matchedArtist: string;
  matchedAlbum: string | null;
  url: string;
  artworkUrl: string | null;
};

/** Wire shape of the `appleIdRecovery` field on the SSE complete event. */
export type AppleIdRecoveryReport = {
  playParams: number;
  search: number;
  searchMatches: Array<{
    sessionNumber: number;
    title: string;
    artistName: string;
    matchedTitle: string;
    matchedArtist: string;
    matchedAlbum: string | null;
    appleId: string;
    url: string;
  }>;
  unrecovered: Array<{
    sessionNumber: number;
    title: string;
    artistName: string;
  }>;
};

export type RecoverDeps = {
  fetchSongs: (ids: string[]) => Promise<AppleCatalogSong[]>;
  searchSongs?: (term: string) => Promise<AppleCatalogSong[]>;
  log?: (line: string) => void;
};

/** Apple catalog song IDs are numeric; library IDs look like "i.xxx". */
export function isCatalogSongId(id: string): boolean {
  return /^\d+$/.test(id);
}

export function appleSongUrl(id: string): string {
  return `https://music.apple.com/${APPLE_STOREFRONT}/song/${id}`;
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export const DURATION_TOLERANCE_MS = 5000;
/** Wider tolerance when the full title (mix/remix segment included) matches. */
export const EXACT_TITLE_DURATION_TOLERANCE_MS = 30000;
/** Album-anchored matches only trust near-identical durations. */
export const ALBUM_DURATION_TOLERANCE_MS = 1000;

/**
 * Lowercases and strips diacritics (NFKD + combining marks; Cyrillic and other
 * scripts are kept as-is), drops apostrophes, spells "&" as "and" and
 * collapses every other non-letter/number run to a single space.
 */
export function normalizeForMatch(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['’‘`]/gu, "")
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

const DISTINGUISHING_WORDS = new Set([
  "mix",
  "remix",
  "dub",
  "edit",
  "live",
  "acoustic",
  "demo",
  "instrumental",
  "extended",
]);

const REMOVABLE_EXACT = new Set([
  "single version",
  "album version",
  "lp version",
  "original version",
  "mono",
  "stereo",
  "mono version",
  "stereo version",
]);

/**
 * A qualifier segment ("(...)", "[...]" or a trailing " - ..." part) is
 * removable when it is credit/remaster noise AND carries no word that makes
 * the recording a different version (mix, live, edit, ...).
 */
function isRemovableSegment(segment: string): boolean {
  const lower = segment.trim().toLowerCase();
  const noisy =
    /^(feat\.?|ft\.?|featuring|with)\s/.test(lower) ||
    lower.includes("remaster") ||
    REMOVABLE_EXACT.has(lower);
  if (!noisy) return false;
  return !normalizeForMatch(segment)
    .split(" ")
    .some((w) => DISTINGUISHING_WORDS.has(w));
}

/** The title with every removable qualifier segment taken out. */
function stripRemovableSegments(title: string): string {
  const withoutBrackets = title.replace(
    /\(([^()]*)\)|\[([^[\]]*)\]/g,
    (whole, paren: string | undefined, square: string | undefined) =>
      isRemovableSegment(paren ?? square ?? "") ? " " : whole,
  );
  const [base, ...suffixes] = withoutBrackets.split(" - ");
  const keptSuffixes = suffixes.filter((seg) => !isRemovableSegment(seg));
  return [base, ...keptSuffixes].join(" - ");
}

/** One leading article is ignored so "The Magic Number" = "Magic Number". */
function dropLeadingArticle(normalized: string): string {
  const stripped = normalized.replace(/^(?:the|an?) /, "");
  return stripped === "" ? normalized : stripped;
}

export function titleKeys(title: string): { exact: string; core: string } {
  const exact = dropLeadingArticle(normalizeForMatch(title));
  const core = dropLeadingArticle(
    normalizeForMatch(stripRemovableSegments(title)),
  );
  return { exact, core: core === "" ? exact : core };
}

const ARTIST_SPLIT_RE =
  /\s*,\s*|\s*&\s*|\s+(?:x|vs\.?|feat\.?|ft\.?|featuring|with)\s+/i;

/** Credited names in their original spelling, split on collaboration markers. */
function creditedNames(artist: string): string[] {
  return artist
    .split(ARTIST_SPLIT_RE)
    .map((n) => n.trim())
    .filter((n) => n !== "");
}

function normalizeArtist(name: string): string {
  return normalizeForMatch(name).replace(/^the /, "");
}

export function artistKeys(artist: string): { full: string; primary: string } {
  const full = normalizeArtist(artist);
  const first = creditedNames(artist)[0];
  return { full, primary: first ? normalizeArtist(first) : "" };
}

/** Normalised credited names as a set (order-independent). */
export function artistNameSet(artist: string): Set<string> {
  return new Set(
    creditedNames(artist)
      .map(normalizeArtist)
      .filter((n) => n !== ""),
  );
}

function setsEqual(a: Set<string>, b: Set<string>): boolean {
  if (a.size !== b.size) return false;
  for (const n of a) if (!b.has(n)) return false;
  return true;
}

export function artistsMatch(a: string, b: string): boolean {
  const ka = artistKeys(a);
  const kb = artistKeys(b);
  if (ka.full === "" || kb.full === "") return false;
  if (ka.full === kb.full || (ka.primary !== "" && ka.primary === kb.primary)) {
    return true;
  }
  // Same credited names in a different order ("A & B" vs "B & A").
  return setsEqual(artistNameSet(a), artistNameSet(b));
}

const MIXED_MARKER_RE = /\[mixed\]|\(mixed\)|\bdj mix\b/i;

function hasMixedMarker(s: string | undefined): boolean {
  return s !== undefined && MIXED_MARKER_RE.test(s);
}

export type MatchTier = "exact" | "core" | "album";

export function pickCatalogMatch(
  track: {
    title: string;
    artistName: string;
    albumName: string | null;
    durationMs: number | null;
  },
  candidates: AppleCatalogSong[],
): { song: AppleCatalogSong; tier: MatchTier } | null {
  const want = titleKeys(track.title);
  const wantAlbum = track.albumName ? normalizeForMatch(track.albumName) : "";
  const trackIsMixed =
    hasMixedMarker(track.title) || hasMixedMarker(track.albumName ?? undefined);

  type Scored = {
    song: AppleCatalogSong;
    tier: MatchTier;
    albumMatch: boolean;
    delta: number;
    order: number;
  };
  const scored: Scored[] = [];

  candidates.forEach((song, order) => {
    const attrs = song.attributes;
    if (!isCatalogSongId(song.id) || !attrs?.name || !attrs.artistName) return;

    // DJ-mix versions are different recordings of the same title.
    if (
      !trackIsMixed &&
      (hasMixedMarker(attrs.name) || hasMixedMarker(attrs.albumName))
    ) {
      return;
    }

    if (!artistsMatch(track.artistName, attrs.artistName)) return;

    const durationKnown =
      track.durationMs !== null && attrs.durationInMillis !== undefined;
    const delta = durationKnown
      ? Math.abs((track.durationMs as number) - (attrs.durationInMillis ?? 0))
      : Number.POSITIVE_INFINITY;

    const got = titleKeys(attrs.name);
    const albumMatch =
      wantAlbum !== "" &&
      attrs.albumName !== undefined &&
      normalizeForMatch(attrs.albumName) === wantAlbum;

    let tier: MatchTier | null = null;
    if (got.exact === want.exact) {
      if (!durationKnown || delta <= EXACT_TITLE_DURATION_TOLERANCE_MS) {
        tier = "exact";
      }
    } else if (
      durationKnown &&
      delta <= DURATION_TOLERANCE_MS &&
      got.core === want.core
    ) {
      tier = "core";
    } else if (
      albumMatch &&
      durationKnown &&
      delta <= ALBUM_DURATION_TOLERANCE_MS
    ) {
      tier = "album";
    }
    if (tier === null) return;

    scored.push({ song, tier, albumMatch, delta, order });
  });

  const pool =
    ["exact", "core", "album"]
      .map((t) => scored.filter((c) => c.tier === t))
      .find((group) => group.length > 0) ?? [];
  pool.sort(
    (a, b) =>
      Number(b.albumMatch) - Number(a.albumMatch) ||
      a.delta - b.delta ||
      a.order - b.order,
  );
  const best = pool[0];
  if (!best) return null;
  if (best.tier === "album") {
    // A title-blind match is only safe when the album offers one candidate.
    const titles = new Set(
      pool.map((c) => titleKeys(c.song.attributes?.name ?? "").exact),
    );
    if (titles.size > 1) return null;
  }
  return { song: best.song, tier: best.tier };
}

/** Search term: title minus noise segments (mix names stay) plus primary artist. */
export function buildSearchTerm(title: string, artistName: string): string {
  const cleanTitle = stripRemovableSegments(title)
    .replace(/[()[\]]/g, " ")
    .replace(/ - /g, " ");
  const primary = creditedNames(artistName)[0] ?? "";
  return `${cleanTitle} ${primary}`.replace(/\s+/g, " ").trim();
}

function recoveryFromSong(
  track: MissingCatalogTrack,
  song: AppleCatalogSong,
  method: CatalogRecovery["method"],
): CatalogRecovery {
  const attrs = song.attributes;
  const releaseDate = attrs?.releaseDate;
  return {
    key: track.key,
    method,
    appleId: song.id,
    isrc: attrs?.isrc ?? null,
    releaseYear: releaseDate ? Number(releaseDate.slice(0, 4)) || null : null,
    genreNames: attrs?.genreNames ?? [],
    matchedTitle: attrs?.name ?? track.title,
    matchedArtist: attrs?.artistName ?? track.artistName,
    matchedAlbum: attrs?.albumName ?? track.albumName,
    url: appleSongUrl(song.id),
    artworkUrl: extractArtworkTemplate(attrs?.artwork),
  };
}

/**
 * Recovers catalog IDs for library tracks that came back without a catalog
 * relationship. Never throws: a failing lookup leaves the affected tracks in
 * `unrecovered`. Every input key appears exactly once across the two lists
 * (`unrecovered` keeps input order).
 */
export async function recoverCatalogIds(
  tracks: MissingCatalogTrack[],
  deps: RecoverDeps,
): Promise<{
  recovered: CatalogRecovery[];
  unrecovered: MissingCatalogTrack[];
}> {
  const log = deps.log ?? (() => {});
  const recoveredByKey = new Map<number, CatalogRecovery>();

  // Step A: playParams catalogId, confirmed against the storefront catalog.
  const ids = Array.from(
    new Set(
      tracks
        .map((t) => t.playParamsCatalogId)
        .filter((id): id is string => id !== null && isCatalogSongId(id)),
    ),
  );

  if (ids.length > 0) {
    let songs: AppleCatalogSong[] = [];
    let lookupFailed = false;
    try {
      songs = await deps.fetchSongs(ids);
    } catch (err) {
      lookupFailed = true;
      log(`playParams catalog lookup failed: ${errorMessage(err)}`);
    }
    const byId = new Map(songs.map((s) => [s.id, s]));
    for (const t of tracks) {
      const id = t.playParamsCatalogId;
      if (id === null || !isCatalogSongId(id)) continue;
      const found = byId.get(id);
      if (found) {
        recoveredByKey.set(t.key, recoveryFromSong(t, found, "playParams"));
      } else if (!lookupFailed) {
        log(`playParams catalogId ${id} not in ${APPLE_STOREFRONT} catalog`);
      }
    }
  }

  // Step B: strict catalog search for tracks still missing. Sequential on
  // purpose (no Promise.all) to stay well under Apple's rate limits.
  if (deps.searchSongs) {
    for (const t of tracks) {
      if (recoveredByKey.has(t.key)) continue;
      const term = buildSearchTerm(t.title, t.artistName);
      if (term === "") continue;
      let results: AppleCatalogSong[];
      try {
        results = await deps.searchSongs(term);
      } catch (err) {
        log(
          `catalog search failed for "${t.title}" - ${t.artistName}: ${errorMessage(err)}`,
        );
        continue;
      }
      const match = pickCatalogMatch(t, results);
      if (match) {
        recoveredByKey.set(t.key, recoveryFromSong(t, match.song, "search"));
      }
    }
  }

  const recovered: CatalogRecovery[] = [];
  const unrecovered: MissingCatalogTrack[] = [];
  for (const t of tracks) {
    const r = recoveredByKey.get(t.key);
    if (r) recovered.push(r);
    else unrecovered.push(t);
  }
  return { recovered, unrecovered };
}
