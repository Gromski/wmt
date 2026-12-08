// artwork.ts — Apple Music artwork template validation and sizing.
// Pure, no DB, no I/O.

/** Apple Artwork object ({w}x{h} placeholders in url). */
export type AppleArtwork = { url?: string; width?: number; height?: number };

/** Pixel sizes requested from the Apple CDN at render time (D-09). */
export const ARTWORK_SIZES = { mosaic: 160, row: 80, hero: 600 } as const;

/**
 * True only for https URLs on a *.mzstatic.com host that still carry both
 * the {w} and {h} placeholders. Anything else is never stored or rendered.
 */
export function isAppleArtworkTemplate(url: string): boolean {
  if (!url.includes("{w}") || !url.includes("{h}")) return false;
  try {
    const parsed = new URL(
      url
        .replaceAll("{w}", "1")
        .replaceAll("{h}", "1")
        .replaceAll("{c}", "bb")
        .replaceAll("{f}", "jpg"),
    );
    return (
      parsed.protocol === "https:" && parsed.hostname.endsWith(".mzstatic.com")
    );
  } catch {
    return false;
  }
}

/** Returns the artwork template when it passes the allow-list, else null. */
export function extractArtworkTemplate(a?: AppleArtwork): string | null {
  const url = a?.url;
  return url && isAppleArtworkTemplate(url) ? url : null;
}

/** Builds a concrete image URL of `size` x `size` from a stored template. */
export function artworkUrl(template: string, size: number): string {
  return template
    .replaceAll("{w}", String(size))
    .replaceAll("{h}", String(size))
    .replaceAll("{c}", "bb")
    .replaceAll("{f}", "jpg");
}
