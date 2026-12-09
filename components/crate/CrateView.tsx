"use client";

import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  CrateChrome,
  type CrateSessionInfo,
} from "@/components/crate/CrateChrome";
import { TracklistPanel } from "@/components/crate/TracklistPanel";
import type {
  SessionCardPayload,
  SessionLiner,
} from "@/components/SessionCard";
import {
  type ArrivalMode,
  clearArrival,
  setArrival,
} from "@/components/transition/FlightDisc";
import {
  FlightOverlay,
  type FlightRect,
} from "@/components/transition/FlightOverlay";
import { Gatefold } from "@/components/transition/Gatefold";
import { ARTWORK_SIZES, artworkUrl } from "@/lib/artwork";
import type { FrameInsets } from "@/lib/crate-framing";
import { groupIntoCrates, latestPosition } from "@/lib/crates";
import {
  ABANDON_MS,
  createFlightLifecycle,
  type FlightLifecycle,
} from "@/lib/flight-lifecycle";
import type { SleeveSession } from "@/lib/sleeve-layout";
import { chooseMode, markOpened, readOpened } from "@/lib/transition-mode";
import type { CrateSceneHandle, CrateSceneState } from "./crate-scene";

/**
 * What the DOM overlays cover while a record is pulled up, in canvas-relative
 * CSS px: the tracklist panel on the right and the crate navigation along the
 * top. The scene frames the lifted sleeve inside the rest (G-05-9). The caption
 * card is stowed while pulled, so nothing covers the bottom or the left.
 */
function readPulledInsets(container: HTMLElement): FrameInsets {
  const nav = container.querySelector<HTMLElement>(
    'nav[aria-label="Crate navigation"]',
  );
  const aside = container.querySelector<HTMLElement>("aside");
  return {
    top: nav ? nav.offsetTop + nav.offsetHeight : 0,
    right: aside ? aside.offsetWidth : 0,
    bottom: 0,
    left: 0,
  };
}

/** The crates, sleeves, info and liner lookups the scene and chrome read. */
function buildCrateModel(sessions: SessionCardPayload[]) {
  const crates = groupIntoCrates(
    sessions.map((s) => ({
      sessionNumber: s.sessionNumber,
      year: s.sleeve.year,
    })),
  );
  const sleeves = new Map(sessions.map((s) => [s.sessionNumber, s.sleeve]));
  const infos = new Map<number, CrateSessionInfo>(
    sessions.map((s) => [s.sessionNumber, { sleeve: s.sleeve, date: s.date }]),
  );
  const liners = new Map<number, SessionLiner>(
    sessions.map((s) => [s.sessionNumber, s.liner]),
  );
  return { crates, sleeves, infos, liners };
}

/**
 * The 3D crate dig. three.js lives in ./crate-scene and is reached only through
 * the dynamic import below, so /sessions in grid/table/timeline view and every
 * other route never download it (D-17, D-20). Any failure (chunk load, no
 * WebGL, lost context) hands the visitor to the grid through `onFallback`.
 */
