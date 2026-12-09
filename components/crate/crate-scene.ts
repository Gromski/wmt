// crate-scene.ts — the ONLY module that imports three.js (D-17, D-20). It is
// reached solely through a dynamic import() in CrateView, so no other route
// ships three. Builds the crates, dividers and record sleeves, drives the
// per-frame lean/ease, takes arrow-key input and tears everything down without
// leaking a WebGL context (T-05-12).

import {
  ACESFilmicToneMapping,
  BoxGeometry,
  type BufferGeometry,
  CanvasTexture,
  Group,
  HemisphereLight,
  type Material,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Raycaster,
  Scene,
  ShadowMaterial,
  SpotLight,
  SRGBColorSpace,
  type Texture,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";

import {
  fontFamily,
  getSleeve,
  sleeveFontsReady,
  subscribeSleeve,
} from "@/components/sleeve/sleeve-cache";
import {
  CAMERA,
  easeFraming,
  type FrameInsets,
  type Framing,
  fovFor,
  GAP,
  IDENTITY_FRAMING,
  LIFT,
  lean,
  PIVOT,
  pullFraming,
  SLEEVE,
} from "@/lib/crate-framing";
import { type Crate, latestPosition } from "@/lib/crates";
import { createDisposer, type Disposer } from "@/lib/disposer";
import type { SleeveSession } from "@/lib/sleeve-layout";
import { catalogueNumber } from "@/lib/sleeve-title";
import { yearColors } from "@/lib/year-colors";

export type CrateSceneState = {
  crate: number;
  item: number;
  pulled: boolean;
};

/** A rectangle in client (viewport) pixels. */
export type ScreenRect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export type CrateSceneHandle = {
  /** Flick the active crate: +1 goes deeper (older), -1 comes back. */
  next(dir: 1 | -1): void;
  /** Move to another crate (clamped). */
  setCrate(index: number): void;
  /** Jump to a year's divider (any crate); unknown years do nothing. */
  jumpToYear(year: number): void;
  /** Return to the newest crate and its newest record. */
  toLatest(): void;
  /** Lift the selected record straight up out of its crate (records only). */
  pull(): void;
  /** Lower a pulled-up record back into the crate. */
  putBack(): void;
  /**
   * Where a record's front face is on screen right now (client pixels), for the
   * 3D-to-DOM hand-off of the crate-to-deck transition. Null when the record is
   * unknown or the scene is gone.
   */
  sleeveRect(sessionNumber: number): ScreenRect | null;
  /** Hide or show a record's mesh (the DOM sleeve stands in for it in flight). */
  setRecordHidden(sessionNumber: number, hidden: boolean): void;
  /** Idempotent: safe to call twice (StrictMode) and after a failed start. */
  dispose(): void;
};

export type CrateSceneOptions = {
  canvas: HTMLCanvasElement;
  container: HTMLElement;
  crates: Crate[];
  sessions: Map<number, SleeveSession>;
  reducedMotion: boolean;
  onChange: (state: CrateSceneState) => void;
  onFail: (reason: "webgl" | "context") => void;
  /** Called once, after the first frame has rendered. */
  onReady?: () => void;
  /** Enter on a record that is already pulled up: open it on the deck. */
  onOpen?: (sessionNumber: number) => void;
  /**
   * Canvas-relative CSS px that DOM overlays cover while a record is pulled up
   * (the tracklist panel on the right, the crate navigation along the top).
   * Read on resize and on each pull; the pulled record is framed inside what
   * is left (G-05-9).
   */
  occluders?: () => FrameInsets;
};

const CRATE_SPACING = 2.85;
const INK = "#1c1a16";
const PAPER = "#e8e2d4";

const NOOP_HANDLE: CrateSceneHandle = {
  next() {},
  setCrate() {},
  jumpToYear() {},
  toLatest() {},
  pull() {},
  putBack() {},
  sleeveRect() {
    return null;
  },
  setRecordHidden() {},
  dispose() {},
};

type CrateState = {
  x: number;
  cursor: number;
  target: number;
  pivots: Group[];
  /** The record mesh at each slot, null for a divider. */
  records: (Mesh | null)[];
};

function drawText(
  g: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  font: string,
  fill: string,
  align: CanvasTextAlign = "left",
  spacing = "0px",
): void {
  g.font = font;
  g.fillStyle = fill;
  g.textAlign = align;
  g.textBaseline = "alphabetic";
  g.letterSpacing = spacing;
  g.fillText(s, x, y);
  g.letterSpacing = "0px";
}

export function createCrateScene(opts: CrateSceneOptions): CrateSceneHandle {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({
      canvas: opts.canvas,
      antialias: true,
      alpha: true,
    });
  } catch {
    opts.onFail("webgl");
    return NOOP_HANDLE;
  }
  try {
    return buildScene(renderer, opts);
  } catch (error) {
    // A half-built scene must not strand its context: free it, then let
    // CrateView route the failure to the grid.
    renderer.dispose();
    renderer.forceContextLoss();
    throw error;
  }
}

