// lastfm-client.ts — Server-side Last.fm API client
// Pure helper — no imports from @/lib/auth or @/lib/db.
// Rate-limit delay is the CALLER's responsibility (see import handler).

export const LASTFM_BASE = "https://ws.audioscrobbler.com/2.0/";

// Module-level guards: warn only once to avoid log spam
let warnedMissingKey = false;
let warnedFetchFailure = false;
const warnedErrorCodes = new Set<number>();

/**
 * Last.fm enrichment is opt-in (quick 261206-vex): artist.gettoptags now
 * returns error 33 "Pro Required" for the current key. Enabled only when
 * LASTFM_ENABLED is exactly "true", read at call time.
 */
export function isLastfmEnabled(): boolean {
  return process.env.LASTFM_ENABLED === "true";
}

/**
 * Fetches the top genre tags for an artist from Last.fm.
 *
 * Returns up to 5 lowercased tag names, or [] if:
 * - LASTFM_ENABLED is not "true" (no network call is made)
 * - LASTFM_API_KEY is not set (logs a one-time warning)
 * - Last.fm returns an error code in the body (HTTP 200 with { error: N } — Pitfall 5).
 *   Warned once per distinct error code, quoting the code and Last.fm's message.
 * - The request fails or the body is not JSON (warned once, error name only)
 *
 * Log lines never include the request URL or API key.
 *
 * Does NOT throw. Caller handles [] gracefully (existing artist tags are kept).
 */
export async function fetchArtistTags(artistName: string): Promise<string[]> {
  if (!isLastfmEnabled()) return [];

  const apiKey = process.env.LASTFM_API_KEY;

  if (!apiKey) {
    if (!warnedMissingKey) {
      console.warn(
        "[lastfm] LASTFM_API_KEY is not set — skipping artist tag enrichment",
      );
      warnedMissingKey = true;
    }
    return [];
  }

  const url = new URL(LASTFM_BASE);
  url.searchParams.set("method", "artist.gettoptags");
  url.searchParams.set("artist", artistName);
  url.searchParams.set("api_key", apiKey);
  url.searchParams.set("format", "json");
  url.searchParams.set("autocorrect", "1");

  try {
    const res = await fetch(url.toString());
    const data = (await res.json()) as {
      toptags?: { tag: { name: string; count: number }[] };
      error?: number;
      message?: string;
    };

    // Last.fm returns HTTP 200 for all responses including errors (Pitfall 5)
    if (data.error !== undefined) {
      if (!warnedErrorCodes.has(data.error)) {
        warnedErrorCodes.add(data.error);
        console.warn(
          `[lastfm] artist.gettoptags returned error ${data.error}: ${data.message ?? "(no message)"} — existing artist tags are kept`,
        );
      }
      return [];
    }

    if (!data.toptags?.tag) return [];

    return data.toptags.tag.slice(0, 5).map((t) => t.name.toLowerCase());
  } catch (err) {
    // Network error or JSON parse failure — warn once (name only), return []
    if (!warnedFetchFailure) {
      warnedFetchFailure = true;
      console.warn(
        `[lastfm] request failed (${err instanceof Error ? err.name : "unknown"}) — existing artist tags are kept`,
      );
    }
    return [];
  }
}
