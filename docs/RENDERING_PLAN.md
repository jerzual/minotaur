# Rendering plan: hand-drawn ink dungeon

Goal: render seeded, procedurally generated roguelike levels as **isometric ink-pen dioramas**:
black linework, stippling, grey wash on white paper, with red as the only accent.

Related: [UI_PLAN.md](UI_PLAN.md) builds the interface as a separate component library that does not depend on this pipeline.
Next: [GAMEPLAY_PLAN.md](GAMEPLAY_PLAN.md) starts once this plan is done.

Stack decisions:

- **R3F** (`@react-three/fiber` v9) owns the canvas and the scene graph. React already runs the UI.
- **TSL from day one**: `WebGPURenderer` (`three/webgpu`) plus node materials and a `RenderPipeline` (`three/tsl`).
  The renderer falls back to its WebGL2 backend automatically when WebGPU is missing, so mobile still works.
  Note: in r187 `PostProcessing` is deprecated. Use `RenderPipeline`.
- **leva** for live tuning.

---

## 1. Visual target as rendering rules

| Trait of the target style                                     | Implementation                                                              |
| ------------------------------------------------------------- | --------------------------------------------------------------------------- |
| True isometric, no perspective                                | `OrthographicCamera`, yaw 45° + k·90°, pitch ≈35.26°, pan snapped to pixels |
| Rooms as floating slabs: thick stone base, uneven rock bottom | Mesher pushes islands down by a set depth and adds noise to the bottom ring |
| Cutaway: walls between the camera and the player are lowered  | Render-time clip of the player's room walls facing the camera (Phase 6)     |
| Heavy black outer silhouette, thin interior lines             | Post pass: silhouette edges dilated about 3×, interior edges about 1px      |
| Uneven flagstones, brick courses, cracks                      | Procedural ink in the surface node material, varied by a per-tile hash      |
| Stippling, denser in shadow                                   | Blue-noise threshold driven by tone, anchored to the world                  |
| Grey wash: 3–4 flat values, darker corners                    | Quantized light × baked vertex AO × low-frequency blotch noise              |
| Several heights: stairs, pits, bridges, pillars               | **Generator needs elevation** (Phase 1)                                     |
| White paper                                                   | Background node in the composite                                            |
| Red accent only (README rule)                                 | Separate accent channel in the MRT, left untouched by the grey wash         |

## 2. Current state (gap analysis)

- React root (`src/main.tsx` → `App`) with an R3F `<Canvas>` (`render/Scene.tsx`) running `WebGPURenderer`
  (WebGL2 fallback verified), `flat` (no tone mapping), iso ortho camera zoomed to fit the level.
- Mesher (`render/LevelMesher.ts`, pure): one closed `BufferGeometry` per island (room or corridor run),
  with `faceType`, `tileUV`, `tileHash`, `ao` and `objectId` attributes, independent of the view (all walls full height).
- Surface material (`render/materials/inkSurface.ts`): tone as colour, plus `ink`, `id`, `accent` through its `mrtNode`.
- Ink composite (`render/pipeline/inkPipeline.ts`): edges, silhouette, wobble, stipple, wash and paper (Milestone B).
  leva `ink.*` tunes it live; `render.view` shows a single channel (tone, ink, edges, stipple, normal, id),
  `render.zoom` inspects close up. Stipple uses blue noise generated in code (`render/textures/blueNoise.ts`).
- Game screens (`src/screens/`, see UI_PLAN) pick the seed; dev-only 2D debug maps per level (`ui/DebugMap.tsx`
  wrapping `world/Renderer.ts`); clicking a map shows that level in 3D. A dungeon is generated on load.
- Generator (`world/LevelBuilder.ts`): hand-authored room templates in any of 8 orientations, placed with the seeded RNG,
  connected by a minimum spanning tree plus random loops, flat A* corridors kept one tile away from room walls.
- Level model: row-major `Tile[]` of plain data (`kind`, `height`, `facing`, `props`, `roomId`), see `model/Tile.ts`.
- Tests: template validation and reachability, generator properties over several seeds, ASCII snapshots,
  mesher shells (closed and outward-facing, checked with the divergence-theorem volume), tile heights, AO, fog filter,
  blue noise (permutation, determinism, no touching points at low density, even density per window).
- `pnpm typecheck` is clean and runs in CI.

---

## 3. Phases

### Phase 0: Foundation

- Mount a React root. `Scene.tsx` hosts an R3F `<Canvas>` with an async WebGPU `gl` factory:
  ```tsx
  import * as THREE from 'three/webgpu';
  extend(THREE as any);
  <Canvas
  	orthographic
  	gl={async (props) => {
  		const r = new THREE.WebGPURenderer(props as any);
  		await r.init();
  		return r;
  	}}
  />;
  ```
  Add a `ThreeElements` type augmentation so node materials are typed in JSX.
