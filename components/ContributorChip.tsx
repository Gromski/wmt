import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { CONTRIBUTOR_COLORS } from "@/lib/contributor-colors";

/**
 * Presentational contributor identity chip — a square initials chip (--c fill,
 * --on text, 1.5px ink border) with a full-name Tooltip. Relies on a parent
 * TooltipProvider; does not render its own provider.
 */
export function ContributorChip({
  initials,
  name,
  size = 24,
}: {
  initials: string;
  name: string;
  size?: number;
}) {
  const color = CONTRIBUTOR_COLORS[initials];

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          role="img"
          aria-label={name}
          className={`inline-flex shrink-0 items-center justify-center rounded-[2px] border-[1.5px] border-foreground px-1 font-black uppercase ${
            color ? "" : "bg-muted text-foreground"
          } ${size >= 24 ? "text-xs" : "text-[10px]"}`}
          style={{
            height: size,
            minWidth: size,
            backgroundColor: color?.bg,
            color: color?.fg,
          }}
        >
          {initials}
        </span>
      </TooltipTrigger>
      <TooltipContent>{name}</TooltipContent>
    </Tooltip>
  );
}
