import { ContributorChip } from "@/components/ContributorChip";
import { TooltipProvider } from "@/components/ui/tooltip";
import { firstName } from "@/lib/utils";

// The wildcard bin (SC-6): the four people ranked by divergenceRanking
// (lib/similarity.ts, unchanged by D-18), from the wildcard (furthest from the
// group centroid) down to the centre of gravity. Plain server component; the
// order is the ranking order, so nothing is recomputed here.

export type WildcardBinEntry = {
  initials: string;
  name: string;
  divergence: number;
};

export function WildcardBin({ ranking }: { ranking: WildcardBinEntry[] }) {
  if (ranking.length === 0) return null;
  const last = ranking.length - 1;
  return (
    <TooltipProvider>
      <section
        aria-label="The wildcard bin"
        className="border-2 border-dashed border-foreground bg-card px-4 py-3.5"
      >
        <h3 className="font-display text-lg font-black uppercase">
          The wildcard bin
        </h3>
        <ol className="mt-3 flex flex-col gap-2">
          {ranking.map((entry, index) => (
            <li
              key={entry.initials}
              data-person={entry.initials}
              className="flex min-h-11 items-center gap-3 border-b border-foreground/30 py-1 last:border-b-0"
            >
              <ContributorChip
                initials={entry.initials}
                name={entry.name}
                size={28}
              />
              <span className="font-heading text-sm font-bold">
                {firstName(entry.name)}
              </span>
              <span className="ml-auto font-mono text-xs text-muted-foreground">
                {entry.divergence.toFixed(2)}
              </span>
              {index === 0 ? (
                <span className="font-condensed text-xs font-bold uppercase">
                  ← the wildcard
                </span>
              ) : index === last ? (
                <span className="font-condensed text-xs font-bold uppercase">
                  ← centre of gravity
                </span>
              ) : null}
            </li>
          ))}
        </ol>
      </section>
    </TooltipProvider>
  );
}
