"use client";

import { useState } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TooltipProvider } from "@/components/ui/tooltip";
import { CONTRIBUTOR_COLORS } from "@/lib/contributor-colors";
import { firstName } from "@/lib/utils";

// Head-to-head shelf divider (SC-6, D-18). The pairs, their scores and the
// breakdown are built on the server from lib/similarity.ts; this component
// only chooses which pair to show (T-05-31: the choice is client state, never
// a URL param, and anything outside the server-built pair list is ignored).

export type HeadToHeadPerson = { initials: string; name: string };

export type HeadToHeadPair = {
  a: string;
  b: string;
  score: number;
  genre: number;
  era: number;
  artist: number;
  rank: number;
  bridge: { aMore: string; bMore: string };
  shared: { artist: string; n: number; cover: string | null }[];
};

function samePair(pair: HeadToHeadPair, x: string, y: string) {
  return (pair.a === x && pair.b === y) || (pair.a === y && pair.b === x);
}

function percent(value: number) {
  return `${Math.round(value * 100)}%`;
}

function Bar({ label, value }: { label: string; value: number }) {
  return (
    <div className="grid grid-cols-[64px_1fr_44px] items-center gap-3 font-condensed text-sm font-bold uppercase">
      <span>{label}</span>
      <div
        aria-hidden="true"
        className="h-3 border-[1.5px] border-foreground bg-background"
      >
        <div
          className="h-full bg-foreground"
          style={{ width: `${Math.round(value * 100)}%` }}
        />
      </div>
      <span className="text-right font-mono text-xs">{percent(value)}</span>
    </div>
  );
}

export function HeadToHead({
  people,
  pairs,
}: {
  people: HeadToHeadPerson[];
  pairs: HeadToHeadPair[];
}) {
  const [selected, setSelected] = useState<[string, string] | null>(
    pairs[0] ? [pairs[0].a, pairs[0].b] : null,
  );
  if (!selected || pairs.length === 0) return null;

  const [x, y] = selected;
  const pair = pairs.find((p) => samePair(p, x, y)) ?? pairs[0];
  const known = new Set(people.map((p) => p.initials));

  function choose(slot: 0 | 1, initials: string) {
    if (!known.has(initials)) return;
    const next: [string, string] = slot === 0 ? [initials, y] : [x, initials];
    // Same person twice, or a pair the server did not build: ignored.
    if (next[0] === next[1]) return;
    if (!pairs.some((p) => samePair(p, next[0], next[1]))) return;
    setSelected(next);
  }

  const colorX = CONTRIBUTOR_COLORS[x];
  const colorY = CONTRIBUTOR_COLORS[y];

  // A render helper, not a nested component: a nested component would get a
  // new identity every render and remount the Select.
  function personSelect(slot: 0 | 1, value: string) {
    return (
      <Select value={value} onValueChange={(v) => choose(slot, v)}>
        <SelectTrigger
          size="default"
          aria-label={slot === 0 ? "If you like" : "Try"}
          className="min-w-[130px] border-foreground bg-card font-heading font-bold"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper">
          {people.map((person) => (
            <SelectItem key={person.initials} value={person.initials}>
              {firstName(person.name)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  return (
    <TooltipProvider>
      <section
        aria-label="Head to head"
        className="relative mt-8 border-2 border-foreground bg-muted px-[18px] pt-[30px] pb-4 shadow-panel"
      >
        <div
          aria-hidden="true"
          className="absolute -top-[30px] left-[18px] flex h-[30px] items-center gap-0 border-2 border-b-0 border-foreground"
        >
          <span
            className="h-full w-10"
            style={{ backgroundColor: colorX?.bg }}
          />
          <span
            className="h-full w-10"
            style={{ backgroundColor: colorY?.bg }}
          />
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 font-display text-xl font-black uppercase">
          <span>If you like</span>
          {personSelect(0, x)}
          <span>try</span>
          {personSelect(1, y)}
        </div>

        <div className="mt-5 flex items-end gap-4">
          <p className="font-heading text-[clamp(56px,9cqi,96px)] leading-[0.85] font-black">
            {percent(pair.score)}
            <span className="sr-only"> overlap</span>
          </p>
          <p className="pb-1 font-mono text-xs uppercase">
            overlap
            <br />
            {pair.rank} of {pairs.length}
          </p>
        </div>

        <div className="mt-4 flex flex-col gap-2">
          <Bar label="Genre" value={pair.genre} />
          <Bar label="Era" value={pair.era} />
          <Bar label="Artists" value={pair.artist} />
        </div>
      </section>
    </TooltipProvider>
  );
}