- Retire the vanilla `Minotaur.ts` DOM wiring and move it into React (menu, seed input).
  Keep the 2D `Renderer` as a debug minimap component.
- Make the generator synchronous and deterministic (EasyStar `enableSync()`, doors keep `isPlaced`).
- **Seed snapshot tests**: a known seed gives a known ASCII dump. Vitest/jsdom can't run WebGPU,
  so all generation and meshing must be pure, testable functions.

### Phase 1: Generator 2.0 (elevation and semantics)

- Tile model (`model/Tile.ts`): plain data in a row-major array, `index = y * width + x`.
  ```ts
  interface Tile {
  	kind: TileKind; // Rock, Floor, Wall, Door, Pit, Stairs, Bridge, Pillar
  	height: number; // steps: room floor 0, raised 1, pit -1
  	facing?: Direction; // uphill direction of stairs
  	props: Prop[]; // Torch, Barrel, Crate, Chest, Brazier, Spikes, Rubble
  	roomId?: number; // undefined for corridors and rock
  }
  ```
- **Hand-authored rooms** (`world/rooms/templates.ts`): ASCII layout plus a props overlay, legend in
  `world/rooms/RoomTemplate.ts`. The parser rejects broken templates (open outline, door on a corner,
  torch off a wall or on a corner). Nothing in a template depends on the view, so each placement picks one of
  the 8 orientations (4 quarter turns, mirrored or not); stairs turn with the room.
- Room floors are all at height 0. Height changes (raised floors, pits, stairs) happen inside templates only.
- Door candidates (`+`) become doors only when a corridor uses them; the others stay walls.
- Corridors: rooms are connected by a minimum spanning tree over room centers plus a few random loops.
  A* corridors are flat, avoid the tiles next to room walls (except right outside a door),
  prefer reusing existing corridors and avoid running alongside them. Rubble is scattered on corridors.

### Phase 2: Mesher (`render/LevelMesher.ts`, a pure function)

- Level → one `BufferGeometry` per island (room, or 4-connected run of corridor). Emit only exposed faces.
- Each tile is a stack of solid spans (floor column, bridge plank over the pit floor, door lintel); stairs are
  `stairSteps` boxes. A vertical face is emitted where a span isn't covered by the neighbour's spans in the same island,
  so every island is a closed shell. Sizes live in `DEFAULT_DIMENSIONS`.
- Fog of war: `meshLevel(level, { isRevealed })` skips islands, which produces the islands-on-paper look for free.
- Vertex attributes read in TSL through `attribute('…')`:
  - `faceType`: top, side, inner wall (wall faces above floor level) or base (`FaceType`)
  - `tileUV`: 0–1 inside each tile on tops; on vertical faces u runs along the edge and v is world height,
    so brick courses line up across tiles
  - `tileHash`: per-tile random value for variety
  - `ao`: baked from neighbour occupancy (voxel AO on tops, dark joint where a face rises from a floor)
  - `objectId`: island id + 1 (0 is the background), for edge detection between islands and props
- No cutaway in the mesher: every wall is full height and every door has a lintel, so the same geometry
  serves all four view orientations. Lowering walls is done at render time (Phase 6).
- Base: every column goes down to `baseDepth`, plus a seeded per-corner wobble.
- **Milestone A:** grey toon-shaded dioramas under the iso camera.

### Phase 3: Surface node material (`render/materials/inkSurface.ts`)

A `MeshBasicNodeMaterial` (lighting done by hand for full control) whose output goes into an MRT:

```ts
scenePass.setMRT(
	mrt({
		output, // tone (grey wash value)
		normal: normalView,
		ink: inkMaskNode, // procedural lines: flagstones, bricks, cracks, pebbles
		id: objectIdNode,
		accent: accentNode, // red mask
	}),
);
```

- Tone, in display space (0 black, 1 paper) so the composite can threshold it directly:
  4 bands of `dot(N, L)` × `ao` × low-frequency wash noise, darker below floor level. Tops light, sides mid, pits dark.
- Ink mask, all lines antialiased with a constant pixel width (distance / `fwidth`):
  - tops: flagstones, two rows of one or two stones per tile, shifted by `tileHash`, plus the tile outline;
  - inner walls: running-bond bricks, courses on world height so they line up across tiles;
  - slab sides: broken, noise-warped rock strata;
  - sparse thin cracks on tops and walls (zero crossings of `mx_noise_float`, gated by a coarser noise).
- Patterns fade out when their lines get closer than a few pixels (zoomed out), instead of turning to noise.
- Pass MRT defaults (`ink`, `id`, `accent` = 0) cover meshes without their own `mrtNode`; `id` 0 is the background.

