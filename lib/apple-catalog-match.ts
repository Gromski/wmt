// apple-catalog-match.ts — recovery of Apple Music catalog IDs that the
// library-playlist `?include=catalog` relationship drops (quick 261207-jub).
// Pure helper — deliberately does NOT import @/lib/db or @/lib/auth. Network
// access happens only through the injected `deps`.

import {
  APPLE_STOREFRONT,
  type AppleCatalogSong,
} from "@/lib/apple-music-client";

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

  // (Step B, catalog search, is added in the follow-up task.)

  const recovered: CatalogRecovery[] = [];
  const unrecovered: MissingCatalogTrack[] = [];
  for (const t of tracks) {
    const r = recoveredByKey.get(t.key);
    if (r) recovered.push(r);
    else unrecovered.push(t);
  }
  return { recovered, unrecovered };
}
