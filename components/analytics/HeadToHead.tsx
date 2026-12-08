"use client";

import { type ReactNode, useState } from "react";

import { ContributorChip } from "@/components/ContributorChip";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  ARTWORK_SIZES,
  artworkUrl,
  isAppleArtworkTemplate,
} from "@/lib/artwork";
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

// Shared artists can run to dozens; the divider shows the top few as sleeves
// and the bridge sentence carries the full count.
const MAX_SLEEVES = 12;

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

function PairRow({
  pair,
  people,
  selected,
  onSelect,
}: {
  pair: HeadToHeadPair;
  people: HeadToHeadPerson[];
  selected: boolean;
  onSelect: () => void;
}) {
  const nameOf = (initials: string) =>
    people.find((p) => p.initials === initials)?.name ?? initials;
  return (
    <button
      type="button"
      data-pair={`${pair.a} ${pair.b}`}
      aria-pressed={selected}
      aria-label={`${nameOf(pair.a)} and ${nameOf(pair.b)}, ${percent(pair.score)} overlap`}
      onClick={onSelect}
      className={`grid min-h-11 w-full grid-cols-[auto_1fr_auto] items-center gap-3 border-2 border-foreground px-3 py-1.5 text-left transition-[transform,box-shadow] motion-safe:hover:translate-x-[3px] motion-safe:hover:shadow-[-3px_3px_0_var(--foreground)] ${
        selected ? "bg-foreground text-background" : "bg-card text-foreground"
      }`}
    >
      <span className="flex gap-1">
        <ContributorChip initials={pair.a} name={nameOf(pair.a)} size={24} />
        <ContributorChip initials={pair.b} name={nameOf(pair.b)} size={24} />
      </span>
      <span aria-hidden="true" className="h-2.5 border-[1.5px] border-current">
        <span
          className="block h-full bg-current"
          style={{ width: `${Math.round(pair.score * 100)}%` }}
        />
      </span>
      <span className="font-mono text-sm font-bold">{percent(pair.score)}</span>
    </button>
  );
}

function SharedSleeve({
  artist,
  n,
  cover,
  fallback,
}: {
  artist: string;
  n: number;
  cover: string | null;
  fallback: string | undefined;
}) {
  const template = cover && isAppleArtworkTemplate(cover) ? cover : null;
  return (
    <li
      className="size-12 shrink-0 border-[1.5px] border-foreground shadow-[2px_2px_0_var(--foreground)]"
      style={{ backgroundColor: fallback }}
      title={`${artist} (${n} picks between them)`}
    >
      {template ? (
        // biome-ignore lint/performance/noImgElement: hotlinked Apple CDN cover; sized by the CDN template, next/image would proxy it
        <img
          src={artworkUrl(template, ARTWORK_SIZES.row)}
          alt={artist}
          width={48}
          height={48}
          loading="lazy"
          className="size-full object-cover"
        />
      ) : (
        <span className="sr-only">{artist}</span>
      )}
    </li>
  );
}

function bridgeSentence(
  pair: HeadToHeadPair,
  nameOf: (initials: string) => string,
) {
  const count = pair.shared.length;
  return `${firstName(nameOf(pair.a))} brings more ${pair.bridge.aMore}, ${firstName(
    nameOf(pair.b),
  )} brings more ${pair.bridge.bMore}, and they meet at ${count} ${
    count === 1 ? "artist" : "artists"
  }.`;
}

export function HeadToHead({
  people,
  pairs,
  children,
}: {
  people: HeadToHeadPerson[];
  pairs: HeadToHeadPair[];
  /** Rendered under the pair list in the right-hand column (the wildcard bin). */
  children?: ReactNode;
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

  const nameOf = (initials: string) =>
    people.find((p) => p.initials === initials)?.name ?? initials;

  return (
    <TooltipProvider>
      <div className="mt-14 grid grid-cols-1 gap-[26px] @min-[980px]:grid-cols-2">
        <section
          aria-label="Head to head"
          className="relative self-start border-2 border-foreground bg-muted px-[18px] pt-[30px] pb-4 shadow-panel"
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

          <p className="mt-5 border-l-[5px] border-foreground bg-background px-3 py-2.5 font-serif text-base leading-snug italic">
            {bridgeSentence(pair, nameOf)}
          </p>

          {pair.shared.length > 0 ? (
            <ul
              aria-label="Artists they both picked"
              className="mt-4 flex flex-wrap gap-2.5"
            >
              {pair.shared.slice(0, MAX_SLEEVES).map((entry) => (
                <SharedSleeve
                  key={entry.artist}
                  artist={entry.artist}
                  n={entry.n}
                  cover={entry.cover}
                  fallback={colorX?.bg}
                />
              ))}
              {pair.shared.length > MAX_SLEEVES ? (
                <li className="self-center font-mono text-xs">
                  +{pair.shared.length - MAX_SLEEVES} more
                </li>
              ) : null}
            </ul>
          ) : null}
        </section>

        <div className="flex flex-col gap-6">
          <div>
            <h3 className="mb-2 font-mono text-xs uppercase">
              All {pairs.length} pairs, best match first
            </h3>
            <div className="flex flex-col gap-2">
              {pairs.map((entry) => (
                <PairRow
                  key={`${entry.a}-${entry.b}`}
                  pair={entry}
                  people={people}
                  selected={samePair(entry, x, y)}
                  onSelect={() => setSelected([entry.a, entry.b])}
                />
              ))}
            </div>
          </div>
          {children}
        </div>
      </div>
    </TooltipProvider>
  );
}
