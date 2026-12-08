// apple-music-client.ts — Server-side Apple Music API client
// Pure helper — no imports from @/lib/auth or @/lib/db.

export const AM_BASE = "https://api.music.apple.com/v1";

/**
 * Minimal Apple Music library playlist type.
 * [ASSUMED] Shape derived from Apple Music API docs and community forum examples.
 * Official TypeScript SDK does not exist for this endpoint.
 */
export interface ApplePlaylist {
  id: string;
  attributes?: {
    name?: string;
    description?: {
      standard?: string;
    };
  };
}

/**
 * Minimal Apple Music library song type with catalog relationship.
 * [ASSUMED] Shape derived from Apple Developer Forums thread/688774 and thread/132606.
 * ISRC is NOT on library-songs directly — must use ?include=catalog (Pitfall 4).
 */
export interface AppleLibrarySong {
  id: string;
  attributes: {
    name: string;
    artistName: string;
    albumName?: string;
    trackNumber?: number;
    durationInMillis?: number;
    playParams?: {
      catalogId?: string;
    };
  };
  relationships?: {
    catalog?: {
      data?: Array<{
        id?: string;
        attributes?: {
          isrc?: string;
          releaseDate?: string;
          genreNames?: string[];
          artwork?: { url?: string; width?: number; height?: number };
        };
      }>;
    };
  };
}

/**
 * Performs an authenticated GET to the Apple Music API.
 * Uses the two-header auth pattern: Authorization (developer JWT) + Music-User-Token.
 * Throws Error("Apple Music API <status> on <path>") on non-2xx — no token in message.
 */
export async function appleGet<T>(
  path: string,
  devToken: string,
  userToken: string,
): Promise<T> {
  const res = await fetch(`${AM_BASE}${path}`, {
    headers: {
      Authorization: `Bearer ${devToken}`,
      "Music-User-Token": userToken,
    },
  });

  if (!res.ok) {
    throw new Error(`Apple Music API ${res.status} on ${path}`);
  }

  return res.json() as Promise<T>;
}

/**
 * Fetches ALL library playlists for the authenticated user, paginating with limit=100.
 * Filters out phantom records where attributes?.name is falsy (Pitfall 8).
 */
export async function fetchAllLibraryPlaylists(
  devToken: string,
  userToken: string,
): Promise<ApplePlaylist[]> {
  const all: ApplePlaylist[] = [];
  let offset = 0;
  const limit = 100; // [ASSUMED] max per request per Apple forums reports

  while (true) {
    const page = await appleGet<{ data: ApplePlaylist[]; next?: string }>(
      `/me/library/playlists?limit=${limit}&offset=${offset}`,
      devToken,
      userToken,
    );

    // Filter phantom records (Pitfall 8) before accumulating
    const validRecords = page.data.filter((p) => Boolean(p.attributes?.name));
    all.push(...validRecords);

    // Stop when fewer results than the limit (last page) or no next cursor
    if (!page.next || page.data.length < limit) {
      break;
    }
    offset += limit;
  }

  return all;
}

/**
 * Fetches ALL tracks for a given library playlist, paginating with limit=100.
 * Includes ?include=catalog to get ISRC + releaseDate from the catalog relationship (Pitfall 4).
 */
export async function fetchPlaylistTracks(
  playlistId: string,
  devToken: string,
  userToken: string,
): Promise<AppleLibrarySong[]> {
  const all: AppleLibrarySong[] = [];
  let offset = 0;

  while (true) {
    const page = await appleGet<{
      data: AppleLibrarySong[];
      next?: string;
    }>(
      `/me/library/playlists/${playlistId}/tracks?include=catalog&limit=100&offset=${offset}`,
      devToken,
      userToken,
    );

    all.push(...page.data);

    if (!page.next || page.data.length < 100) {
      break;
    }
    offset += 100;
  }

  return all;
}

/** Storefront used for catalog lookups; must match the gb links appleLink() renders. */
export const APPLE_STOREFRONT = "gb";

/**
 * Minimal Apple Music catalog song type.
 * [ASSUMED] Shape derived from Apple Music API catalog docs.
 */
export interface AppleCatalogSong {
  id: string;
  attributes?: {
    name?: string;
    artistName?: string;
    albumName?: string;
    durationInMillis?: number;
    isrc?: string;
    releaseDate?: string;
    genreNames?: string[];
    artwork?: { url?: string; width?: number; height?: number };
  };
}

