import { ContributorChip } from "@/components/ContributorChip";
import { ARTWORK_SIZES, artworkUrl } from "@/lib/artwork";
import { printInk } from "@/lib/contributor-colors";
import { formatTrackDuration } from "@/lib/duration";
import { groupRounds } from "@/lib/release";
import { positionLabel } from "@/lib/sleeve-layout";
import type { DeckTrack } from "./DeckClient";

/**
 * Running order grouped by round: each header reads `ROUND n [chips] prompt`
 * and the picks beyond four rounds sit in a trailing BONUS group. Rows are
 * `<button>`s (aria-current on the current one) in natural page length (no
 * inner scroll). Clicking a row steps the deck to it. Long titles clamp to two
 * lines with the full text in `title`.
 */
export function RunningOrder({
  tracks,
  index,
  roundSize,
  prompts,
  onSelect,
  noArt,
  attributionPending,
}: {
  tracks: DeckTrack[];
  index: number;
  roundSize: number;
  /** One prompt per round, or null. */
  prompts: string[] | null;
  onSelect: (i: number) => void;
  /** True when no pick of this session has cover art. */
  noArt: boolean;
  attributionPending: boolean;
}) {
  const n = tracks.length;
  const groups = groupRounds(
    tracks.map((track, i) => ({ position: track.position, track, i })),
    roundSize,
  );
  const rounds = groups.filter((g) => g.round !== null).length;

  return (
    <section aria-label="Running order">
      <h2 className="flex items-baseline justify-between border-foreground border-b-2 pb-1 font-black text-base">
        <span>Running order</span>
        <span className="font-mono font-normal text-muted-foreground text-xs">
          {n === 1 ? "1 pick" : `${n} picks`} ·{" "}
          {rounds === 1 ? "1 round" : `${rounds} rounds`}
        </span>
      </h2>
      {noArt && (
        <p className="mt-2 text-muted-foreground text-sm">
          {"Cover art isn't available for this session yet."}
        </p>
      )}
      {attributionPending && (
        <p className="mt-2 text-muted-foreground text-sm">
          Attribution pending: this session&rsquo;s tracks haven&rsquo;t been
          matched to contributors yet.
        </p>
      )}

      {groups.map((group) => {
        const pickers = new Map<string, string>();
        for (const { track } of group.tracks) {
          if (track.initials && track.pickerName) {
            pickers.set(track.initials, track.pickerName);
          }
        }
        const prompt =
          group.round !== null ? (prompts?.[group.round - 1] ?? null) : null;
        return (
          <div key={group.key}>
            <div className="flex flex-wrap items-center gap-1 pt-3 pb-1 font-mono font-bold text-[11px] text-muted-foreground">
              <span>{group.label}</span>
              {Array.from(pickers.entries()).map(([initials, name]) => (
                <ContributorChip
                  key={initials}
                  initials={initials}
                  name={name}
                  size={20}
                />
              ))}
              {prompt && (
                <span className="ml-1 font-normal font-serif text-shop-accent-text text-sm italic">
                  {prompt}
                </span>
              )}
            </div>
            <ol className="flex flex-col gap-1">
              {group.tracks.map(({ track: t, i }) => {
                const ink = printInk(t.initials);
                const youtubeOnly = !t.artworkUrl && Boolean(t.youtubeUrl);
                return (
                  <li key={t.position}>
                    <button
                      type="button"
                      aria-current={i === index ? "true" : undefined}
                      onClick={() => onSelect(i)}
                      className={`grid min-h-[44px] w-full grid-cols-[34px_1fr_auto] items-center gap-[10px] border-l-4 px-[6px] py-[5px] text-left ${i === index ? "bg-foreground text-background" : "hover:bg-card"}`}
                      style={{ borderLeftColor: ink.ink }}
                    >
                      {t.artworkUrl ? (
                        // biome-ignore lint/performance/noImgElement: hotlinked Apple CDN cover; sized by the CDN template, next/image would proxy it
                        <img
                          src={artworkUrl(t.artworkUrl, ARTWORK_SIZES.row)}
                          alt=""
                          width={34}
                          height={34}
                          crossOrigin="anonymous"
                          loading="lazy"
                          className="size-[34px] object-cover"
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="grid size-[34px] place-items-center font-mono text-[10px]"
                          style={{ background: ink.ink, color: ink.on }}
                        >
                          {positionLabel(t.position, roundSize)}
                        </span>
                      )}
                      <span className="min-w-0">
                        <span
                          title={t.title}
                          className="line-clamp-2 block break-words font-bold text-sm leading-snug"
                        >
                          {t.title}
                        </span>
                        <span
                          title={t.artistName}
                          className="line-clamp-2 block break-words font-serif text-sm italic opacity-80"
                        >
                          {t.artistName}
                        </span>
                      </span>
                      <span className="font-mono text-xs">
                        {youtubeOnly || !t.durationMs
                          ? t.youtubeUrl
                            ? "YT"
                            : ""
                          : formatTrackDuration(t.durationMs)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        );
      })}
    </section>
  );
}
