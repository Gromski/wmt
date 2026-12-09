"use client";

import Link from "next/link";
import {
  type CSSProperties,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import {
  clearArrival,
  FlightDisc,
  peekArrival,
} from "@/components/transition/FlightDisc";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { Platform } from "@/lib/listen-platform";
import {
  armDegrees,
  type ListenLink,
  linerNoteLines,
  type PlaylistLink,
  positionLine,
} from "@/lib/release";
import { catalogueNumber } from "@/lib/sleeve-title";
import { transitionTimings } from "@/lib/transition-mode";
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
  /**
   * Apple artwork TEMPLATE ({w}x{h}). Allow-listed at the session page boundary
   * (isAppleArtworkTemplate, else null) and sized at render time via artworkUrl().
   */
  artworkUrl: string | null;
  appleId: string | null;
  youtubeUrl: string | null;
  initials: string | null;
  pickerName: string | null;
  /**
   * Validated outbound link per listening-platform choice (lib/release
   * listenLink, resolved for both at build), or null where nothing links.
   * The client never builds hrefs; CSS picks the variant for the choice.
   */
  listen: Record<Platform, ListenLink | null>;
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
  /** Validated session playlist link (lib/release playlistLink), or null. */
  playlist: PlaylistLink | null;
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

/** Slack after the morph before the deck lands the record on its own. */
const LAND_SLACK_MS = 250;
/** Reveal stagger between now-playing and the running order. */
const REVEAL_STAGGER_MS = 120;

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

  // Crate-to-deck arrival (05-10). Read once per mount from the in-memory
  // hand-off: on a direct load or a prerender it is null and the record is
  // simply seated. `flying` means the HTML disc stands in for the record until
  // it lands; reduced motion arrives seated and still, with a 200ms fade.
  const [arrival] = useState(() => peekArrival(session.sessionNumber));
  const flying = arrival !== null && arrival.mode !== "reduced";
  const arrivalMode = arrival?.mode ?? "reduced";
  // Cue (arm ease) and flight (share-morph) come from the table the crate
  // overlay reads, so the landing wait always matches the overlay's flight.
  const timings = useMemo(() => transitionTimings(arrivalMode), [arrivalMode]);
  // flying (disc in transit) -> landed (record spins, arm cues) -> revealed.
  const [phase, setPhase] = useState<"flying" | "landed" | "revealed">(
    flying ? "flying" : "revealed",
  );
  const discRef = useRef<HTMLDivElement>(null);
  const landedRef = useRef(false);
  const revealTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    clearArrival();
    return () => window.clearTimeout(revealTimer.current);
  }, []);

  // The record has landed: swap the disc for the SVG record and start it
  // spinning (the arm cues from rest), then reveal the page after the cue.
  // Idempotent, so the morph's finish and the fallback timer can both call it.
  const land = useCallback(() => {
    if (landedRef.current) return;
    landedRef.current = true;
    setPhase("landed");
    setSpinning(true);
    revealTimer.current = window.setTimeout(
      () => setPhase("revealed"),
      timings.cue,
    );
  }, [timings]);

  // Never block on the morph: without view transitions the disc drops in on its
  // own, and in every case a timer lands the record if no share event arrives.
  useEffect(() => {
    if (!flying) return;
    let anim: Animation | undefined;
    let wait = timings.flight + LAND_SLACK_MS;
    if (!("startViewTransition" in document)) {
      wait = 420;
      anim = discRef.current?.animate(
        [
          { transform: "translateY(-40px) scale(1.05)", opacity: 0 },
          { transform: "none", opacity: 1 },
        ],
        { duration: 420, easing: "cubic-bezier(.3,.7,.2,1)" },
      );
    }
    const id = window.setTimeout(land, wait);
    return () => {
      window.clearTimeout(id);
      anim?.cancel();
    };
  }, [flying, timings, land]);

  // Hidden until the record lands and the arm has cued; then now-playing, then
  // the running order, 120ms apart. Never shown before the disc lands.
  const reveal = (delayMs: number): CSSProperties | undefined => {
    if (!flying) return undefined;
    const shown = phase === "revealed";
    return {
      opacity: shown ? 1 : 0,
      transition: "opacity 300ms ease-out",
      transitionDelay: shown ? `${delayMs}ms` : "0ms",
      pointerEvents: shown ? undefined : "none",
    };
  };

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
      <div
        className={`@container w-full${arrival?.mode === "reduced" ? " deck-fade-in" : ""}`}
      >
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
              hideRecord={flying && phase === "flying"}
              armMs={timings.cue}
              overlay={
                flying && phase === "flying" ? (
                  <FlightDisc
                    ref={discRef}
                    sessionNumber={session.sessionNumber}
                    cover={tracks[0]?.artworkUrl ?? null}
                    colors={session.colors}
                    catalogue={session.catalogue}
                    youtubeOnly={
                      !tracks[0]?.artworkUrl && Boolean(tracks[0]?.youtubeUrl)
                    }
                    onLand={land}
                    style={{
                      left: "15.33%",
                      top: "12.68%",
                      width: "53.07%",
                    }}
                  />
                ) : null
              }
            />
            <div style={reveal(0)}>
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
          </div>
          <div className="min-w-0" style={reveal(REVEAL_STAGGER_MS)}>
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
              playlist={session.playlist}
            />
          </div>
        </div>
        <MobileBar
          track={track}
          progress={(index + 1) / n}
          spinning={spinning}
          canPrevious={index > 0}
          canNext={index < n - 1}
          listen={track.listen}
          onPrevious={goPrevious}
          onToggleSpin={toggleSpin}
          onNext={goNext}
        />
      </div>
    </TooltipProvider>
  );
}
