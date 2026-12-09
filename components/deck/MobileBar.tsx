import { ARTWORK_SIZES, artworkUrl } from "@/lib/artwork";
import { printInk } from "@/lib/contributor-colors";
import { platformVariants } from "@/lib/listen-platform";
import type { DeckTrack } from "./DeckClient";

const BTN =
  "inline-flex min-h-[44px] min-w-[44px] items-center justify-center border-2 border-foreground bg-card px-2 font-bold text-base hover:bg-foreground hover:text-background disabled:opacity-40 disabled:hover:bg-card disabled:hover:text-foreground";

/**
 * Sticky phone now-playing bar. It only shows under a 641px container (the
 * page wrapper is the @container) and is hidden otherwise. It mirrors the
 * desktop controls through the same handlers, and nothing here plays audio:
 * the progress line only shows how far the deck has stepped. "Spin" keeps its
 * one-word label with the fuller accessible name (D-13). Text is React text
 * only (T-05-15). NowPlaying hides its controls and Listen link under 641px,
 * so this bar carries the only outbound link on phones: the href is only the
 * server-validated listenLink() output, never built or rewritten here, and
 * the apple/spotify variants are picked by CSS (T-05-33). A display:none
 * anchor creates no grid item, so the column count stays right.
 */
export function MobileBar({
  track,
  progress,
  spinning,
  canPrevious,
  canNext,
  listen,
  onPrevious,
  onToggleSpin,
  onNext,
}: {
  track: DeckTrack;
  /** 0..1 share of the picks stepped through. */
  progress: number;
  spinning: boolean;
  canPrevious: boolean;
  canNext: boolean;
  /** Validated outbound links for the current pick, per platform choice. */
  listen: DeckTrack["listen"];
  onPrevious: () => void;
  onToggleSpin: () => void;
  onNext: () => void;
}) {
  const ink = printInk(track.initials);
  const youtubeOnly = !track.artworkUrl && Boolean(track.youtubeUrl);
  const byline = [track.artistName, track.initials].filter(Boolean).join(" · ");
  // The choices object is always truthy, so the grid switch tests the variants.
  const links = platformVariants(listen);

  return (
    <section
      aria-label="Now spinning controls"
      className={`sticky bottom-0 z-50 hidden ${
        links.length > 0
          ? "grid-cols-[44px_1fr_auto_auto_auto_auto]"
          : "grid-cols-[44px_1fr_auto_auto_auto]"
      } items-center gap-2 border-foreground border-t-2 bg-card px-2.5 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] shadow-[0_-6px_16px_rgba(60,40,10,0.15)] @max-[641px]:grid`}
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-0.5 bg-border"
      >
        <i
          className="absolute inset-y-0 left-0 bg-foreground"
          style={{ width: `${Math.round(progress * 100)}%` }}
        />
      </div>

      <div
        className="size-11 overflow-hidden border-b-4"
        style={{ borderBottomColor: ink.ink }}
      >
        {track.artworkUrl ? (
          // biome-ignore lint/performance/noImgElement: hotlinked Apple CDN cover; sized by the CDN template, next/image would proxy it
          <img
            src={artworkUrl(track.artworkUrl, ARTWORK_SIZES.row)}
            alt=""
            width={44}
            height={44}
            crossOrigin="anonymous"
            className="size-full object-cover"
          />
        ) : (
          <span
            aria-hidden="true"
            className="grid size-full place-items-center font-black text-xs"
            style={{ background: ink.ink, color: ink.on }}
          >
            {youtubeOnly ? "YT" : track.position}
          </span>
        )}
      </div>

      <div className="min-w-0">
        <p className="truncate font-black text-sm leading-tight">
          {track.title}
        </p>
        <p className="truncate font-serif text-xs italic">{byline}</p>
      </div>

      <button
        type="button"
        aria-label="Previous pick"
        className={BTN}
        disabled={!canPrevious}
        onClick={onPrevious}
      >
        {"⏮"}
      </button>
      {spinning ? (
        <button
          type="button"
          aria-label="Pause"
          className={BTN}
          onClick={onToggleSpin}
        >
          Pause
        </button>
      ) : (
        <button
          type="button"
          aria-label="Spin through picks"
          className={BTN}
          onClick={onToggleSpin}
        >
          Spin
        </button>
      )}
      <button
        type="button"
        aria-label="Next pick"
        className={BTN}
        disabled={!canNext}
        onClick={onNext}
      >
        {"⏭"}
      </button>
      {links.map(({ variant, link }) => (
        <a
          key={variant ?? "any"}
          href={link.href}
          data-listen-variant={variant ?? undefined}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={link.label}
          title={link.label}
          className={BTN}
        >
          {"↗"}
        </a>
      ))}
    </section>
  );
}