export function CrateView({
  sessions,
  onFallback,
}: {
  sessions: SessionCardPayload[];
  onFallback: (reason: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handleRef = useRef<CrateSceneHandle | null>(null);
  const router = useRouter();
  const [ready, setReady] = useState(false);

  // Latest callback without re-running the scene effect when its identity changes.
  const fallbackRef = useRef(onFallback);
  useEffect(() => {
    fallbackRef.current = onFallback;
  }, [onFallback]);

  // ArchiveClient's key remounts this component when the session set changes;
  // within one mount the model is fixed, so a new array carrying the same
  // records (a router.refresh) never rebuilds the scene onto a force-lost canvas.
  const [model] = useState(() => buildCrateModel(sessions));

  const [sel, setSel] = useState<CrateSceneState>(() => ({
    ...latestPosition(model.crates),
    pulled: false,
  }));
  // The session whose tracklist the panel shows: the last record pulled up, so
  // the panel keeps its contents while it slides back out.
  const [panelNumber, setPanelNumber] = useState<number | null>(null);

  const selected = model.crates[sel.crate]?.items[sel.item];
  const selectedNumber =
    selected?.kind === "record" ? selected.sessionNumber : null;

  // Prepares the session route for the shared-element transition and warms the
  // cover the flying disc wears as its label. Held back briefly so a rapid flick
  // does not prefetch every record it passes.
  useEffect(() => {
    if (selectedNumber === null) return;
    const cover = model.sleeves.get(selectedNumber)?.tracks[0]?.artwork;
    const id = window.setTimeout(() => {
      router.prefetch(`/sessions/${selectedNumber}`);
      if (cover) {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.src = artworkUrl(cover, ARTWORK_SIZES.hero);
      }
    }, 200);
    return () => window.clearTimeout(id);
  }, [selectedNumber, router, model.sleeves]);

  // The record being flown to the deck, or null. While set, the overlay owns
  // the disc and a second open is ignored.
  const [flight, setFlight] = useState<{
    /** The lifecycle id this flight's abandon timer is bound to. */
    id: number;
    session: SleeveSession;
    mode: ArrivalMode;
    fromRect: FlightRect;
    sleeveRect?: FlightRect;
    liner?: SessionLiner;
  } | null>(null);

  // The one abandon timer for the flight in progress, bound to the flight's id
  // so a stale timer can never tear down a later flight (WR-01). Created lazily
  // in handlers and effects, never during render.
  const abandonRef = useRef<(id: number) => void>(() => {});
  const lifecycleRef = useRef<FlightLifecycle | null>(null);
  const getLifecycle = useCallback((): FlightLifecycle => {
    if (!lifecycleRef.current) {
      lifecycleRef.current = createFlightLifecycle({
        timers: {
          set: (callback, ms) => window.setTimeout(callback, ms),
          clear: (handle) => window.clearTimeout(handle),
        },
        abandonMs: ABANDON_MS,
        onAbandon: (id) => abandonRef.current(id),
      });
    }
    return lifecycleRef.current;
  }, []);
  useEffect(() => () => lifecycleRef.current?.dispose(), []);

  const openRecord = useCallback(
    (sessionNumber: number) => {
      if (flight) return;
      const session = model.sleeves.get(sessionNumber);
      const container = containerRef.current;
      if (!session || !container) return;
      // Browser state is read here, in the handler, never during render (SSR has
      // no matchMedia and storage may be absent, full or hostile).
      let reducedMotion = false;
      try {
        reducedMotion = window.matchMedia(
          "(prefers-reduced-motion: reduce)",
        ).matches;
      } catch {
        reducedMotion = false;
      }
      let storage: Storage | null = null;
      try {
        storage = window.localStorage;
      } catch {
        storage = null;
      }
      // The projected 3D sleeve is where the disc comes out of; the tracklist's
      // first cover is the fallback start if the projection is unavailable.
      const sleeveRect =
        handleRef.current?.sleeveRect(sessionNumber) ?? undefined;
      const cover = container.querySelector("aside ol li > :nth-child(2)");
      const coverRect = cover?.getBoundingClientRect();
      const fromRect = sleeveRect ?? coverRect;
      if (!fromRect) return;
      const liner = model.liners.get(sessionNumber);
      let mode: ArrivalMode = chooseMode({
        reducedMotion,
        opened: readOpened(storage).has(sessionNumber),
        fitsRitual: window.innerWidth >= 360,
      });
      // The gatefold grows out of the projected sleeve; without one, or without
      // its liner notes, the snappy flight is the safe path.
      if (mode === "ritual" && !(sleeveRect && liner)) mode = "snappy";
      // The gatefold sets its own arrival when the visitor continues, so a
      // cancelled ritual leaves nothing behind.
      const id = getLifecycle().begin(mode);
      if (mode !== "ritual") setArrival({ sessionNumber, mode });
      setFlight({
        id,
        session,
        mode,
        liner,
        fromRect: {
          left: fromRect.left,
          top: fromRect.top,
          width: fromRect.width,
          height: fromRect.height,
        },
        sleeveRect: sleeveRect && {
          left: sleeveRect.left,
          top: sleeveRect.top,
          width: sleeveRect.width,
          height: sleeveRect.height,
        },
      });
    },
    [flight, getLifecycle, model.sleeves, model.liners],
  );

  // Enter on the canvas reaches the scene, which asks for the latest handler.
  const openRef = useRef(openRecord);
  useEffect(() => {
    openRef.current = openRecord;
  }, [openRecord]);

  // Hide the 3D mesh in the same commit that mounts the DOM sleeve over it, so
  // there is never a frame showing neither. A cancelled or abandoned flight
  // brings the record back.
  const flightNumber = flight?.session.sessionNumber ?? null;
  const hiddenWith = flight?.mode === "reduced" ? null : flightNumber;
  useLayoutEffect(() => {
    if (hiddenWith === null) return;
    const handle = handleRef.current;
    handle?.setRecordHidden(hiddenWith, true);
    return () => handle?.setRecordHidden(hiddenWith, false);
  }, [hiddenWith]);

  // The lifecycle gave up on flight `id` (its route never changed). Only that
  // flight is handed back; a newer flight is left alone.
  useEffect(() => {
    abandonRef.current = (id) => {
      clearArrival();
      setFlight((f) => (f?.id === id ? null : f));
    };
  }, []);

  // The navigation to the deck has started: the session now counts as opened,
  // and a route that never changes hands the crate back after a while.
  const navigationStarted = useCallback(
    (sessionNumber: number, id: number) => {
      try {
        markOpened(window.localStorage, sessionNumber);
      } catch {
        // storage unavailable: the ritual just plays again next time
      }
      getLifecycle().navigationStarted(id);
    },
    [getLifecycle],
  );

  // Esc in the gatefold: the sleeve is back in the crate. Unhide the record
  // (the layout effect cleanup), keep it pulled up and hand focus back to the
  // crate. A cancelled ritual does not count as opened.
  const cancelRitual = useCallback(
    (id: number) => {
      if (!getLifecycle().end(id)) return;
      clearArrival();
      setFlight((f) => (f?.id === id ? null : f));
      canvasRef.current?.focus({ preventScroll: true });
    },
    [getLifecycle],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let disposed = false;
    let handle: { dispose: () => void } | undefined;
    let failedOnce = false;
    const fail = (reason: string) => {
      if (disposed || failedOnce) return;
      failedOnce = true;
      fallbackRef.current(reason);
    };
    // Read in the effect, never during render (SSR has no matchMedia).
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    (async () => {
      try {
        const { createCrateScene } = await import("./crate-scene");
        if (disposed) return;
        const created = createCrateScene({
          canvas,
          container,
          crates: model.crates,
          sessions: model.sleeves,
          reducedMotion,
          onOpen: (n) => openRef.current(n),
          occluders: () => readPulledInsets(container),
          onChange: (state) => {
            if (disposed) return;
            setSel(state);
            if (state.pulled) {
              const item = model.crates[state.crate]?.items[state.item];
              if (item?.kind === "record") setPanelNumber(item.sessionNumber);
            }
          },
          onFail: (reason) => fail(reason),
          onReady: () => {
            if (!disposed) setReady(true);
          },
        });
        if (disposed) {
          // Unmounted while the scene was being built (StrictMode, fast navigation).
          created.dispose();
          return;
        }
        handle = created;
        handleRef.current = created;
      } catch {
        // Chunk-load error or a failure while building the scene.
        fail("chunk");
      }
    })();

    return () => {
      disposed = true;
      handle?.dispose();
      handle = undefined;
      handleRef.current = null;
    };
  }, [model]);

  return (
    // The canvas fills this clipping frame, so the frame draws the canvas's focus outline (UI-SPEC focus rule).
    <div
      ref={containerRef}
      className="relative mt-8 overflow-hidden border-2 border-foreground bg-[radial-gradient(ellipse_at_50%_30%,var(--card),var(--background))] has-[canvas:focus-visible]:outline-solid has-[canvas:focus-visible]:outline-2 has-[canvas:focus-visible]:outline-offset-2 has-[canvas:focus-visible]:outline-ring"
      style={{ height: "min(72vh, calc(100svh - 220px))" }}
    >
      <CrateChrome
        crates={model.crates}
        sessions={model.infos}
        state={sel}
        onPrevCrate={() => handleRef.current?.setCrate(sel.crate - 1)}
        onNextCrate={() => handleRef.current?.setCrate(sel.crate + 1)}
        onJumpYear={(year) => handleRef.current?.jumpToYear(year)}
        onLatest={() => handleRef.current?.toLatest()}
      />
      {/* biome-ignore lint/a11y/noInteractiveElementToNoninteractiveRole: UI-SPEC gives the focusable canvas role="group" with a label; CrateChrome holds the live region */}
      {/* biome-ignore lint/a11y/useSemanticElements: a <fieldset> cannot host a WebGL canvas */}
      <canvas
        ref={canvasRef}
        tabIndex={0}
        role="group"
        aria-label="Record crates"
        className="block h-full w-full cursor-grab touch-none"
      />
      {!ready && (
        <p className="pointer-events-none absolute inset-0 grid place-items-center font-mono text-xs text-muted-foreground">
          Pulling records…
        </p>
      )}
      <TracklistPanel
        session={
          panelNumber === null ? null : (model.sleeves.get(panelNumber) ?? null)
        }
        open={sel.pulled}
        onOpen={openRecord}
        onPutBack={() => handleRef.current?.putBack()}
      />
      {flight &&
        (flight.mode === "ritual" && flight.liner ? (
          <Gatefold
            session={flight.session}
            liner={flight.liner}
            fromRect={flight.fromRect}
            onCancel={() => cancelRitual(flight.id)}
            onContinue={() =>
              navigationStarted(flight.session.sessionNumber, flight.id)
            }
          />
        ) : (
          <FlightOverlay
            session={flight.session}
            fromRect={flight.fromRect}
            mode={flight.mode}
            sleeveRect={flight.sleeveRect}
            onNavigate={() =>
              navigationStarted(flight.session.sessionNumber, flight.id)
            }
          />
        ))}
    </div>
  );
}
