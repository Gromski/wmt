import { TasteRadar } from "@/components/analytics/TasteRadar";
import {
  ARTWORK_SIZES,
  artworkUrl,
  isAppleArtworkTemplate,
} from "@/lib/artwork";
import type { Family } from "@/lib/genre-families";
import {
  cardFooter,
  mostLikelyTo,
  noteSentences,
  roundStickers,
  type StaffFacts,
} from "@/lib/staff-card";

// Staff card (SC-6): one printed panel per person in their colour. The
// `.p-XX` scope supplies --c / --on, so every colour below reads from it and
// the card re-themes with day/night. Every number on the card comes from
// `facts` (lib/staff-card.ts); the note is rendered as React text segments,
// never as an HTML string (T-05-23).
//
// Container queries are against the page container (`@container` on the
// /analytics <main>): the pile shows 3 covers under 640px, and the shape row
// sits side by side only while a card is wide (single column, 641-979px).
// In the 2-column desktop grid the card is ~500px, so the radar takes the
// full row to keep its 10px axis labels legible.

const STICKER_ROTATIONS = [-9, 7, -4];

function PriceTag({ genre }: { genre: string }) {
  return (
    <div className="relative shrink-0 rotate-3 border-[1.5px] border-foreground bg-card py-1 pr-2.5 pl-[18px] text-foreground">
      <span
        aria-hidden="true"
        className="absolute top-1/2 left-1.5 -mt-[3px] size-1.5 rounded-full border-[1.5px] border-foreground"
      />
      <small className="block font-condensed text-[10px] leading-none font-bold tracking-wide">
        SIGNATURE
      </small>
      <span className="font-display text-xs font-extrabold">{genre}</span>
    </div>
  );
}

function RoundSticker({
  big,
  label,
  rotation,
}: {
  big: string;
  label: string;
  rotation: number;
}) {
  return (
    <div
      className="grid size-[72px] place-items-center content-center rounded-full border-2 border-foreground bg-shop-accent-text text-center text-paper shadow-[2px_2px_0_var(--foreground)] dark:text-background"
      style={{ transform: `rotate(${rotation}deg)` }}
    >
      <span className="font-display text-[15px] leading-none font-black">
        {big}
      </span>
      <span className="px-1 font-condensed text-[10px] leading-[1.05] font-bold">
        {label}
      </span>
    </div>
  );
}

function DecadeStrip({
  counts,
  decades,
  max,
}: {
  counts: Record<string, number>;
  decades: string[];
  max: number;
}) {
  const total = decades.reduce((sum, d) => sum + (counts[d] ?? 0), 0);
  if (total === 0 || max === 0) {
    return (
      <p className="flex h-28 items-center text-sm text-muted-foreground">
        No era data yet
      </p>
    );
  }
  const summary = decades
    .filter((d) => (counts[d] ?? 0) > 0)
    .map((d) => `${d}s ${counts[d]}`)
    .join(", ");
  return (
    <div role="img" aria-label={`Picks by decade: ${summary}`}>
      <div className="flex h-28 items-end gap-1 border-b-[1.5px] border-foreground">
        {decades.map((d) => {
          const count = counts[d] ?? 0;
          return (
            <div
              key={d}
              title={`${d}s: ${count}`}
              className={
                count > 0
                  ? "flex-1 border border-foreground bg-[var(--c)]"
                  : "flex-1 bg-muted"
              }
              style={{
                height: `${count > 0 ? Math.max(4, (count / max) * 100) : 2}%`,
              }}
            />
          );
        })}
      </div>
      <div className="mt-1 flex gap-1 font-mono text-[10px] text-muted-foreground">
        {decades.map((d) => (
          <span key={d} className="flex-1 text-center">
            &apos;{d.slice(2)}
          </span>
        ))}
      </div>
    </div>
  );
}

