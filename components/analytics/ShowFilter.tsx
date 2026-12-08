"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

// "Show" person filter for /analytics (SC-6, UI-SPEC). The choice lives in
// `?show=` and is mirrored onto <html data-show="XX">; app/globals.css hides
// every [data-person] / [data-pair] that does not belong to that person, so
// the staff cards, pairs, wildcard rows, year-shelf slots and trivia all
// narrow without any of them knowing about the filter.
//
// T-05-25: `?show=` is untrusted. Only the five whitelisted values are
// accepted (anything else is All), and the value only ever lands in a data
// attribute that fixed CSS selectors match.

const SHOW_VALUES = ["all", "MW", "JG", "JS", "IT"] as const;
type Show = (typeof SHOW_VALUES)[number];

function parseShow(raw: string | null): Show {
  return (SHOW_VALUES as readonly string[]).includes(raw ?? "")
    ? (raw as Show)
    : "all";
}

const LABELS: Record<Show, string> = {
  all: "All",
  MW: "MW",
  JG: "JG",
  JS: "JS",
  IT: "IT",
};

function Chips({
  value,
  onChange,
}: {
  value: Show;
  onChange?: (next: Show) => void;
}) {
  return (
    <div className="mt-6 flex flex-wrap items-center gap-3">
      <span className="font-condensed text-xs font-bold tracking-wide uppercase">
        Show
      </span>
      <ToggleGroup
        type="single"
        aria-label="Show"
        value={value}
        onValueChange={(next) => {
          // Radix reports "" when the pressed chip is pressed again: keep it.
          if (!(SHOW_VALUES as readonly string[]).includes(next)) return;
          onChange?.(next as Show);
        }}
      >
        {SHOW_VALUES.map((v) => (
          <ToggleGroupItem key={v} value={v}>
            {LABELS[v]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}

/** The prerendered chips, shown until the client reads `?show=`. */
export function ShowFilterFallback() {
  return <Chips value="all" />;
}

export function ShowFilter() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const show = parseShow(searchParams.get("show"));

  useEffect(() => {
    const root = document.documentElement;
    if (show === "all") delete root.dataset.show;
    else root.dataset.show = show;
    return () => {
      delete root.dataset.show;
    };
  }, [show]);

  return (
    <Chips
      value={show}
      onChange={(next) =>
        router.replace(
          next === "all" ? "/analytics" : `/analytics?show=${next}`,
          { scroll: false },
        )
      }
    />
  );
}
