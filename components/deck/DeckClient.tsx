"use client";

import Link from "next/link";
import {
  type CSSProperties,
  useCallback,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";

import { TooltipProvider } from "@/components/ui/tooltip";
import { armDegrees, linerNoteLines, positionLine } from "@/lib/release";
import { catalogueNumber } from "@/lib/sleeve-title";
import type { YearColors } from "@/lib/year-colors";
import { Deck } from "./Deck";
import { LinerNotes } from "./LinerNotes";
import { MobileBar } from "./MobileBar";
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
  /** Validated outbound link (lib/release listenLink), or null. */
  listen: { label: string; href: string } | null;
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
  /** One prompt per round, or null when the theme does not split cleanly. */
  prompts: string[] | null;
  attributionPending: boolean;
  tracks: DeckTrack[];
};

/** Demo pacing: each pick gets a few seconds while the deck spins. */
const SPIN_MS = 4000;

function subscribeReducedMotion(onChange: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}
const reducedMotionNow = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const CTRL =
  "inline-flex min-h-[44px] min-w-[44px] items-center justify-center border-2 border-foreground bg-card px-3 font-bold text-base hover:bg-foreground hover:text-background";

export function DeckClient({ session }: { session: DeckSession }) {
  const { tracks } = session;
  const n = tracks.length;
  const [index, setIndex] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    reducedMotionNow,
    () => false,
  );

  const toggleSpin = useCallback(() => {
    if (spinning) {
      setSpinning(false);
      return;
    }
    // Spinning from the run-out starts the record again from the top.
    if (index >= n - 1) setIndex(0);
    setSpinning(true);
  }, [spinning, index, n]);

  // Spin steps one pick per SPIN_MS and stops after the last pick. Stepping
  // never plays audio: it only moves the arm and swaps the centre label.
  useEffect(() => {
    if (!spinning) return;
    const id = window.setTimeout(() => {
      if (index >= n - 1) setSpinning(false);
      else setIndex(index + 1);
    }, SPIN_MS);
    return () => window.clearTimeout(id);
  }, [spinning, index, n]);

  // Space toggles spin, left/right step. Native behaviour wins when focus is
  // on a control or in a form field (Space on a button must stay a click).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest("input, textarea, select, [contenteditable]")) return;
      if (e.key === "ArrowLeft") {
        setIndex((i) => Math.max(0, i - 1));
      } else if (e.key === "ArrowRight") {
        setIndex((i) => Math.min(n - 1, i + 1));
      } else if (e.key === " " && !target?.closest("button, a, summary")) {
        e.preventDefault();
        toggleSpin();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [n, toggleSpin]);

  const goPrevious = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);
  const goNext = useCallback(
    () => setIndex((i) => Math.min(n - 1, i + 1)),
    [n],
  );

  // Pickers in order of first appearance, for the liner notes.
  const pickOrder: string[] = [];
  for (const t of tracks) {
    if (t.initials && !pickOrder.includes(t.initials)) {
      pickOrder.push(t.initials);
    }
  }

  const track = tracks[index] ?? tracks[0];
  const armDeg = spinning || index > 0 ? armDegrees(index, n) : 0;
  const youtubeOnly = !track.artworkUrl && Boolean(track.youtubeUrl);
  const roundIdx = Math.floor((track.position - 1) / session.roundSize);
  const prompt = roundIdx < 4 ? (session.prompts?.[roundIdx] ?? null) : null;

  const repeatNote =
    track.repeats.length > 0 ? (
      <>
        {"\u21BB also picked in "}
        {track.repeats.map((r, i) => (
          <span key={`${r.sessionNumber}-${r.initials}`}>
            {i > 0 ? ", " : ""}
            <Link
              href={`/sessions/${r.sessionNumber}`}
              className="underline underline-offset-2"
            >
              {catalogueNumber(r.sessionNumber)}
            </Link>
            {r.initials ? ` (${r.initials})` : ""}
          </span>
        ))}
      </>
    ) : null;

  const controls = (
    <div className="flex items-center gap-2">
      <button
        type="button"
        aria-label="Previous pick"
        className={CTRL}
        disabled={index === 0}
        onClick={goPrevious}
      >
        {"\u23EE"}
      </button>
      {spinning ? (
        <button
          type="button"
          aria-label="Pause"
          className={CTRL}
          onClick={toggleSpin}
        >
          Pause
        </button>
      ) : (
        <button
          type="button"
          aria-label="Spin through picks"
          className={CTRL}
          onClick={toggleSpin}
        >
          Spin
        </button>
      )}
      <button
        type="button"
        aria-label="Next pick"
        className={CTRL}
        disabled={index >= n - 1}
        onClick={goNext}
      >
        {"\u23ED"}
      </button>
    </div>
  );

  return (
    <TooltipProvider>
      <div className="@container w-full">
        <div
          className="tt-page mx-auto grid max-w-[1280px] gap-8 p-4 pb-16 @min-[901px]:grid-cols-[minmax(380px,1.15fr)_minmax(300px,.85fr)] @min-[901px]:px-8 @min-[901px]:pt-6 @min-[901px]:pb-16"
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
              reducedMotion={reducedMotion}
              youtubeOnly={youtubeOnly}
            />
            <NowPlaying
              track={track}
              positionLine={positionLine(
                index,
                n,
                track.position,
                session.roundSize,
              )}
              prompt={prompt}
              repeatNote={repeatNote}
              listen={track.listen}
              controls={controls}
              progress={(index + 1) / n}
            />
          </div>
          <div className="min-w-0">
            <RunningOrder
              tracks={tracks}
              index={index}
              roundSize={session.roundSize}
              prompts={session.prompts}
              onSelect={setIndex}
              noArt={tracks.every((t) => !t.artworkUrl)}
              attributionPending={session.attributionPending}
            />
            <LinerNotes
              catalogue={session.catalogue}
              description={session.description}
              lines={linerNoteLines(tracks, pickOrder)}
              dateLong={session.dateLong}
              yearText={session.yearText}
            />
          </div>
        </div>
        <MobileBar
          track={track}
          progress={(index + 1) / n}
          spinning={spinning}
          canPrevious={index > 0}
          canNext={index < n - 1}
          onPrevious={goPrevious}
          onToggleSpin={toggleSpin}
          onNext={goNext}
        />
      </div>
    </TooltipProvider>
  );
}
