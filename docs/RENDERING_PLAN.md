# Rendering plan: hand-drawn ink dungeon

Goal: render seeded, procedurally generated roguelike levels as **isometric ink-pen dioramas**:
black linework, stippling, grey wash on white paper, with red as the only accent.

Stack decisions:

- **R3F** (`@react-three/fiber` v9) owns the canvas and the scene graph. React already runs the UI.
- **TSL from day one**: `WebGPURenderer` (`three/webgpu`) plus node materials and a `RenderPipeline` (`three/tsl`).
  The renderer falls back to its WebGL2 backend automatically when WebGPU is missing, so mobile still works.
  Note: in r187 `PostProcessing` is deprecated. Use `RenderPipeline`.
- **leva** for live tuning. `dat.gui` gets removed.

---

## 1. Visual target as rendering rules

| Trait in the references                                       | Implementation                                                              |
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

- `three`, `@react-three/fiber` and `leva` are installed, but **nothing imports them**.
  The only renderer is `src/scripts/world/Renderer.ts`, a 2D canvas debug view.
- The React views are stubs. `src/index.ts` boots vanilla DOM through `Minotaur.ts`.
- The level model is a flat `Tile[][]` with `isBlock/isWall/isDoor` flags. It has no height, tile kind or props.
- Generator bugs:
  - `LevelBuilder.connectDoors`: EasyStar is async unless `enableSync()` is called,
    so corridors are carved **after** `build()` returns.
  - `placeDoors`: `new Door()` loses `isPlaced`. Doors can also land on corners.
  - `createRooms`: the loop condition calls `rng.random()` on every check.
  - `Minotaur`: `initialize()` runs twice (constructor and `index.ts`), so every listener is doubled.
  - Indexing is mixed: `tiles[x][y]` vs `grid[y][x]`.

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
- Retire the vanilla `Minotaur.ts` DOM wiring and move it into React (`Menu`, seed input).
  Keep the 2D `Renderer` as the debug minimap in `Map.tsx`.
- Fix the generator bugs above.
- **Seed snapshot tests**: a known seed gives a known ASCII dump. Vitest/jsdom can't run WebGPU,
  so all generation and meshing must be pure, testable functions.

### Phase 1: Generator 2.0 (elevation and semantics)

- New tile model:
  ```ts
  enum TileKind {
  	Void,
  	Floor,
  	Wall,
  	Pit,
  	Stairs,
  	Bridge,
  	Pillar,
  }
  interface Tile {
  	x;
  	y;
  	kind: TileKind;
  	height: number;
  	facing?: Direction;
  	props: PropId[];
  	roomId?: number;
  }
  ```
- Each room gets a random base height. Corridors joining different heights get stairs.
  Room templates are picked by RNG: sunken floor with bridges, central pillar or tower, raised dais, spike trap, cage pit.
- Props placed with the seeded RNG by room template: doors with arches, wall torches (back walls only),
  barrels, crates, chests, braziers, rubble.
- Fog of war: unrevealed rooms aren't drawn at all, which produces the islands-on-paper look for free.
- Consider `rot-js` (already installed) for the Digger/Uniform generators instead of hand-rolled placement.

### Phase 2: Mesher (`render/LevelMesher.ts`, a pure function)

- Level → one `BufferGeometry` per island (room or corridor). Emit only exposed faces.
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
  - don't use the reference JPEG/WEBP files as textures, decals or training input for the renderer;
  - don't trace their linework into sprites or SVGs;
  - don't hard-code a 1:1 copy of a specific composition (for example, the exact tower-with-chest room layout).
- **Repo hygiene (done)**: the reference images were removed from the repo and moved to a git-ignored
  local `reference/` folder. The README credits ways.unseen and links to their posts, without redistributing their work.
- Your own drawings are fine to use directly. The current PSDs don't contain any usable ones (see below).

## 6. `src/images/tiles.psd` / `tiles2.psd`

Neither file has dungeon tiles. Both are early pixel-art drafts.

- **tiles.psd** (256×256, RGB, 11 layers: `Arrière-plan`, `Calque 1–3`, `contour`, `monstres`,
  groups `Level-1` (empty), `skeleton`, `hero`). Front-view pixel sprites on black, all in the top-left
  ~60×95 px: a skeleton (~10×29 px), a stick-figure hero (white shirt, purple trousers), a small character,
  two dark spider/bat monsters with red eyes, a critter, and 8 coloured gem or slime blobs. No floors,
  walls or doors, and no grid.
- **tiles2.psd** (240×240, RGBA, 4 layers, 3 hidden or empty). A few 1-px grey broken lines,
  probably a start at bricks. Essentially empty.

**Verdict:** not usable as textures or sprites for the iso ink renderer (wrong projection, wrong style, colour).
Keep them only as a list of creature ideas (skeleton, spider/bat, slimes, hero) to redraw in ink or
model low-poly in Phase 5. They are your own files, so they stay in `src/images/`.
