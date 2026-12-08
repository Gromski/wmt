# Crate Browsing (3D)

## Design Decisions
- **The sessions index is a record shop crate dig** (002 winner: *3D crate*, refined in 003).
  three.js earns its place here because the act of flicking through records is the point.
- **Three crates, two years each:** 2021–22, 2023–24, 2025–26.
  - Crates stand side by side, close together (2.85 units apart for 2.58-wide crates), left to right in
    date order.
  - Each crate's front board has its years stencilled on, e.g. "2023 – 24".
  - The camera eases sideways to the active crate, so the neighbouring crates stay visible.
  - A future 2027 would need a fourth crate, or the year grouping recalculated from the data.
- **Year dividers like a real shop.** A divider card stands before each year's section:
  - it is slightly wider than the sleeves;
  - a tab in the year colour, showing the year in Archivo 900, sticks up above the records, alternating
    left and right;
  - the face of the card shows the year in large outlined type, "N SESSIONS" and the catalogue range.
- **Newest first.** Within a crate the newest year comes first, and within a year the newest session.
  The page opens on the latest session (crate 3, item 1, just behind the 2026 divider).
- **Flicking.**
  - Records are thin boxes on pivots at their bottom edge.
  - Items before the selection lean forward (≈0.95 rad). The selection leans slightly forward (0.18).
    Items behind lean back (−0.12).
  - Everything eases toward its target at 0.14–0.2 per frame.
- **Pull up, not out.** Selecting the current record lifts it **straight up** out of the crate, square
  to the camera (y +1.9, z +0.25, cancelling the pivot tilt). The camera tilts up with it. Sliding it
  out to the side was rejected.
  - The tracklist panel slides in from the right.
- **Controls.**
  - ↑/↓, scroll or vertical drag flick through the crate. ←/→, horizontal scroll or swipe, or the arrow
    buttons, change crate.
  - Year chips (grouped by crate) jump to a divider. A "Latest" chip returns to session 33.
  - Clicking a record selects it; clicking the selected record pulls it up; clicking another crate moves
    to it.
  - Enter pulls the record up (on a divider, it steps into that year). Esc puts it back.
- **Info card.** A printed panel at the bottom left shows the catalogue number, date, position in the
  crate, title and pick-order squares. On a divider it shows the year, the number of sessions and the
  first few titles.
- **Lighting.** A warm spotlight follows the active crate. Hemisphere fill. Wood textures drawn on
  canvas. A shadow-only floor plane.

## Three.js Patterns
```js
renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true;
camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 100);      // fov 48 under 600px wide
// per frame
camX += (crates[active].x - camX) * 0.09;
camera.position.set(camX, 3.9 + pullT * 0.5, 8.2);
camera.lookAt(camX, 0.7 + pullT * 1.0, -1.0);
lamp.position.x += (crates[active].x + 2.2 - lamp.position.x) * 0.09;

// Item k in a crate: pivot at z = 0.15 - k * 0.11, mesh (2.2 × 2.2 × 0.035) at y = 1.1
const d = crate.cursor - k;                       // > 0: flicked past
const tilt = d > 0.5 ? 0.95 + Math.min(d, 3) * 0.04
           : d > -0.5 ? 0.18 + (d + 0.5) * 0.3
           : -0.12 + Math.max(d, -4) * 0.015;
pivot.rotation.x = THREE.MathUtils.lerp(pivot.rotation.x, tilt, 0.2);
// Pull up (selected record only)
mesh.position.y = 1.1 + lift * 1.9; mesh.position.z = lift * 0.25; mesh.rotation.x = -lift * pivot.rotation.x;

// Sleeve materials: [edge, edge, edge, edge, front (CanvasTexture), back]  (BoxGeometry +z = index 4)
// Divider: body Box(2.36, 2.05, 0.02) + tab Box(0.82, 0.42, 0.02) at y 2.25, x ±0.62, tab texture on both faces
// Picking: Raycaster against record meshes + divider body/tab, userData { ci, k }
```
- Load three.js 0.180 (`three` npm in the app). Build the scene only when the view mounts, dispose
  textures on unmount, and use `setAnimationLoop`.
- Repaint sleeve textures (`tex.needsUpdate = true`) when artwork or fonts finish loading.

## HTML Structures
```html
<div class="crate-wrap">                          <!-- relative, 2px ink border, radial paper gradient -->
  <canvas id="crate-canvas"></canvas>             <!-- cursor: grab; touch-action: none -->
  <div class="crate-nav">                         <!-- year chips grouped per crate, Latest, ← → -->
  <div class="crate-info">                        <!-- printed panel, bottom-left, 6px offset shadow -->
  <div class="crate-pull">                        <!-- tracklist panel, right, translateX(120%) → 0 -->
</div>
```

## What to Avoid
- **One long crate of all 33.** It was too deep to dig through, and the years gave no structure.
- **Pulling the record out to the side,** rotated. Straight up reads better and keeps the crates in view.
- **Starting at the back of a chronological crate.** Every record in front lies flat over the crate front.
- **Losing flat fallbacks.** 002's sleeve wall (A) and Discogs-style table (C) lost as the *primary*
  browse view, but search across songs, artists and genres and a sortable list are still worth offering
  as secondary or accessible views. Keyboard controls and reduced-motion handling are required.
- Arrow mapping in 002 was confusing (← went newer). Use ↑/↓ for depth and ←/→ for crates.

## Origin
Synthesized from sketches: 002 (3D crate), 003 (three crates, dividers, pull-up)
Source files available in: sources/002-browse-sessions/, sources/003-crate-dig/
