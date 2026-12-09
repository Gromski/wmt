// crate-framing.ts — pure pulled-record framing for the 3D crate (G-05-9). No
// imports: the tests run bare under tsx and three.js stays behind crate-scene's
// dynamic import (D-17). The pose numbers are crate-browsing-3d.md's; the
// scene reads them from here so the model and the render cannot drift apart.

/** Distance between neighbouring records in a crate. */
export const GAP = 0.11;

/** A record sleeve: a square box. */
export const SLEEVE = Object.freeze({ size: 2.2, depth: 0.035 } as const);

/** Pivot k sits at (0, PIVOT.y, PIVOT.z0 - k * GAP). */
export const PIVOT = Object.freeze({ y: 0.02, z0: 0.15 } as const);

/** Mesh-local rest height, and how far a pulled record rises and comes forward. */
export const LIFT = Object.freeze({
  restY: 1.1,
  liftY: 1.9,
  liftZ: 0.25,
} as const);

/** Camera eye and look-at target; the pull adds pullY / pullLookY. */
export const CAMERA = Object.freeze({
  y: 3.9,
  pullY: 0.5,
  z: 8.2,
  lookY: 0.7,
  pullLookY: 1.0,
  lookZ: -1.0,
} as const);

/** Canvases narrower than this are phones: fov 48, and no pulled framing. */
export const PHONE_MAX_WIDTH = 600;

/** Clear space kept between the framed sleeve and the free rect's edges. */
export const FRAME_MARGIN = 8;

/** Record tilt for a record `distance` slots from the cursor (cursor - k). */
export function lean(distance: number): number {
  // distance = cursor - k: > 0 means flicked past (in front of the selection).
  if (distance > 0.5) return 0.95 + Math.min(distance, 3) * 0.04;
  if (distance > -0.5) return 0.18 + (distance + 0.5) * 0.3;
  return -0.12 + Math.max(distance, -4) * 0.015;
}

/** Vertical field of view in degrees for a canvas of this width. */
export function fovFor(width: number): number {
  return width < PHONE_MAX_WIDTH ? 48 : 34;
}

/** Canvas-relative CSS px that DOM overlays cover. */
export type FrameInsets = {
  top: number;
  right: number;
  bottom: number;
  left: number;
};

/** A rectangle in canvas-relative CSS px. */
export type CanvasRect = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

/** An eased camera view: a fit zoom plus a view offset in CSS px. */
export type Framing = {
  zoom: number;
  offsetX: number;
  offsetY: number;
};

export const IDENTITY_FRAMING: Framing = Object.freeze({
  zoom: 1,
  offsetX: 0,
  offsetY: 0,
});

/**
 * Where the unframed camera draws the pulled record's front face once it has
 * settled (pullT 1, camera x = crate x), in canvas CSS px.
 */
export function pulledSleeveRect(
  width: number,
  height: number,
  item: number,
): CanvasRect {
  const eye = [0, CAMERA.y + CAMERA.pullY, CAMERA.z];
  const target = [0, CAMERA.lookY + CAMERA.pullLookY, CAMERA.lookZ];
  // three's lookAt basis, up +y: z = eye - target, x = up x z, y = z x x.
  const zl = Math.hypot(
    eye[0] - target[0],
    eye[1] - target[1],
    eye[2] - target[2],
  );
  const zx = (eye[0] - target[0]) / zl;
  const zy = (eye[1] - target[1]) / zl;
  const zz = (eye[2] - target[2]) / zl;
  // up x z = (zz, 0, -zx); normalised.
  const xl = Math.hypot(zz, zx);
  const bx = zz / xl;
  const bz = -zx / xl;
  // y = z x x.
  const ax = zy * bz;
  const ay = zz * bx - zx * bz;
  const az = -zy * bx;

  const r = lean(0);
  const ly = LIFT.restY + LIFT.liftY;
  const lz = LIFT.liftZ;
  const cy = PIVOT.y + ly * Math.cos(r) - lz * Math.sin(r);
  const cz = PIVOT.z0 - item * GAP + ly * Math.sin(r) + lz * Math.cos(r);

  const tanHalf = Math.tan((fovFor(width) * Math.PI) / 360);
  const aspect = width / height;
  let left = Number.POSITIVE_INFINITY;
  let top = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;
  const half = SLEEVE.size / 2;
  for (const sx of [-half, half]) {
    for (const sy of [-half, half]) {
      const dx = sx - eye[0];
      const dy = cy + sy - eye[1];
      const dz = cz + SLEEVE.depth / 2 - eye[2];
      const xc = dx * bx + dy * 0 + dz * bz;
      const yc = dx * ax + dy * ay + dz * az;
      const zc = dx * zx + dy * zy + dz * zz;
      const ndcX = xc / -zc / (tanHalf * aspect);
      const ndcY = yc / -zc / tanHalf;
      const px = ((ndcX + 1) / 2) * width;
      const py = ((1 - ndcY) / 2) * height;
      left = Math.min(left, px);
      right = Math.max(right, px);
      top = Math.min(top, py);
      bottom = Math.max(bottom, py);
    }
  }
  return { left, top, right, bottom };
}

