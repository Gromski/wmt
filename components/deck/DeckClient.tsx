"use client";

import { type CSSProperties, useState } from "react";

import { TooltipProvider } from "@/components/ui/tooltip";
import type { YearColors } from "@/lib/year-colors";
import { Deck } from "./Deck";
import { NowPlaying } from "./NowPlaying";
import { RunningOrder } from "./RunningOrder";

export type DeckTrack = {
  position: number;
  title: string;
  artistName: string;
  albumName: string | null;
  releaseYear: number | null;
  durationMs: number | null;
  /** Primary genre for the artist, or null when none is tagged. */
  genre: string | null;
  /** Apple artwork TEMPLATE ({w}x{h}); sized at render time via artworkUrl(). */
  artworkUrl: string | null;
  appleId: string | null;
  youtubeUrl: string | null;
  initials: string | null;
  pickerName: string | null;
  /** Other sessions that picked the same title + artist. */
  repeats: { sessionNumber: number; initials: string | null }[];
};

export type DeckSession = {
  sessionNumber: number;
  catalogue: string;
  title: string;
  theme: string;
  description: string | null;
  dateMs: number | null;
  dateLong: string | null;
  dateShort: string | null;
  colors: YearColors;
  yearText: string;
  roundSize: number;
  attributionPending: boolean;
  tracks: DeckTrack[];
};

function listenFor(t: DeckTrack): { label: string; href: string } | null {
  if (t.appleId && /^\d+$/.test(t.appleId)) {
    return {
      label: "Listen on Apple Music",
      href: `https://music.apple.com/gb/song/${t.appleId}`,
    };
  }
  if (t.youtubeUrl?.startsWith("https://")) {
    return { label: "Listen on YouTube", href: t.youtubeUrl };
  }
  return null;
}

const CTRL =
  "inline-flex min-h-[44px] min-w-[44px] items-center justify-center border-2 border-foreground bg-card px-3 font-bold text-base hover:bg-foreground hover:text-background";

export function DeckClient({ session }: { session: DeckSession }) {
  const { tracks } = session;
  const n = tracks.length;
  const [index, setIndex] = useState(0);
  const [spinning, setSpinning] = useState(false);

  const track = tracks[index] ?? tracks[0];
  const armDeg =
    spinning || index > 0 ? 31 + (index / Math.max(1, n - 1)) * 20 : 0;
  const youtubeOnly = !track.artworkUrl && Boolean(track.youtubeUrl);

  const controls = (
    <div className="flex items-center gap-2">
      <button
        type="button"
        aria-label="Previous pick"
        className={CTRL}
        disabled={index === 0}
        onClick={() => setIndex((i) => Math.max(0, i - 1))}
      >
        {"⏮"}
      </button>
      <button
        type="button"
        className={CTRL}
        aria-pressed={spinning}
        onClick={() => setSpinning((s) => !s)}
      >
        {spinning ? "Pause" : "Spin"}
      </button>
      <button
        type="button"
        aria-label="Next pick"
        className={CTRL}
        disabled={index >= n - 1}
        onClick={() => setIndex((i) => Math.min(n - 1, i + 1))}
      >
        {"⏭"}
      </button>
    </div>
  );

  return (
    <TooltipProvider>
      <div className="@container w-full">
        <div
          className="tt-page mx-auto grid max-w-[1280px] gap-8 p-4 @min-[901px]:grid-cols-[minmax(380px,1.15fr)_minmax(300px,.85fr)] @min-[901px]:px-8 @min-[901px]:pt-6 @min-[901px]:pb-16"
          style={{ "--year": session.yearText } as CSSProperties}
        >
          <div className="min-w-0">
            <p className="font-mono text-xs">
              {session.catalogue}
              {session.dateShort ? ` · ${session.dateShort}` : ""}
              {" · NOW SPINNING"}
            </p>
            <h1 className="mt-1.5 mb-4 break-words font-black leading-none tracking-[-0.03em] [font-size:clamp(26px,5cqi,40px)]">
              {session.title.replace(/\n/g, " ")}
            </h1>
            <Deck
              coverTemplate={track.artworkUrl}
              colors={session.colors}
              catalogue={session.catalogue}
              armDeg={armDeg}
              spinning={spinning}
              reducedMotion={false}
              youtubeOnly={youtubeOnly}
            />
            <NowPlaying
              track={track}
              positionLine={`TRACK ${index + 1} OF ${n}`}
              prompt={null}
              repeatNote={null}
              listen={listenFor(track)}
              controls={controls}
              progress={(index + 1) / n}
            />
          </div>
          <div className="min-w-0">
            <RunningOrder
              tracks={tracks}
              index={index}
              roundSize={session.roundSize}
              onSelect={setIndex}
              noArt={tracks.every((t) => !t.artworkUrl)}
              attributionPending={session.attributionPending}
            />
          </div>
        </div>
      </div>
    </TooltipProvider>
  );
}