const CATALOG_IDS_CHUNK = 100;

/**
 * Looks up catalog songs by ID in the configured storefront. IDs are
 * deduplicated, blanks dropped, and requested in sequential chunks of at most
 * 100. Returns [] without a request when nothing is left to look up.
 * IDs the storefront does not carry are simply absent from the result.
 */
export async function fetchCatalogSongs(
  ids: string[],
  devToken: string,
  userToken: string,
): Promise<AppleCatalogSong[]> {
  const unique = Array.from(new Set(ids.filter((id) => id !== "")));
  if (unique.length === 0) return [];

  const all: AppleCatalogSong[] = [];
  for (let i = 0; i < unique.length; i += CATALOG_IDS_CHUNK) {
    const chunk = unique.slice(i, i + CATALOG_IDS_CHUNK);
    const page = await appleGet<{ data?: AppleCatalogSong[] }>(
      `/catalog/${APPLE_STOREFRONT}/songs?ids=${chunk.join(",")}`,
      devToken,
      userToken,
    );
    all.push(...(page.data ?? []));
  }
  return all;
}

/**
 * Searches the storefront catalog for songs. A blank term returns [] without a
 * request. Words are joined with "+" as the Apple search endpoint expects.
 */
export async function searchCatalogSongs(
  term: string,
  devToken: string,
  userToken: string,
  limit = 10,
): Promise<AppleCatalogSong[]> {
  const words = term.split(/\s+/).filter((w) => w !== "");
  if (words.length === 0) return [];
  const encoded = words.map((w) => encodeURIComponent(w)).join("+");
  const page = await appleGet<{
    results?: { songs?: { data?: AppleCatalogSong[] } };
  }>(
    `/catalog/${APPLE_STOREFRONT}/search?types=songs&limit=${limit}&term=${encoded}`,
    devToken,
    userToken,
  );
  return page.results?.songs?.data ?? [];
}

/**
 * Looks up ONE catalog song by ID in the configured storefront using only the
 * developer token (catalog endpoints need no Music-User-Token, and the
 * dashboard has none). Returns null when the storefront does not carry the ID
 * (HTTP 404). Errors carry the status and path only, never a token.
 * [ASSUMED] Response shape: `{ data: [song] }`.
 */
export async function fetchCatalogSong(
  id: string,
  devToken: string,
): Promise<AppleCatalogSong | null> {
  if (!/^\d+$/.test(id)) throw new Error("Invalid catalog song id");
  const path = `/catalog/${APPLE_STOREFRONT}/songs/${id}`;
  const res = await fetch(`${AM_BASE}${path}`, {
    headers: { Authorization: `Bearer ${devToken}` },
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Apple Music API ${res.status} on ${path}`);
  }
  const body = (await res.json()) as { data?: AppleCatalogSong[] };
  return body.data?.[0] ?? null;
}

/** Non-2xx Apple Music API response. Carries status and path only, never a token. */
export class AppleHttpError extends Error {
  readonly status: number;
  readonly retryAfterSeconds: number | null;

  constructor(status: number, path: string, retryAfterSeconds: number | null) {
    super(`Apple Music API ${status} on ${path}`);
    this.name = "AppleHttpError";
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

/**
 * Looks up catalog songs by ID (one request, at most 100 ids; callers chunk)
 * using only the developer token. IDs the storefront does not carry are simply
 * absent from the result. Non-2xx throws AppleHttpError (no token in message).
 */
export async function fetchCatalogSongsByIdDevToken(
  ids: string[],
  devToken: string,
): Promise<AppleCatalogSong[]> {
  if (ids.length === 0) return [];
  if (ids.length > CATALOG_IDS_CHUNK) {
    throw new Error(`At most ${CATALOG_IDS_CHUNK} ids per request`);
  }
  if (!ids.every((id) => /^\d+$/.test(id))) {
    throw new Error("Invalid catalog song id");
  }
  const path = `/catalog/${APPLE_STOREFRONT}/songs?ids=${ids.join(",")}`;
  const res = await fetch(`${AM_BASE}${path}`, {
    headers: { Authorization: `Bearer ${devToken}` },
  });
  if (!res.ok) {
    const raw = Number(res.headers.get("retry-after"));
    throw new AppleHttpError(
      res.status,
      path.split("?")[0],
      Number.isFinite(raw) && raw > 0 ? raw : null,
    );
  }
  const body = (await res.json()) as { data?: AppleCatalogSong[] };
  return body.data ?? [];
}
