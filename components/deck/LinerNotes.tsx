import type { CSSProperties } from "react";

import { ContributorChip } from "@/components/ContributorChip";
import type { LinerLine } from "@/lib/release";

/**
 * The printed liner-notes card under the running order: the brief with a drop
 * cap in the year colour, one line per picker, and a "Recorded over Teams"
 * footer. A session without a description omits the paragraph entirely (no
 * placeholder). Every string is rendered as React text, never as HTML (T-05-29);
 * `whitespace-pre-line` keeps the brief's line breaks.
 *
 * No hooks and no state, so the gatefold can reuse it. The picker chips use
 * Tooltip, so render it inside a TooltipProvider (DeckClient provides one).
 */
export function LinerNotes({
  catalogue,
  description,
  lines,
  dateLong,
  yearText,
}: {
  catalogue: string;
  description: string | null;
  lines: LinerLine[];
  dateLong: string | null;
  /** The year colour that stays legible on paper (lib/year-colors yearTextColor). */
  yearText: string;
}) {
  const brief = description?.trim() ? description : null;

  return (
    <aside
      aria-label="Liner notes"
      className="mt-8 border-[1.5px] border-foreground bg-card px-4 py-3.5 shadow-[var(--shadow-card)]"
      style={{ "--year": yearText } as CSSProperties}
    >
      <div className="flex justify-between border-foreground border-b-[1.5px] pb-1.5 font-bold font-condensed text-muted-foreground text-xs tracking-[3px]">
        <span>LINER NOTES</span>
        <span>{catalogue}</span>
      </div>

      {brief && (
        <p className="mt-3 whitespace-pre-line font-normal font-serif text-base leading-normal first-letter:float-left first-letter:mt-1 first-letter:mr-2 first-letter:font-black first-letter:font-display first-letter:text-[40px] first-letter:text-[var(--year)] first-letter:leading-[.8]">
          {brief}
        </p>
      )}

      {lines.length > 0 && (
        <ul className="mt-3 grid gap-1.5">
          {lines.map((line) => (
            <li key={line.initials} className="flex items-start gap-2 text-sm">
              <span className="flex w-9 shrink-0">
                <ContributorChip
                  initials={line.initials}
                  name={line.name}
                  size={24}
                />
              </span>
              <span className="min-w-0 pt-0.5">
                {`${line.picks} ${line.picks === 1 ? "pick" : "picks"} · ${line.minutes} min · ${line.artists.join(", ")}…`}
              </span>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-3 border-border border-t pt-2 font-mono text-muted-foreground text-xs">
        {dateLong ? `Recorded over Teams · ${dateLong}` : "Recorded over Teams"}
      </p>
    </aside>
  );
}