### Phase 4: Composite (`render/pipeline/inkPipeline.ts`, `RenderPipeline`)

Built as one TSL node graph over the MRT textures and the depth buffer. All sizes are CSS pixels × device pixel ratio;
the "sheet" coordinate (screen pixels minus the projected world origin, snapped to whole pixels) anchors
stipple, wobble and grid to the world.

1. **Edges**: id, normal and depth breaks with the right and lower neighbours → 1-line-wide interior lines.
2. **Silhouette**: 16 id samples on two rings; any sample on the other side of the island outline inks the pixel.
   Default width 3.5px, straddling the outline. This is the signature heavy outline.
3. **Wobble**: every scene sample is displaced by low-frequency noise on the sheet. `boil` re-seeds it ~8 times per second.
4. **Stipple**: a world-locked grid of round dots; a cell is inked when its blue-noise rank is below darkness × density.
   The 64×64 void-and-cluster texture is generated once at startup (~90 ms).
   Cheap and stable because the camera is orthographic; rotation only happens in 90° steps (Phase 6).
5. **Wash**: `mix(1, tone, wash)` × low-frequency blotches, darker where the tone jumps (marker pooling).
6. **Paper**: pure white background, per-pixel grain on the surfaces only.
   `final = mix(mix(paper × wash, ink, inkAmount), red, accent)`, inkAmount being the max of the ink mask, edges,
   silhouette and stipple. Output skips the sRGB transform: every channel is already in display space.

R3F hands over rendering through `useFrame(() => ink.render(), 1)`, which also updates the per-frame uniforms.

- **Milestone B:** the generated level looks inked.

### Phase 5: Props, player, accent

- Low-poly props (primitives first, glTF later). They go through the same MRT, so they get outlined for free.
- Player and monsters: simple silhouettes, readable at a small size.
- Red only for health, blood and torch flames.

### Phase 6: Rotating view and dynamic cutaway

The view turns by 90° on player actions, so nothing below the renderer may assume which side is the back.

- **Camera**: yaw = 45° + k·90°, k changed by player actions (keys, buttons, maybe auto-turn on entering a room),
  short eased tween, pixel snapping restored once it settles. `IsoCamera` exposes the current orientation k.
- **Cutaway at render time**, only for the room the player is in (other rooms keep full walls):
  - uniforms: current room bounds and objectId, camera-facing directions (the two wall sides nearest the camera);
  - in the surface material, wall fragments (`InnerWall`, wall tops) of that room on the camera-facing sides
    above a stub height are discarded; corridors and other islands are untouched;
  - cap the cut: draw back faces as flat ink/wash (or a cap pass) so lowered walls read as solid, not hollow;
  - animate the stub height on room change and during rotation instead of popping.
- **Props are view-agnostic**: the level only says which tile holds a prop. Wall-mounted props (torches) are placed
  at render time on the wall face pointing into the room, and lowered/hidden with their wall when it's cut away.
- **Stipple and wobble**: re-anchor per orientation and hide the switch during the tween (fade, or freeze the last frame),
  so dots don't swim.
- Tests: the mesher and the generator stay view-independent (geometry identical for any k); a pure helper computes
  the camera-facing sides and cut walls for a given room and k.

### Phase 7: Polish

- Scale line width by `devicePixelRatio`. Check the WebGL2 fallback path and performance on mobile.
- Visual regression: screenshots of fixed seeds through Chrome DevTools.

---

## 4. Proposed layout

```
src/scripts/render/
  IsoCamera.tsx           ortho camera, 90° rotation steps, pixel-snapped pan
  cutaway.ts              camera-facing sides and cut walls for a room and orientation (pure)
  LevelMesher.ts          Level → geometries (pure, unit-tested)
  PropFactory.ts
  materials/inkSurface.ts TSL node material
  pipeline/inkPipeline.ts RenderPipeline + composite Fn
  textures/blueNoise.ts   void-and-cluster blue noise (pure, unit-tested)
```

---

## 5. Style vs source

**Style is free to use. The specific drawings are not.**

- **Style** (the plan targets this): isometric cutaway dioramas, heavy outer outline, stippling, grey wash,
  floating slabs, generic dungeon motifs (barrels, arched doors, chests, spiked logs). These are techniques and
  conventions, not ownable expression. The shaders and generator recreate them from scratch.
- **Source** (avoid): the actual drawings by ways.unseen. Concretely:
  - don't use their images as textures, decals or training input for the renderer;
  - don't trace their linework into sprites or SVGs;
  - don't hard-code a 1:1 copy of a specific composition (for example, the exact tower-with-chest room layout).
- Credit ways.unseen and link to their posts (README); don't redistribute their images.
- Your own drawings are fine to use directly.
