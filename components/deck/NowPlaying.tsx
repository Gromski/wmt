import type { ReactNode } from "react";

import { ContributorChip } from "@/components/ContributorChip";
import { ARTWORK_SIZES, artworkUrl } from "@/lib/artwork";
import { printInk } from "@/lib/contributor-colors";
import { formatTrackDuration } from "@/lib/duration";
import { platformVariants } from "@/lib/listen-platform";
import type { DeckTrack } from "./DeckClient";

/**
 * The current pick under the deck. There is no audio anywhere: "Listen on ..."
 * is an external link that opens the streaming platform in a new tab, and the
 * progress bar only shows how far through the picks the deck has stepped.
 * One Listen anchor is rendered per distinct href (apple and spotify variants,
 * chosen by html[data-listen] in globals.css). Every string is rendered as React text (T-05-15).
 */
export function NowPlaying({
  track,
  positionLine,
  prompt,
  repeatNote,
  listen,
  controls,
  progress,
}: {
  track: DeckTrack;
  positionLine: string;
  prompt: string | null;
  repeatNote: ReactNode | null;
  listen: DeckTrack["listen"];
  controls: ReactNode;
  /** 0..1 share of the picks stepped through. */
  progress: number;
}) {
  const ink = printInk(track.initials);
  const youtubeOnly = !track.artworkUrl && Boolean(track.youtubeUrl);
  const meta = [
    track.albumName,
    track.releaseYear ? String(track.releaseYear) : null,
    track.genre,
    track.durationMs
      ? formatTrackDuration(track.durationMs)
      : youtubeOnly
        ? "YouTube only"
        : null,
  ].filter((part): part is string => Boolean(part));

  return (
    <section
      aria-label="Current pick"
      className="mt-6 grid grid-cols-[88px_1fr] items-start gap-[18px] @min-[641px]:grid-cols-[150px_1fr]"
    >
      <div
        className="size-[88px] @min-[641px]:size-[150px] overflow-hidden border-b-[6px] shadow-[var(--shadow-card)]"
        style={{ borderBottomColor: ink.ink }}
      >
        {track.artworkUrl ? (
          // biome-ignore lint/performance/noImgElement: hotlinked Apple CDN cover; sized by the CDN template, next/image would proxy it
          <img
            src={artworkUrl(track.artworkUrl, ARTWORK_SIZES.hero)}
            alt=""
            width={150}
            height={150}
            crossOrigin="anonymous"
            className="size-full object-cover"
          />
        ) : (
          <span
            aria-hidden="true"
            className="grid size-full place-items-center font-black text-2xl"
            style={{ background: ink.ink, color: ink.on }}
          >
            {youtubeOnly ? "▶ YT" : track.position}
          </span>
        )}
      </div>

      <div className="min-w-0">
        <p className="font-mono text-xs text-muted-foreground">
          {positionLine}
        </p>
        {prompt && (
          <p className="mt-1 font-serif text-shop-accent-text text-[15px] italic leading-snug">
            {`“${prompt}”`}
          </p>
        )}
        <h2 className="mt-1 break-words font-black text-[28px] leading-[1.05]">
          {track.title}
        </h2>
        <p className="font-serif text-[17px] italic">{track.artistName}</p>
        {meta.length > 0 && (
          <p className="mt-1 font-mono text-xs text-muted-foreground">
            {meta.join(" · ")}
          </p>
        )}
        {track.initials && track.pickerName && (
          <p className="mt-2 flex items-center gap-2 text-sm">
            <ContributorChip
              initials={track.initials}
              name={track.pickerName}
              size={24}
            />
            <span>picked by {track.pickerName}</span>
          </p>
        )}
        {repeatNote && (
          <p className="mt-1 font-serif text-shop-accent-text text-xs italic">
            {repeatNote}
          </p>
        )}
        <div
          aria-hidden="true"
          className="mt-3 relative h-1 bg-border @max-[641px]:hidden"
        >
          <i
            className="absolute inset-y-0 left-0 bg-foreground"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3 @max-[641px]:hidden">
          {controls}
          {platformVariants(listen).map(({ variant, link }) => (
            <a
              key={variant ?? "any"}
              href={link.href}
              data-listen-variant={variant ?? undefined}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center border-2 border-foreground px-3 font-bold text-sm underline-offset-4 hover:underline"
            >
              {link.label}
              <span aria-hidden="true">{" ↗"}</span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