/**
 * One cleanup path for success and failure (WR-02): everything the scene
 * acquires registers with `cleanup`, which handle.dispose() runs on a normal
 * unmount and which runs here when assembly throws part-way (the deliberate
 * missing-year-colour throw, a canvas or WebGL error). The caller then frees
 * the renderer and its context and CrateView falls back to the grid.
 */
function buildScene(
  renderer: WebGLRenderer,
  opts: CrateSceneOptions,
): CrateSceneHandle {
  const cleanup = createDisposer();
  try {
    return assembleScene(renderer, opts, cleanup);
  } catch (error) {
    cleanup.run();
    throw error;
  }
}

function assembleScene(
  renderer: WebGLRenderer,
  opts: CrateSceneOptions,
  cleanup: Disposer,
): CrateSceneHandle {
  const { canvas, container, crates, sessions, reducedMotion } = opts;

  let disposed = false;
  let failed = false;
  let ready = false;

  const geometries = new Set<BufferGeometry>();
  const materials = new Set<Material>();
  const textures = new Set<Texture>();
  const repaints: (() => void)[] = [];

  // Registered first so it runs last: async callbacks (sleeve repaints, the
  // font-ready repaint) check `disposed` and stop touching freed resources.
  cleanup.add(() => {
    disposed = true;
  });
  cleanup.add(() => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    for (const t of textures) t.dispose();
    geometries.clear();
    materials.clear();
    textures.clear();
  });

  const track = {
    geometry<T extends BufferGeometry>(g: T): T {
      geometries.add(g);
      return g;
    },
    material<T extends Material>(m: T): T {
      materials.add(m);
      return m;
    },
    texture<T extends Texture>(t: T): T {
      textures.add(t);
      return t;
    },
  };

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;

  const scene = new Scene();
  const camera = new PerspectiveCamera(34, 1, 0.1, 100);
  const anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());

  // ---- Textures drawn on canvas ------------------------------------------------

  function canvasTexture(
    width: number,
    height: number,
    paint: (g: CanvasRenderingContext2D) => void,
  ): CanvasTexture {
    const c = document.createElement("canvas");
    c.width = width;
    c.height = height;
    const g = c.getContext("2d") as CanvasRenderingContext2D;
    paint(g);
    const tex = track.texture(new CanvasTexture(c));
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = anisotropy;
    // Repainted once the shop fonts are ready, so the first frame never waits.
    repaints.push(() => {
      g.clearRect(0, 0, width, height);
      paint(g);
      tex.needsUpdate = true;
    });
    return tex;
  }

  function woodTexture(light: boolean, label?: string): CanvasTexture {
    return canvasTexture(512, 128, (g) => {
      g.fillStyle = light ? "#c79a62" : "#8a5a2e";
      g.fillRect(0, 0, 512, 128);
      let seed = label ? label.length * 7 : 3;
      const rnd = () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
      };
      for (let i = 0; i < 60; i++) {
        g.strokeStyle = `rgba(60,30,10,${0.05 + rnd() * 0.12})`;
        g.lineWidth = 1 + rnd() * 2;
        g.beginPath();
        const y = rnd() * 128;
        g.moveTo(0, y);
        for (let x = 0; x <= 512; x += 32) {
          g.lineTo(x, y + Math.sin(x / 60 + i) * 3);
        }
        g.stroke();
      }
      if (label) {
        g.globalAlpha = 0.85;
        drawText(
          g,
          label,
          256,
          90,
          `900 64px ${fontFamily("--font-archivo")}, sans-serif`,
          INK,
          "center",
          "4px",
        );
        g.globalAlpha = 1;
      }
    });
  }

  function dividerTabTexture(year: number): CanvasTexture {
    const col = yearColors(year);
    return canvasTexture(256, 128, (g) => {
      g.fillStyle = col.bg;
      g.fillRect(0, 0, 256, 128);
      drawText(
        g,
        String(year),
        128,
        98,
        `900 84px ${fontFamily("--font-archivo")}, sans-serif`,
        col.fg,
        "center",
        "-3px",
      );
    });
  }

  function dividerBodyTexture(
    year: number,
    count: number,
    first: number,
    last: number,
  ): CanvasTexture {
    const col = yearColors(year);
    return canvasTexture(512, 512, (g) => {
      g.fillStyle = PAPER;
      g.fillRect(0, 0, 512, 512);
      g.strokeStyle = "#cfc6b2";
      g.lineWidth = 2;
      for (let y = 30; y < 512; y += 30) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(512, y);
        g.stroke();
      }
      g.lineWidth = 6;
      g.strokeStyle = col.bg;
      g.font = `900 230px ${fontFamily("--font-archivo")}, sans-serif`;
      g.textAlign = "center";
      g.letterSpacing = "-10px";
      g.strokeText(String(year), 256, 300);
      g.letterSpacing = "0px";
      drawText(
        g,
        `${count} ${count === 1 ? "SESSION" : "SESSIONS"}`,
        256,
        370,
        `700 30px ${fontFamily("--font-archivo-narrow")}, sans-serif`,
        INK,
        "center",
        "6px",
      );
      const range =
        first === last
          ? catalogueNumber(first)
          : `${catalogueNumber(first)} – ${String(last).padStart(3, "0")}`;
      drawText(
        g,
        range,
        256,
        412,
        `400 24px ${fontFamily("--font-space-mono")}, monospace`,
        "#6e6556",
        "center",
      );
    });
  }

  // ---- Lights and floor ---------------------------------------------------------

  const cratesCount = crates.length;
  const states: CrateState[] = crates.map((_, ci) => ({
    x: (ci - (cratesCount - 1) / 2) * CRATE_SPACING,
    cursor: 0,
    target: 0,
    pivots: [],
    records: [],
  }));

  const start = latestPosition(crates);
  let active = start.crate;
  if (states[active]) {
    states[active].cursor = states[active].target = start.item;
  }
  let camX = states[active]?.x ?? 0;

  scene.add(new HemisphereLight(0xfff4e0, 0x5a4030, 0.85));
  const lamp = new SpotLight(0xffe2b8, 55, 22, Math.PI / 6, 0.55, 1.4);
  lamp.position.set(camX + 2.2, 6.2, 4);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  cleanup.add(() => lamp.shadow.dispose());
  scene.add(lamp, lamp.target);

  const floor = new Mesh(
    track.geometry(new PlaneGeometry(40, 40)),
    track.material(new ShadowMaterial({ opacity: 0.25 })),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.08;
  floor.receiveShadow = true;
  scene.add(floor);

  // ---- Crates, dividers and records --------------------------------------------

  const wood = track.material(
    new MeshStandardMaterial({ map: woodTexture(true), roughness: 0.8 }),
  );
  const woodDark = track.material(
    new MeshStandardMaterial({ map: woodTexture(false), roughness: 0.85 }),
  );
  const edge = track.material(
    new MeshStandardMaterial({ color: 0xe9dfcc, roughness: 0.9 }),
  );
  const back = track.material(
    new MeshStandardMaterial({ color: 0xd8ccb4, roughness: 0.9 }),
  );
  const plastic = track.material(
    new MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.6 }),
  );

  // Meshes the raycaster may hit: record sleeves and divider bodies/tabs.
  const pickables: Mesh[] = [];

  const recordGeometry = track.geometry(
    new BoxGeometry(SLEEVE.size, SLEEVE.size, SLEEVE.depth),
  );
  const dividerBodyGeometry = track.geometry(new BoxGeometry(2.36, 2.05, 0.02));
  const dividerTabGeometry = track.geometry(new BoxGeometry(0.82, 0.42, 0.02));

  crates.forEach((crate, ci) => {
    const group = new Group();
    group.position.x = states[ci].x;
    const len = crate.items.length * GAP + 0.6;

    const box = (
      w: number,
      h: number,
      d: number,
      material: Material | Material[],
      x: number,
      y: number,
      z: number,
    ) => {
      const b = new Mesh(track.geometry(new BoxGeometry(w, h, d)), material);
      b.position.set(x, y, z);
      b.castShadow = b.receiveShadow = true;
      group.add(b);
    };
    box(2.5, 0.08, len, woodDark, 0, -0.04, -len / 2 + 0.3);
    box(0.08, 0.75, len, wood, -1.25, 0.35, -len / 2 + 0.3);
    box(0.08, 0.75, len, wood, 1.25, 0.35, -len / 2 + 0.3);
    box(2.58, 0.75, 0.08, wood, 0, 0.35, -len + 0.3);
    const labelled = track.material(
      new MeshStandardMaterial({
        map: woodTexture(true, crate.label),
        roughness: 0.8,
      }),
    );
    box(
      2.58,
      0.42,
      0.08,
      [wood, wood, wood, wood, labelled, wood],
      0,
      0.17,
      0.3,
    );

    crate.items.forEach((item, k) => {
      const pivot = new Group();
      pivot.position.set(0, PIVOT.y, PIVOT.z0 - k * GAP);
      if (item.kind === "record") {
        const sleeve = sessions.get(item.sessionNumber);
        let front: Material;
        if (sleeve) {
          const tex = track.texture(new CanvasTexture(getSleeve(sleeve)));
          tex.colorSpace = SRGBColorSpace;
          tex.anisotropy = anisotropy;
          cleanup.add(
            subscribeSleeve(item.sessionNumber, () => {
              if (!disposed) tex.needsUpdate = true;
            }),
          );
          front = track.material(
            new MeshStandardMaterial({ map: tex, roughness: 0.55 }),
          );
        } else {
          front = plastic;
        }
        const mesh = new Mesh(recordGeometry, [
          edge,
          edge,
          edge,
          edge,
          front,
          back,
        ]);
        mesh.position.y = LIFT.restY;
        mesh.castShadow = true;
        mesh.userData = { ci, k };
        pickables.push(mesh);
        states[ci].records[k] = mesh;
        pivot.add(mesh);
      } else {
        const bodyMaterial = track.material(
          new MeshStandardMaterial({
            map: dividerBodyTexture(
              item.year,
              item.count,
              item.first,
              item.last,
            ),
            roughness: 0.6,
          }),
        );
        const tabMaterial = track.material(
          new MeshStandardMaterial({
            map: dividerTabTexture(item.year),
            roughness: 0.5,
          }),
        );
        const body = new Mesh(dividerBodyGeometry, [
          plastic,
          plastic,
          plastic,
          plastic,
          bodyMaterial,
          plastic,
        ]);
        body.position.y = 1.025;
        const tab = new Mesh(dividerTabGeometry, [
          plastic,
          plastic,
          plastic,
          plastic,
          tabMaterial,
          tabMaterial,
        ]);
        tab.position.set(item.year % 2 ? -0.62 : 0.62, 2.05 + 0.2, 0);
        body.castShadow = tab.castShadow = true;
        body.userData = tab.userData = { ci, k };
        pickables.push(body, tab);
        states[ci].records[k] = null;
        pivot.add(body, tab);
      }
      pivot.rotation.x = lean(states[ci].cursor - k);
      states[ci].pivots.push(pivot);
      group.add(pivot);
    });
    scene.add(group);
  });

  // ---- State and input ---------------------------------------------------------

  // The record lifted out of its crate, and how far (0 in the crate, 1 pulled).
  let pulled = false;
  let pullT = 0;
  let lifted: { mesh: Mesh; pivot: Group } | null = null;

  // Pulled-record framing (G-05-9): the camera's projection window moves with
  // pullT toward `framingTarget`, so the lifted sleeve is drawn inside the part
  // of the canvas the tracklist panel and the crate navigation leave free.
  let viewW = 0;
  let viewH = 0;
  let framingTarget: Framing = IDENTITY_FRAMING;
  let appliedFraming: Framing | null = null;

  function readInsets(): FrameInsets {
    try {
      return opts.occluders?.() ?? { top: 0, right: 0, bottom: 0, left: 0 };
    } catch {
      return { top: 0, right: 0, bottom: 0, left: 0 };
    }
  }

  function retarget() {
    framingTarget = pullFraming({
      width: viewW,
      height: viewH,
      item: states[active]?.target ?? 0,
      insets: readInsets(),
    });
  }

  function frameCamera() {
    if (viewW === 0 || viewH === 0) return;
    const f = easeFraming(framingTarget, pullT);
    const last = appliedFraming;
    if (
      last &&
      last.zoom === f.zoom &&
      last.offsetX === f.offsetX &&
      last.offsetY === f.offsetY
    ) {
      return;
    }
    appliedFraming = f;
    camera.zoom = f.zoom;
    camera.setViewOffset(viewW, viewH, f.offsetX, f.offsetY, viewW, viewH);
  }

  const emit = () => {
    if (disposed) return;
    const state = states[active];
    opts.onChange({
      crate: active,
      item: state ? state.target : 0,
      pulled,
    });
  };

  function resetLift(l: { mesh: Mesh }) {
    l.mesh.position.y = LIFT.restY;
    l.mesh.position.z = 0;
    l.mesh.rotation.x = 0;
  }

  /** Move the selection; a change always puts a pulled record back first. */
  function select(crateIndex: number, itemIndex: number) {
    if (disposed || cratesCount === 0) return;
    const ci = Math.max(0, Math.min(cratesCount - 1, crateIndex));
    const max = crates[ci].items.length - 1;
    const k = Math.max(0, Math.min(max, itemIndex));
    if (ci === active && k === states[ci].target) return;
    pulled = false;
    active = ci;
    states[ci].target = k;
    emit();
  }

  /** The record mesh for a session, wherever it sits in the crates. */
  function recordMesh(sessionNumber: number): Mesh | null {
    for (let ci = 0; ci < cratesCount; ci++) {
      const k = crates[ci].items.findIndex(
        (i) => i.kind === "record" && i.sessionNumber === sessionNumber,
      );
      if (k !== -1) return states[ci].records[k];
    }
    return null;
  }

  const handle: CrateSceneHandle = {
    next(dir) {
      const state = states[active];
      if (!state) return;
      select(active, state.target + dir);
    },
    setCrate(index) {
      if (cratesCount === 0) return;
      const n = Math.max(0, Math.min(cratesCount - 1, index));
      select(n, states[n].target);
    },
    jumpToYear(year) {
      for (let ci = 0; ci < cratesCount; ci++) {
        const k = crates[ci].items.findIndex(
          (i) => i.kind === "divider" && i.year === year,
        );
        if (k !== -1) {
          select(ci, k);
          return;
        }
      }
    },
    toLatest() {
      const latest = latestPosition(crates);
      select(latest.crate, latest.item);
    },
    pull() {
      const state = states[active];
      if (disposed || !state) return;
      const item = crates[active].items[state.target];
      const mesh = state.records[state.target];
      if (item?.kind !== "record" || !mesh) return;
      if (pulled && lifted?.mesh === mesh) return;
      if (lifted && lifted.mesh !== mesh) {
        // A different record was still easing down: drop it back at once.
        resetLift(lifted);
        pullT = 0;
      }
      lifted = { mesh, pivot: state.pivots[state.target] };
      pulled = true;
      // Pick up the lifted item, and a nav that wrapped after fonts loaded.
      retarget();
      emit();
    },
    putBack() {
      if (disposed || !pulled) return;
      pulled = false;
      emit();
    },
    sleeveRect(sessionNumber) {
      const mesh = disposed ? null : recordMesh(sessionNumber);
      if (!mesh) return null;
      // Port of sketch 006 sleeveRect(): project the four front-face corners
      // (the face sits half the sleeve depth in front of the mesh centre) into
      // canvas client coordinates and take their bounds. The projection goes
      // through the framed camera, so the crate-to-deck flight starts where the
      // sleeve is actually drawn.
      mesh.updateWorldMatrix(true, false);
      const box = canvas.getBoundingClientRect();
      let minX = Number.POSITIVE_INFINITY;
      let minY = Number.POSITIVE_INFINITY;
      let maxX = Number.NEGATIVE_INFINITY;
      let maxY = Number.NEGATIVE_INFINITY;
      const half = SLEEVE.size / 2;
      for (const [x, y] of [
        [-half, -half],
        [half, -half],
        [half, half],
        [-half, half],
      ]) {
        const p = mesh
          .localToWorld(new Vector3(x, y, SLEEVE.depth / 2))
          .project(camera);
        const px = box.left + ((p.x + 1) / 2) * box.width;
        const py = box.top + ((1 - p.y) / 2) * box.height;
        minX = Math.min(minX, px);
        maxX = Math.max(maxX, px);
        minY = Math.min(minY, py);
        maxY = Math.max(maxY, py);
      }
      return { left: minX, top: minY, width: maxX - minX, height: maxY - minY };
    },
    setRecordHidden(sessionNumber, hidden) {
      const mesh = disposed ? null : recordMesh(sessionNumber);
      if (mesh) mesh.visible = !hidden;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      renderer.setAnimationLoop(null);
      if (drag) releaseCapture(drag.id);
      drag = null;
      // Newest first: listeners and the observer go before GPU resources.
      cleanup.run();
      pickables.length = 0;
      lifted = null;
      renderer.dispose();
      // A context that is already lost cannot be lost again.
      if (!failed) renderer.forceContextLoss();
    },
  };

  function onKeyDown(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        handle.next(1);
        break;
      case "ArrowUp":
        e.preventDefault();
        handle.next(-1);
        break;
      case "ArrowLeft":
        e.preventDefault();
        handle.setCrate(active - 1);
        break;
      case "ArrowRight":
        e.preventDefault();
        handle.setCrate(active + 1);
        break;
      case "Enter":
        e.preventDefault();
        if (pulled && opts.onOpen) openPulled();
        else activate();
        break;
      case "Escape":
        if (pulled) {
          e.preventDefault();
          handle.putBack();
        }
        break;
    }
  }

  /** Enter and a click on the selection: pull a record up, step into a year. */
  function activate() {
    const state = states[active];
    if (!state) return;
    const item = crates[active].items[state.target];
    if (item?.kind === "divider") handle.next(1);
    else handle.pull();
  }

  /** Enter on a record that is already pulled up opens it on the deck. */
  function openPulled() {
    const state = states[active];
    const item = state ? crates[active].items[state.target] : undefined;
    if (item?.kind === "record") opts.onOpen?.(item.sessionNumber);
  }

  const raycaster = new Raycaster();
  const pointer = new Vector2();

  function pick(
    clientX: number,
    clientY: number,
  ): { ci: number; k: number } | null {
    const r = canvas.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return null;
    pointer.set(
      ((clientX - r.left) / r.width) * 2 - 1,
      -((clientY - r.top) / r.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(pickables, false)[0];
    if (!hit) return null;
    const { ci, k } = hit.object.userData as { ci: number; k: number };
    return { ci, k };
  }

  // The wheel flicks records and never scrolls the page: a native, non-passive
  // listener on the canvas only (React's onWheel is passive, RESEARCH Pitfall 6).
  let wheelX = 0;
  let wheelY = 0;
  let lastWheel = 0;

  function onWheel(e: WheelEvent) {
    e.preventDefault();
    if (e.timeStamp - lastWheel > 250) wheelX = wheelY = 0;
    lastWheel = e.timeStamp;
    const unit = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1;
    const dx = e.deltaX * unit;
    const dy = e.deltaY * unit;
    if (Math.abs(dx) > Math.abs(dy)) {
      wheelX += dx;
      if (Math.abs(wheelX) > 120) {
        handle.setCrate(active + (wheelX > 0 ? 1 : -1));
        wheelX = 0;
      }
    } else {
      wheelY += dy;
      if (Math.abs(wheelY) > 60) {
        handle.next(wheelY > 0 ? 1 : -1);
        wheelY = 0;
      }
    }
  }

  // Drag and swipe (mouse, pen and touch): a vertical drag flicks, a
  // horizontal swipe changes crate. Pointer capture keeps the gesture on the
  // canvas, and a drag that moved never also counts as a click.
  let drag: { id: number; x: number; y: number } | null = null;
  let dragMoved = false;

  function releaseCapture(id: number) {
    try {
      if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    } catch {
      // The pointer is already gone.
    }
  }

  function onPointerDown(e: PointerEvent) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    dragMoved = false;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Capture is a nicety; the drag still works without it.
    }
  }

  function onPointerMove(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy)) {
      handle.setCrate(active + (dx < 0 ? 1 : -1));
    } else if (Math.abs(dy) > 28) {
      handle.next(dy < 0 ? 1 : -1);
    } else {
      return;
    }
    drag.x = e.clientX;
    drag.y = e.clientY;
    dragMoved = true;
  }

  function endDrag(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.id) return;
    releaseCapture(drag.id);
    drag = null;
  }

  function onClick(e: MouseEvent) {
    if (dragMoved) {
      dragMoved = false;
      return;
    }
    const hit = pick(e.clientX, e.clientY);
    if (!hit) return;
    if (hit.ci !== active) {
      handle.setCrate(hit.ci);
      return;
    }
    if (hit.k !== states[active].target) {
      select(active, hit.k);
      return;
    }
    if (pulled) handle.putBack();
    else activate();
  }

  function onContextLost(e: Event) {
    e.preventDefault();
    if (disposed || failed) return;
    failed = true;
    opts.onFail("context");
  }

  function resize() {
    if (disposed) return;
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (w === 0 || h === 0) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = fovFor(w);
    camera.updateProjectionMatrix();
    viewW = w;
    viewH = h;
    retarget();
    // A resize never leaves a stale frame: forget what was applied and redo it.
    appliedFraming = null;
    frameCamera();
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  cleanup.add(() => resizeObserver.disconnect());
  const listen = (
    type: string,
    handler: (e: never) => void,
    options?: AddEventListenerOptions,
  ) => {
    const listener = handler as EventListener;
    canvas.addEventListener(type, listener, options);
    cleanup.add(() => canvas.removeEventListener(type, listener));
  };
  listen("keydown", onKeyDown);
  listen("click", onClick);
  listen("wheel", onWheel, { passive: false });
  listen("pointerdown", onPointerDown);
  listen("pointermove", onPointerMove);
  listen("pointerup", endDrag);
  listen("pointercancel", endDrag);
  listen("webglcontextlost", onContextLost);

  // ---- Frame loop --------------------------------------------------------------

  const rate = (r: number) => (reducedMotion ? 1 : r);

  function tick() {
    if (disposed) return;
    const current = states[active];
    if (current) {
      camX += (current.x - camX) * rate(0.09);
      lamp.position.x += (current.x + 2.2 - lamp.position.x) * rate(0.09);
    }
    // The camera tilts up with a pulled record (direct snap under reduced motion).
    pullT += ((pulled ? 1 : 0) - pullT) * rate(0.14);
    if (Math.abs((pulled ? 1 : 0) - pullT) < 0.002) pullT = pulled ? 1 : 0;
    camera.position.set(camX, CAMERA.y + pullT * CAMERA.pullY, CAMERA.z);
    camera.lookAt(camX, CAMERA.lookY + pullT * CAMERA.pullLookY, CAMERA.lookZ);
    frameCamera();
    lamp.target.position.set(lamp.position.x - 2.2, 0, -0.8);

    states.forEach((state) => {
      state.cursor += (state.target - state.cursor) * rate(0.14);
      state.pivots.forEach((pivot, k) => {
        pivot.rotation.x = MathUtils.lerp(
          pivot.rotation.x,
          lean(state.cursor - k),
          rate(0.2),
        );
      });
    });

    if (lifted) {
      const { mesh, pivot } = lifted;
      mesh.position.y = LIFT.restY + pullT * LIFT.liftY;
      mesh.position.z = pullT * LIFT.liftZ;
      mesh.rotation.x = -pullT * pivot.rotation.x;
      if (!pulled && pullT === 0) {
        resetLift(lifted);
        lifted = null;
      }
    }

    renderer.render(scene, camera);
    if (!ready) {
      ready = true;
      opts.onReady?.();
    }
  }

  resize();
  renderer.setAnimationLoop(tick);
  emit();

  // Fonts can land after the first frame: redraw the canvas-drawn textures.
  void sleeveFontsReady().then(() => {
    if (disposed) return;
    for (const repaint of repaints) repaint();
  });

  return handle;
}
