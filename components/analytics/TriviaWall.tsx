import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

import type { TriviaSticker } from "@/lib/shelf-stats";

// Trivia sticker wall (SC-6): the bargain-bin facts as rotated stickers. Every
// number is computed in lib/shelf-stats.ts; this component only lays them out.
// A sticker is a link to its session when it has one (built only from an
// integer session number, T-05-32) and a plain block otherwise; a person's
// stickers carry `data-person` so the Show filter can narrow the wall.
//
// The static ±1.2° rotation always applies (including under reduced motion);
// only the hover/focus straighten-and-lift is gated behind `motion-safe:`.
// Stickers are full-width blocks, so rotation never shrinks the tap area
// below 44px.

const CARD =
  "relative block min-h-11 border-2 border-foreground bg-card px-4 py-3.5 shadow-[3px_3px_0_var(--foreground)] [transform:rotate(var(--r))]";
const LIFT =
  "motion-safe:transition-transform motion-safe:hover:[transform:rotate(0deg)_translateY(-4px)] motion-safe:focus-visible:[transform:rotate(0deg)_translateY(-4px)]";

function Sticker({
  sticker,
  rotation,
}: {
  sticker: TriviaSticker;
  rotation: number;
}) {
  const style = { "--r": `${rotation}deg` } as CSSProperties;
  const scope = sticker.who ? `p-${sticker.who}` : "";
  const content: ReactNode = (
    <>
      <span
        aria-hidden="true"
        className="absolute top-3 right-3 size-3 rounded-full border-[1.5px] border-foreground bg-[var(--c,var(--muted))]"
      />
      <span className="block font-heading text-[34px] leading-none font-black">
        {sticker.big}
      </span>
      <span className="mt-1.5 block font-display text-base leading-tight font-black">
        {sticker.head}
      </span>
      <span className="mt-1.5 block font-serif text-sm leading-snug italic">
        {sticker.body}
      </span>
      {sticker.sessionNumber !== null ? (
        <span className="mt-2 block font-mono text-[11px] text-muted-foreground">
          Open session {sticker.sessionNumber} →
        </span>
      ) : null}
    </>
  );

  if (sticker.sessionNumber !== null) {
    return (
      <Link
        href={`/sessions/${sticker.sessionNumber}`}
        data-person={sticker.who ?? undefined}
        className={`${scope} ${CARD} ${LIFT}`}
        style={style}
      >
        {content}
      </Link>
    );
  }
  return (
    <div
      data-person={sticker.who ?? undefined}
      className={`${scope} ${CARD}`}
      style={style}
    >
      {content}
    </div>
  );
}

export function TriviaWall({ stickers }: { stickers: TriviaSticker[] }) {
  if (stickers.length === 0) return null;
  return (
    <section className="mt-12">
      <h2 className="font-display text-2xl font-black uppercase">
        Bargain bin trivia
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Click a sticker to open the session
      </p>
      <ul className="mt-5 grid grid-cols-1 gap-5 @min-[640px]:grid-cols-2 @min-[980px]:grid-cols-3">
        {stickers.map((sticker, index) => (
          <li key={sticker.key} className="contents">
            <Sticker
              sticker={sticker}
              rotation={index % 2 === 0 ? -1.2 : 1.2}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
