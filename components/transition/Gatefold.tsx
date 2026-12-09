"use client";

import { useRouter } from "next/navigation";
import {
  startTransition,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

import { LinerNotes } from "@/components/deck/LinerNotes";
import type { SessionLiner } from "@/components/SessionCard";
import { getSleeve } from "@/components/sleeve/sleeve-cache";
import { TooltipProvider } from "@/components/ui/tooltip";
import { flatTitle } from "@/lib/crate-labels";
import type { SleeveSession } from "@/lib/sleeve-layout";
import { transitionTimings } from "@/lib/transition-mode";
import { FlightDisc, setArrival } from "./FlightDisc";
import type { FlightRect } from "./FlightOverlay";

// First-open ritual timings (UI-SPEC "Crate -> deck transition", mode factor 1),
// from the table the overlay and the deck share.
const RITUAL = transitionTimings("ritual");
// Extras that belong to the same beats: the cue and the pocket peek fade in
// as the wait begins, the lift-off is the last frames of the rise, the close
// and the way back are the cancel path (Esc).
const PEEK_MS = 350;
const LIFT_MS = 160;
const CLOSE_MS = 600;
const BACK_MS = 450;
const EASE = "cubic-bezier(.3,.7,.2,1)";
/** How far the open cover swings (sketch 006: -178deg, not -180, so it never z-fights the spine). */
const OPEN_DEG = -178;

const FOCUSABLE =
  'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

type Geometry = {
  /** Gatefold edge length in px: min(420, 40vw, (100vh - 140px) * .8). */
  P: number;
  /** Viewport x of the spine once open (the page centre). */
  centerX: number;
  /** Viewport y of the gatefold's top edge. */
  top: number;
};

function measure(): Geometry {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const P = Math.max(
    120,
    Math.round(Math.min(420, vw * 0.4, (vh - 140) * 0.8)),
  );
  return {
    P,
    centerX: Math.round(vw / 2),
    top: Math.round(Math.max(70, vh / 2 - P / 2 + 10)),
  };
}

/**
 * The first-open ritual (D-04, SC-5): the sleeve leaves the 3D crate as an
 * on-page gatefold, opens on the liner notes and WAITS, with no timer of any
 * kind, until the visitor clicks it or presses Enter/Space. Then the record
 * rises out of the pocket and the shared-element morph from 05-10 flies it onto
 * the deck's platter. Esc closes it back into the crate.
 *
 * Portalled to document.body, outside every `@container` root (an ancestor with
 * container-type would become the containing block of `position: fixed`). Every
 * duration is a WAAPI animation awaited through `finished`; nothing here
 * schedules a timer, so the wait cannot expire (T-05-22).
 *
 * The record is the one `FlightDisc` carrying `disc-{n}`. It sits in front of
 * the inner sleeve but clipped to the part above the sleeve's top edge, which
 * looks like it is behind the sleeve; the clip is released as the record lifts
 * off, so the browser's isolated snapshot of the disc is whole without a pop.
 */
export function Gatefold({
  session,
  liner,
  fromRect,
  onCancel,
  onContinue,
}: {
  session: SleeveSession;
  liner: SessionLiner;
  /** The 3D sleeve's projected rect, in client pixels. */
  fromRect: FlightRect;
  /** Esc: the gatefold has closed back to `fromRect`; restore the crate. */
  onCancel: () => void;
  /** The navigation to the deck has started. */
  onContinue: () => void;
}) {
  const router = useRouter();
  const [geo] = useState(measure);
  const { P, centerX, top } = geo;
  const gfLeft = centerX - Math.round(P / 2);
  const discSize = P * 0.92;
  const discInset = P * 0.04;
  const peekRise = discSize * 0.14;
  const fullRise = discSize * 0.58;
  const fromTransform = `translate(${fromRect.left - gfLeft}px, ${fromRect.top - top}px) scale(${fromRect.width / P}, ${fromRect.height / P})`;

  const [waiting, setWaiting] = useState(false);
  const [moreBelow, setMoreBelow] = useState(false);

  const layerRef = useRef<HTMLDivElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const gfRef = useRef<HTMLDivElement>(null);
  const slideRef = useRef<HTMLDivElement>(null);
  const coverRef = useRef<HTMLDivElement>(null);
  const frontRef = useRef<HTMLCanvasElement>(null);
  const discRef = useRef<HTMLDivElement>(null);
  const cueRef = useRef<HTMLButtonElement>(null);
  const arrowRef = useRef<HTMLSpanElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // One mutable record for the run: StrictMode replays effects, the run itself
  // must happen once.
  const run = useRef({
    started: false,
    alive: false,
    waiting: false,
    continued: false,
    cancelled: false,
    opened: false,
    anims: new Set<Animation>(),
  });
  const onCancelRef = useRef(onCancel);
  const onContinueRef = useRef(onContinue);
  useEffect(() => {
    onCancelRef.current = onCancel;
    onContinueRef.current = onContinue;
  }, [onCancel, onContinue]);

  /** The record's pose: lifted `t` px, clipped to what is above the sleeve's top edge. */
  const rise = useCallback(
    (t: number): Keyframe => ({
      transform: `translateY(${-t}px)`,
      clipPath: `inset(0 0 ${Math.max(0, discSize + discInset - t)}px 0)`,
    }),
    [discSize, discInset],
  );

  /** Run a WAAPI animation and resolve when it ends (or is cancelled). Never rejects. */
  const play = useCallback(
    (
      el: Element | null,
      keyframes: Keyframe[],
      options: KeyframeAnimationOptions,
    ): Promise<void> => {
      if (!el) return Promise.resolve();
      const anim = el.animate(keyframes, { fill: "forwards", ...options });
      const anims = run.current.anims;
      anims.add(anim);
      return anim.finished.then(
        () => {
          anims.delete(anim);
        },
        () => {
          anims.delete(anim);
        },
      );
    },
    [],
  );

  // Draw the cached sleeve (D-08) as the cover's front before the first paint,
  // so the hand-off from the WebGL sleeve shows no blank frame. Covers that
  // had not loaded in the crate stay as picker-colour tiles; nothing waits.
  useLayoutEffect(() => {
    const canvas = frontRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(P * dpr));
    canvas.height = Math.max(1, Math.round(P * dpr));
    canvas
      .getContext("2d")
      ?.drawImage(getSleeve(session), 0, 0, canvas.width, canvas.height);
  }, [session, P]);

  // The crate's canvas keeps keyboard focus otherwise and would steer the crate
  // behind the dialog.
  useLayoutEffect(() => {
    layerRef.current?.focus({ preventScroll: true });
  }, []);

  // Continue: the record rises out of the pocket, then the deck takes it.
  const proceed = useCallback(async () => {
    const st = run.current;
    if (!st.waiting || st.continued || st.cancelled) return;
    st.continued = true;
    st.waiting = false;
    setWaiting(false);
    const layer = layerRef.current;
    const disc = discRef.current;
    const scrim = scrimRef.current;
    // Whole-page capture is cleanest without a projection ancestor; the cover
    // is at rest, and 2 degrees of it is all the perspective was showing.
    if (layer) layer.style.perspective = "none";
    cueRef.current?.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 150,
      fill: "forwards",
    });
    await play(disc, [rise(peekRise), rise(fullRise)], {
      duration: RITUAL.rise,
      easing: "cubic-bezier(.2,.8,.2,1)",
    });
    // Lift off: the clip lets go, the disc comes forward over the sleeve.
    await play(
      disc,
      [
        rise(fullRise),
        { transform: `translateY(${-fullRise}px)`, clipPath: "inset(0 0 0 0)" },
      ],
      { duration: LIFT_MS, easing: "ease-out" },
    );
    if (!st.alive) return;
    // Freeze the lifted pose in the style so the old snapshot starts from it.
    if (disc) {
      disc.style.transform = `translateY(${-fullRise}px)`;
      disc.style.clipPath = "none";
      for (const a of disc.getAnimations()) a.cancel();
    }
    if (scrim) {
      scrim.style.opacity = "1";
      for (const a of scrim.getAnimations()) a.cancel();
    }
    setArrival({ sessionNumber: session.sessionNumber, mode: "ritual" });
    document.documentElement.style.setProperty(
      "--disc-fly-ms",
      `${RITUAL.flight}ms`,
    );
    startTransition(() => {
      router.push(`/sessions/${session.sessionNumber}`);
    });
    onContinueRef.current();
  }, [play, rise, peekRise, fullRise, router, session.sessionNumber]);
  const proceedRef = useRef(proceed);
  useEffect(() => {
    proceedRef.current = proceed;
  }, [proceed]);

  // Cancel: close the cover, slide back, travel to the sleeve's place in the
  // crate while the scrim fades, then hand the crate back.
  const cancel = useCallback(async () => {
    const st = run.current;
    if (st.continued || st.cancelled) return;
    st.cancelled = true;
    st.waiting = false;
    setWaiting(false);
    // Settle whatever is running so the reversal starts from a whole pose.
    for (const a of Array.from(st.anims)) {
      try {
        a.finish();
      } catch {
        // an animation that cannot finish is simply left behind
      }
    }
    cueRef.current?.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 120,
      fill: "forwards",
    });
    if (st.opened) {
      await Promise.all([
        play(discRef.current, [rise(peekRise), rise(0)], {
          duration: 200,
          easing: "ease-in",
        }),
        play(
          coverRef.current,
          [
            { transform: `rotateY(${OPEN_DEG}deg)` },
            { transform: "rotateY(0deg)" },
          ],
          {
            duration: CLOSE_MS,
            easing: EASE,
          },
        ),
        play(
          slideRef.current,
          [
            { transform: `translateX(${P / 2}px)` },
            { transform: "translateX(0px)" },
          ],
          {
            duration: CLOSE_MS,
            easing: EASE,
          },
        ),
      ]);
    }
    if (!st.alive) return;
    await Promise.all([
      play(scrimRef.current, [{ opacity: 1 }, { opacity: 0 }], {
        duration: BACK_MS,
        easing: "ease-in",
      }),
      play(
        gfRef.current,
        [{ transform: "none" }, { transform: fromTransform }],
        {
          duration: BACK_MS,
          easing: EASE,
        },
      ),
    ]);
    if (st.alive) onCancelRef.current();
  }, [play, rise, peekRise, P, fromTransform]);
  const cancelRef = useRef(cancel);
  useEffect(() => {
    cancelRef.current = cancel;
  }, [cancel]);

  // The ritual: travel to the page centre, open, then wait (no timer).
  // biome-ignore lint/correctness/useExhaustiveDependencies: the run starts once per gatefold; geometry and session are fixed for its lifetime
  useEffect(() => {
    const st = run.current;
    st.alive = true;
    if (!st.started) {
      st.started = true;
      (async () => {
        play(scrimRef.current, [{ opacity: 0 }, { opacity: 1 }], {
          duration: RITUAL.travel,
          easing: "ease-out",
        });
        await play(
          gfRef.current,
          [{ transform: fromTransform }, { transform: "none" }],
          {
            duration: RITUAL.travel,
            easing: EASE,
          },
        );
        if (!st.alive || st.cancelled) return;
        if (gfRef.current) gfRef.current.style.transform = "none";
        st.opened = true;
        await Promise.all([
          play(
            coverRef.current,
            [
              { transform: "rotateY(0deg)" },
              { transform: `rotateY(${OPEN_DEG}deg)` },
            ],
            {
              duration: RITUAL.open,
              easing: EASE,
            },
          ),
          play(
            slideRef.current,
            [
              { transform: "translateX(0px)" },
              { transform: `translateX(${P / 2}px)` },
            ],
            {
              duration: RITUAL.open,
              easing: EASE,
            },
          ),
        ]);
        if (!st.alive || st.cancelled) return;
        // The wait begins. Nothing below schedules anything that could end it.
        st.waiting = true;
        setWaiting(true);
        cueRef.current?.animate(
          [
            { opacity: 0, transform: "translate(-50%, 8px)" },
            { opacity: 1, transform: "translate(-50%, 0)" },
          ],
          { duration: 300, fill: "both", easing: "ease-out" },
        );
        cueRef.current?.focus({ preventScroll: true });
        // The record peeks out of the pocket.
        play(discRef.current, [rise(0), rise(peekRise)], {
          duration: PEEK_MS,
          easing: "ease-out",
        });
      })();
    }
    return () => {
      st.alive = false;
    };
  }, []);

  // The arrow nudges 4px on a 1.2s loop while waiting (not under reduced motion).
  useEffect(() => {
    const arrow = arrowRef.current;
    if (!waiting || !arrow) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const nudge = arrow.animate(
      [
        { transform: "translateX(0)" },
        { transform: "translateX(4px)" },
        { transform: "translateX(0)" },
      ],
      {
        duration: 1200,
        iterations: Number.POSITIVE_INFINITY,
        easing: "ease-in-out",
      },
    );
    return () => nudge.cancel();
  }, [waiting]);

  // Keyboard: Esc cancels, Tab stays inside, Enter/Space continue unless the
  // liner-notes region (or the cue button, which clicks itself) has focus.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const layer = layerRef.current;
      if (!layer) return;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        void cancelRef.current();
        return;
      }
      const active = document.activeElement;
      if (e.key === "Tab") {
        const items = Array.from(
          layer.querySelectorAll<HTMLElement>(FOCUSABLE),
        ).filter(
          (el) =>
            !el.hasAttribute("disabled") &&
            el.tabIndex >= 0 &&
            el.getClientRects().length > 0,
        );
        const first = items[0];
        const last = items[items.length - 1];
        if (!first || !last) {
          e.preventDefault();
          layer.focus({ preventScroll: true });
        } else if (!active || !layer.contains(active) || active === layer) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus({ preventScroll: true });
        } else if (e.shiftKey && active === first) {
          e.preventDefault();
          last.focus({ preventScroll: true });
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus({ preventScroll: true });
        }
        return;
      }
      if (e.key === "Enter" || e.key === " ") {
        if (active && scrollRef.current?.contains(active)) return;
        if (active === cueRef.current) return;
        e.preventDefault();
        void proceedRef.current();
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, []);

  // A fade at the liner-notes region's bottom edge while more text is below.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const update = () =>
      setMoreBelow(el.scrollHeight - el.scrollTop - el.clientHeight > 4);
    update();
    el.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    for (const child of Array.from(el.children)) observer.observe(child);
    return () => {
      el.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, []);

  const track = session.tracks[0];
  const half = Math.ceil(session.tracks.length / 2);
  const sides = [session.tracks.slice(0, half), session.tracks.slice(half)];
  const catalogue = session.catalogue;

  return createPortal(
    <div
      ref={layerRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${catalogue} gatefold`}
      tabIndex={-1}
      className="fixed inset-0 z-[9000] outline-none"
      style={{ perspective: 2400 }}
    >
      <div
        ref={scrimRef}
        className="absolute inset-0 bg-background"
        style={{ opacity: 0 }}
      />
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: the keyboard path is the document keydown handler and the cue button */}
      {/* biome-ignore lint/a11y/noStaticElementInteractions: a click anywhere on the open gatefold continues (D-04); Enter/Space and the cue button are the keyboard equivalents */}
      <div
        ref={gfRef}
        data-waiting={waiting}
        className="gatefold absolute"
        onClick={() => void proceed()}
        style={{
          left: gfLeft,
          top,
          width: P,
          height: P,
          transformOrigin: "0 0",
          transformStyle: "preserve-3d",
          transform: fromTransform,
        }}
      >
        <div
          ref={slideRef}
          className="absolute inset-0"
          style={{ transformStyle: "preserve-3d" }}
        >
          {/* The inner sleeve: the right-hand panel, with the record's pocket behind it. */}
          <div
            aria-hidden="true"
            className="gatefold-face absolute inset-0 flex flex-col overflow-hidden bg-card"
            style={{ padding: P * 0.05 }}
          >
            <div
              className="flex items-end justify-between border-b-[3px] pb-1.5"
              style={{ borderColor: liner.yearText }}
            >
              <b
                className="font-black font-display uppercase leading-none"
                style={{ fontSize: P * 0.05 }}
              >
                {flatTitle(session.title)}
              </b>
              <span
                className="font-bold font-mono text-muted-foreground"
                style={{ fontSize: P * 0.026 }}
              >
                {catalogue}
              </span>
            </div>
            <div
              className="mt-2 grid flex-1 grid-cols-2 overflow-hidden"
              style={{ columnGap: P * 0.04 }}
            >
              {sides.map((side) => (
                <ol key={side[0]?.position ?? 0} className="min-w-0">
                  {side.map((t) => (
                    <li
                      key={t.position}
                      className="truncate border-border border-b border-dotted py-0.5 font-bold font-display leading-tight"
                      style={{ fontSize: P * 0.025 }}
                    >
                      {t.title}
                      <em className="block truncate font-normal font-serif text-muted-foreground">
                        {t.artistName}
                      </em>
                    </li>
                  ))}
                </ol>
              ))}
            </div>
          </div>

          {/* The cover swings open to the left around the spine. */}
          <div
            ref={coverRef}
            className="absolute inset-0"
            style={{
              transformOrigin: "left center",
              transformStyle: "preserve-3d",
              zIndex: 2,
            }}
          >
            <div
              aria-hidden="true"
              className="gatefold-face absolute inset-0"
              style={{ backfaceVisibility: "hidden" }}
            >
              <canvas ref={frontRef} className="block size-full" />
            </div>
            <div
              className="gatefold-face absolute inset-0 flex flex-col overflow-hidden border-border border-r bg-card"
              style={{
                backfaceVisibility: "hidden",
                transform: "rotateY(180deg)",
                padding: P * 0.06,
              }}
            >
              <TooltipProvider>
                {/* biome-ignore lint/a11y/useKeyWithClickEvents: a click here only stops the gatefold's continue-on-click; keyboard focus does not continue (Enter/Space scroll the region) */}
                <section
                  ref={scrollRef}
                  // biome-ignore lint/a11y/noNoninteractiveTabindex: UI-SPEC makes the liner-notes side a focusable scroll region so keyboard users can read it
                  tabIndex={0}
                  aria-label={`Liner notes for ${catalogue}`}
                  onClick={(e) => e.stopPropagation()}
                  className="min-h-0 flex-1 cursor-auto overflow-y-auto overscroll-contain focus-visible:outline-2 focus-visible:outline-shop-accent focus-visible:outline-offset-2 [&>aside]:mt-0 [&>aside]:border-0 [&>aside]:bg-transparent [&>aside]:p-0 [&>aside]:shadow-none"
                >
                  <LinerNotes
                    catalogue={catalogue}
                    description={liner.description}
                    lines={liner.lines}
                    dateLong={liner.dateLong}
                    yearText={liner.yearText}
                  />
                </section>
              </TooltipProvider>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute right-0 bottom-0 left-0 h-12 transition-opacity duration-200"
                style={{
                  background:
                    "linear-gradient(to top, var(--card), transparent)",
                  opacity: moreBelow ? 1 : 0,
                }}
              />
            </div>
          </div>

          <button
            ref={cueRef}
            type="button"
            tabIndex={waiting ? 0 : -1}
            className="absolute left-0 whitespace-nowrap border-[1.5px] border-foreground bg-foreground px-4 py-[9px] font-bold font-display text-[13px] text-background shadow-[3px_3px_0_var(--shop-accent)] focus-visible:outline-2 focus-visible:outline-shop-accent focus-visible:outline-offset-4"
            style={{
              bottom: -58,
              opacity: 0,
              transform: "translate(-50%, 8px)",
              pointerEvents: waiting ? "auto" : "none",
              zIndex: 3,
            }}
          >
            Put it on the deck{" "}
            <span ref={arrowRef} aria-hidden="true" className="inline-block">
              ▸
            </span>
          </button>
        </div>
      </div>

      {/* The record in its pocket: the one disc-{n} in this tree. */}
      <FlightDisc
        ref={discRef}
        sessionNumber={session.sessionNumber}
        cover={track?.artwork ?? null}
        colors={session.colors}
        catalogue={catalogue}
        youtubeOnly={!track?.artwork && Boolean(track?.youtube)}
        style={{
          left: centerX + discInset,
          top: top + discInset,
          width: discSize,
          clipPath: `inset(0 0 ${discSize + discInset}px 0)`,
          pointerEvents: "none",
        }}
      />
    </div>,
    document.body,
  );
}
