// listen-platform.ts — the visitor's listening-platform preference, as pure
// logic. No DOM access at import time, relative imports only so the test runs
// bare under tsx and the module is safe in the client bundle.
//
// Attribute contract, shared with app/globals.css and ListenPlatformToggle:
// <html data-listen="spotify"> means Spotify is chosen, an absent attribute
// means Apple Music (the default), and a link anchor that only applies to one
// choice carries data-listen-variant="apple" | "spotify". The server renders
// the link for BOTH choices; CSS hides the one that was not chosen.

export const PLATFORMS = ["apple", "spotify"] as const;
export type Platform = (typeof PLATFORMS)[number];

/** Apple Music stays the default, matching the app before the preference. */
export const DEFAULT_PLATFORM: Platform = "apple";

/** Computes a value for each platform: { apple: fn("apple"), spotify: ... }. */
export function byPlatform<T>(fn: (p: Platform) => T): Record<Platform, T> {
  return { apple: fn("apple"), spotify: fn("spotify") };
}

/**
 * The anchors a link surface should render for a pair of per-platform choices.
 * A single non-null choice, or two choices that resolve to the same href
 * (Apple-only, Spotify-only or YouTube-only tracks), give ONE untagged entry.
 * Two different hrefs give two entries, apple first, tagged with the choice
 * that shows them. Nothing to link gives [].
 */
export function platformVariants<L extends { href: string }>(
  links: Record<Platform, L | null>,
): { variant: Platform | null; link: L }[] {
  const { apple, spotify } = links;
  if (apple && spotify) {
    if (apple.href === spotify.href) return [{ variant: null, link: apple }];
    return [
      { variant: "apple", link: apple },
      { variant: "spotify", link: spotify },
    ];
  }
  const only = apple ?? spotify;
  return only ? [{ variant: null, link: only }] : [];
}