/** The canvas minus the overlay insets, shrunk by FRAME_MARGIN on every side. */
export function freeRect(
  width: number,
  height: number,
  insets: FrameInsets,
): CanvasRect {
  return {
    left: insets.left + FRAME_MARGIN,
    top: insets.top + FRAME_MARGIN,
    right: width - insets.right - FRAME_MARGIN,
    bottom: height - insets.bottom - FRAME_MARGIN,
  };
}

/**
 * Where a rect lands once the camera is zoomed by `framing.zoom` about the
 * canvas centre and view-offset by (offsetX, offsetY): each edge v becomes
 * c + zoom * (v - c) - offset. This is three's setViewOffset(W, H, ox, oy, W, H)
 * mapping, checked against r187 to 1e-13px.
 */
export function applyFraming(
  rect: CanvasRect,
  width: number,
  height: number,
  framing: Framing,
): CanvasRect {
  const cx = width / 2;
  const cy = height / 2;
  const { zoom, offsetX, offsetY } = framing;
  return {
    left: cx + zoom * (rect.left - cx) - offsetX,
    right: cx + zoom * (rect.right - cx) - offsetX,
    top: cy + zoom * (rect.top - cy) - offsetY,
    bottom: cy + zoom * (rect.bottom - cy) - offsetY,
  };
}

/**
 * The framing that puts the pulled sleeve inside the free rect: centred in the
 * free span, shrunk only if it cannot otherwise fit. Phones, and any degenerate
 * input, get IDENTITY_FRAMING so a missing overlay can never poison the
 * projection matrix (T-05-47).
 */
export function pullFraming(input: {
  width: number;
  height: number;
  item: number;
  insets: FrameInsets;
}): Framing {
  const { width, height, item, insets } = input;
  const numbers = [
    width,
    height,
    item,
    insets.top,
    insets.right,
    insets.bottom,
    insets.left,
  ];
  if (!numbers.every(Number.isFinite)) return IDENTITY_FRAMING;
  if (width < PHONE_MAX_WIDTH || height <= 0) return IDENTITY_FRAMING;
  const free = freeRect(width, height, insets);
  const freeW = free.right - free.left;
  const freeH = free.bottom - free.top;
  if (freeW <= 0 || freeH <= 0) return IDENTITY_FRAMING;

  const base = pulledSleeveRect(width, height, item);
  const baseW = base.right - base.left;
  const baseH = base.bottom - base.top;
  if (!(baseW > 0) || !(baseH > 0)) return IDENTITY_FRAMING;
  const zoom = Math.min(1, freeW / baseW, freeH / baseH);
  if (!(zoom > 0)) return IDENTITY_FRAMING;

  const cx = width / 2;
  const cy = height / 2;
  // Zoomed (not yet offset) sleeve.
  const zLeft = cx + zoom * (base.left - cx);
  const zRight = cx + zoom * (base.right - cx);
  const zTop = cy + zoom * (base.top - cy);
  const zBottom = cy + zoom * (base.bottom - cy);

  const offsetX = (zLeft + zRight) / 2 - (free.left + free.right) / 2;
  // The smallest vertical move that brings the sleeve inside the free band.
  let offsetY = 0;
  if (zTop < free.top) offsetY = zTop - free.top;
  else if (zBottom > free.bottom) offsetY = zBottom - free.bottom;

  const framing = { zoom, offsetX, offsetY };
  return Object.values(framing).every(Number.isFinite)
    ? framing
    : IDENTITY_FRAMING;
}

/** Ease a target framing by t in [0, 1]: exactly the identity at 0. */
export function easeFraming(target: Framing, t: number): Framing {
  return {
    zoom: 1 + t * (target.zoom - 1),
    offsetX: t * target.offsetX,
    offsetY: t * target.offsetY,
  };
}
