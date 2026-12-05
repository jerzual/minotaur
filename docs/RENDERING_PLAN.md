# Rendering plan: hand-drawn ink dungeon

Goal: render seeded, procedurally generated roguelike levels as **isometric ink-pen dioramas**:
black linework, stippling, grey wash on white paper, with red as the only accent.

Follow-up: [UI_PLAN.md](UI_PLAN.md) restyles the interface to match, once this plan is done.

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
| True isometric, no perspective                                | `OrthographicCamera`, yaw 45°, pitch ≈35.26°, pan snapped to whole pixels   |
| Rooms as floating slabs: thick stone base, uneven rock bottom | Mesher pushes islands down by a set depth and adds noise to the bottom ring |
| Cutaway: only the two back walls are drawn                    | Mesher leaves out walls facing the camera                                   |
| Heavy black outer silhouette, thin interior lines             | Post pass: silhouette edges dilated about 3×, interior edges about 1px      |
| Uneven flagstones, brick courses, cracks                      | Procedural ink in the surface node material, varied by a per-tile hash      |
| Stippling, denser in shadow                                   | Blue-noise threshold driven by tone, anchored to the world                  |
| Grey wash: 3–4 flat values, darker corners                    | Quantized light × baked vertex AO × low-frequency blotch noise              |
| Several heights: stairs, pits, bridges, pillars               | **Generator needs elevation** (Phase 1)                                     |
| Paper with dot grid                                           | Background node in the composite                                            |
| Red accent only (README rule)                                 | Separate accent channel in the MRT, left untouched by the grey wash         |

## 2. Current state (gap analysis)

- React root (`src/main.tsx` → `App`) with an R3F `<Canvas>` (`render/Scene.tsx`) running `WebGPURenderer`
  (WebGL2 fallback verified), `flat` (no tone mapping), iso ortho camera and a TSL smoke-test cube.
- Seed form (`ui/SeedForm.tsx`) and 2D debug maps per level (`ui/DebugMap.tsx` wrapping `world/Renderer.ts`).
- Generator (`world/LevelBuilder.ts`): hand-authored room templates placed with the seeded RNG,
  connected by a minimum spanning tree plus random loops, flat A* corridors.
- Level model: row-major `Tile[]` of plain data (`kind`, `height`, `facing`, `props`, `roomId`), see `model/Tile.ts`.
- Tests: template validation and reachability, generator properties over several seeds, ASCII snapshots.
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
  torch off the back walls). Templates may be transposed for variety: north and west swap, so back walls stay back.
- Room floors are all at height 0. Height changes (raised floors, pits, stairs) happen inside templates only.
- Door candidates (`+`) become doors only when a corridor uses them; the others stay walls.
- Corridors: rooms are connected by a minimum spanning tree over room centers plus a few random loops.
  A* corridors are flat and prefer reusing existing corridors. Rubble is scattered on corridors.

### Phase 2: Mesher (`render/LevelMesher.ts`, a pure function)

- Level → one `BufferGeometry` per island (room or corridor). Emit only exposed faces.
- Fog of war: unrevealed rooms aren't meshed at all, which produces the islands-on-paper look for free.
- Vertex attributes read in TSL through `attribute('…')`:
  - `faceType`: top, side, inner wall or base
  - `tileUV`: 0–1 inside each tile, used for procedural flagstones and bricks
  - `tileHash`: per-tile random value for variety
  - `ao`: baked from neighbour occupancy (dark wall/floor joints with no SSAO)
  - `objectId`: for edge detection between islands and props
- Cutaway: only north and west walls for the default view. Rebuild on 90° camera rotation if that gets added.
- Base: extrude down N units and wobble the bottom ring with noise.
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

- Tone: `quantize(dot(N, L), 4) * ao * washNoise`. Tops are light, sides mid, pits dark.
- Ink mask: jittered offset grid per tile from `tileUV`/`tileHash`, brick courses on `side`,
  sparse cracks via `mx_noise_float` thresholds.

### Phase 4: Composite (`render/pipeline/inkPipeline.ts`, `RenderPipeline`)

Built as a TSL `Fn` graph:

1. **Edges**: depth, normal and id breaks → 1px interior lines.
2. **Silhouette**: where an object meets the background, dilated to about 3px. This is the signature heavy outline.
3. **Wobble**: offset sample UVs with low-frequency noise. Optional ~8fps "boil" behind a leva toggle.
4. **Stipple**: blue-noise texture compared against tone. Screen-space, offset by the projected world origin,
   so dots stay locked to the world while panning. Cheap and stable because the camera is orthographic and doesn't rotate.
5. **Wash**: blotch noise and edge darkening where tone changes (marker pooling).
6. **Paper**: off-white, dot grid, grain. `final = min(paper * wash, ink)`, with the accent channel adding red.

Run it from R3F with `useFrame((state) => pipeline.render(), 1)`, which takes over rendering.

- **Milestone B:** the generated level looks inked.

### Phase 5: Props, player, accent

- Low-poly props (primitives first, glTF later). They go through the same MRT, so they get outlined for free.
- Player and monsters: simple silhouettes, readable at a small size.
- Red only for health, blood and torch flames.

### Phase 6: Polish

- Scale line width by `devicePixelRatio`. Check the WebGL2 fallback path and performance on mobile.
- Visual regression: screenshots of fixed seeds through Chrome DevTools.

---

## 4. Proposed layout

```
src/scripts/render/
  IsoCamera.tsx           ortho camera, pixel-snapped pan
  LevelMesher.ts          Level → geometries (pure, unit-tested)
  PropFactory.ts
  materials/inkSurface.ts TSL node material
  pipeline/inkPipeline.ts RenderPipeline + composite Fn
  tsl/noise.ts            wobble/blotch helpers
  textures/bluenoise.png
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