export function StaffCard({
  facts,
  shares,
  average,
  max,
  decades,
  decadeMax,
}: {
  facts: StaffFacts;
  shares: Record<Family, number>;
  average: Record<Family, number>;
  max: number; // shared radar scale, the same on every card
  decades: string[]; // decade start years shared by every card, e.g. "1940".."2020"
  decadeMax: number; // largest single-decade count across all people
}) {
  const stickers = roundStickers(facts);
  const sentences = noteSentences(facts);

  return (
    <article
      className={`p-${facts.initials} relative border-2 border-foreground bg-card shadow-panel`}
      data-person={facts.initials}
    >
      <header className="flex items-start justify-between gap-3 border-b-2 border-foreground bg-[var(--c)] px-4 pt-3 pb-2.5 text-[var(--on)]">
        <div>
          <p className="font-condensed text-xs font-bold tracking-wide uppercase">
            STAFF PICK · {facts.name.toUpperCase()}
          </p>
          <h2 className="font-heading text-2xl leading-tight font-black">
            {facts.firstName} recommends
          </h2>
        </div>
        <PriceTag genre={facts.signatureGenre} />
      </header>

      <div className="absolute top-16 -right-2.5 flex flex-col items-end gap-1.5">
        {stickers.map((sticker, i) => (
          <RoundSticker
            key={sticker.label}
            big={sticker.big}
            label={sticker.label}
            rotation={STICKER_ROTATIONS[i] ?? 0}
          />
        ))}
      </div>

      <div className="flex flex-col gap-5 p-4 pr-20">
        {sentences.length > 0 ? (
          <p className="-rotate-[0.4deg] border-l-[5px] border-[var(--c)] bg-background px-3 py-2.5 font-serif text-base leading-snug italic">
            {sentences.map((sentence, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: static derived text, never reordered
              <span key={i}>
                {i > 0 ? " " : null}
                {sentence.map((segment, j) =>
                  segment.bold ? (
                    // biome-ignore lint/suspicious/noArrayIndexKey: static derived text, never reordered
                    <b key={j} className="font-bold">
                      {segment.text}
                    </b>
                  ) : (
                    // biome-ignore lint/suspicious/noArrayIndexKey: static derived text, never reordered
                    <span key={j}>{segment.text}</span>
                  ),
                )}
              </span>
            ))}
          </p>
        ) : null}

        {facts.topArtists.length > 0 ? (
          <div>
            <p className="mb-2 font-condensed text-xs font-bold tracking-wide text-muted-foreground uppercase">
              Top of {facts.firstName}&apos;s pile
            </p>
            <ul className="grid grid-cols-5 gap-2.5 @max-[640px]:grid-cols-3 @max-[640px]:[&>li:nth-child(n+4)]:hidden">
              {facts.topArtists.map((entry) => {
                const template =
                  entry.artworkUrl && isAppleArtworkTemplate(entry.artworkUrl)
                    ? entry.artworkUrl
                    : null;
                return (
                  <li key={entry.artist} className="min-w-0">
                    <div className="relative aspect-square border-[1.5px] border-foreground bg-[var(--c)] shadow-[3px_3px_0_var(--foreground)] after:absolute after:inset-x-0 after:bottom-0 after:h-1 after:bg-[var(--c)]">
                      {template ? (
                        // biome-ignore lint/performance/noImgElement: hotlinked Apple CDN cover; sized by the CDN template, next/image would proxy it
                        <img
                          src={artworkUrl(template, ARTWORK_SIZES.mosaic)}
                          alt=""
                          width={80}
                          height={80}
                          loading="lazy"
                          className="size-full object-cover"
                        />
                      ) : null}
                    </div>
                    <p
                      className="mt-1.5 truncate font-condensed text-xs font-bold"
                      title={entry.artist}
                    >
                      {entry.artist}
                    </p>
                    <p className="font-mono text-[10px] text-muted-foreground">
                      ×{entry.count}
                    </p>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}

        {facts.filedUnder.length > 0 ? (
          <div>
            <p className="mb-2 font-condensed text-xs font-bold tracking-wide text-muted-foreground uppercase">
              Filed under
            </p>
            <ul className="flex flex-wrap gap-1.5">
              {facts.filedUnder.map((entry, i) => (
                <li
                  key={entry.genre}
                  className={
                    i === 0
                      ? "border-[1.5px] border-foreground bg-[var(--c)] px-2 py-0.5 font-condensed text-xs font-bold text-[var(--on)]"
                      : "border-[1.5px] border-foreground px-2 py-0.5 font-condensed text-xs font-bold"
                  }
                >
                  {entry.genre}
                  <span className="ml-1.5 font-mono text-[10px] opacity-70">
                    {entry.count}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="grid grid-cols-1 items-end gap-3.5 @min-[641px]:@max-[979px]:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <div>
            <p className="mb-1 font-condensed text-xs font-bold tracking-wide text-muted-foreground uppercase">
              Taste shape
              <span className="ml-1.5 font-mono text-[10px] font-normal normal-case">
                dashed: the shop average
              </span>
            </p>
            <TasteRadar
              initials={facts.initials}
              shares={shares}
              average={average}
              max={max}
            />
          </div>
          <div>
            <p className="mb-2 font-condensed text-xs font-bold tracking-wide text-muted-foreground uppercase">
              Which decade they shop in
            </p>
            <DecadeStrip
              counts={facts.decadeCounts}
              decades={decades}
              max={decadeMax}
            />
          </div>
        </div>

        <p className="border-t-[1.5px] border-dashed border-foreground pt-3 text-sm">
          <b className="font-condensed text-xs font-bold tracking-wide uppercase">
            MOST LIKELY TO…
          </b>{" "}
          <em className="font-serif">{mostLikelyTo(facts)}</em>
        </p>

        <p className="font-mono text-xs text-muted-foreground">
          {cardFooter(facts)}
        </p>
      </div>
    </article>
  );
}
