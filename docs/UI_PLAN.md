# UI rework plan: ink-on-paper interface

Goal: menus, HUD and overlays look like they were drawn with the same pen as the dungeon:
black ink on paper, stippled shading, wobbly lines, red as the only accent.
At the same time, cut UI dependencies down to the platform (React + native CSS + SVG).

**Starts after [RENDERING_PLAN.md](RENDERING_PLAN.md) is done.** The UI reuses its paper, ink and
accent values and its noise functions. Building the UI first would mean styling against a moving target.

---

## 1. Principles

- **One set of design tokens for the game and the UI.** A single `src/scripts/style/tokens.ts` holds paper colour,
  ink colour, red accent, line weights, wobble amplitude and stipple density. It feeds both:
  - the TSL uniforms in the render pipeline;
  - CSS custom properties (`--ink`, `--paper`, `--accent`, `--line-thin`, `--line-heavy`), set on `:root` at boot.
- **DOM for UI, canvas for the world.** Menus and HUD stay HTML: real text, keyboard navigation, screen readers.
  The ink look comes from CSS and SVG, not from rendering the UI in WebGPU.
- **No UI or styling libraries.** Hand-drawn primitives are small enough to write: a seeded path jitter,
  a few SVG filters and patterns.
- **Same rules as the game.** Black and white only, red reserved for health, danger and important accents.
- **Local-first.** Fonts and assets are self-hosted; no CDN calls.

## 2. Dependencies

| Dependency                         | Action                                                                                                                                                                                      |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sass`                             | **Remove.** Native CSS covers it: nesting, custom properties, `@layer`, `color-mix()`, CSS modules (built into Vite). Also drop `@parcel/watcher` from `pnpm-workspace.yaml` `allowBuilds`. |
| `leva`                             | **Dev-only.** Load it with a dynamic `import()` behind `import.meta.env.DEV` so it never ships in the production bundle. Remove entirely if the tuning UI is no longer needed by then.      |
| `@testing-library/react` + `jsdom` | Re-add `@testing-library/react` once there are real components to test. Keep `jsdom` only if those tests exist.                                                                             |
| New dependencies                   | None planned. Any proposal (font, icons) must be self-hosted and openly licensed (e.g. SIL OFL).                                                                                            |

## 3. Ink primitives (`src/scripts/ui/ink/`)

- **`jitterPath(points, seed, amplitude)`**: turns straight segments into slightly wobbly SVG paths,
  seeded so a given element always looks the same (no flicker between renders).
- **`<InkFrame>`**: SVG border drawn around its children with `jitterPath`. Heavy outer line, optional thin inner line,
  same thin/heavy ratio as the game silhouette. Sized with a `ResizeObserver`.
- **`<InkButton>`**: `InkFrame` + label. Hover fills with stipple; focus draws a second, offset outline
  (visible keyboard focus, no browser default ring needed); pressed shifts by 1px.
- **`<Stipple>`**: SVG `<pattern>` of dots at a few densities for shading panels, matching the game's stipple.
- **Global SVG filters** (one hidden `<svg>` in the app root):
  - `#ink-wobble`: `feTurbulence` + `feDisplacementMap` for text and lines;
  - `#ink-bleed`: slight blur and threshold for a felt-tip edge on headings.
- **Paper background**: the same off-white, dot grid and grain as the render pipeline,
  as a CSS background so menus and the 3D view sit on one continuous sheet.
- **Typography**: one hand-lettered display font for titles (self-hosted, OFL) plus a readable body font.
  Use the display font only for short labels.

## 4. Screens

| Screen          | Notes                                                                                                                                                                                                               |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Title / seed    | Seed input as an ink-underlined field; "new seed" and "generate" as `InkButton`s; daily seed option.                                                                                                                |
| HUD             | Health as red-filled ink hearts or a red bar in an ink frame; keys and active spell as small inked icons.                                                                                                           |
| Inventory       | Grid of `InkFrame` slots; selected slot gets a stippled fill.                                                                                                                                                       |
| Map             | Rendered by the game itself: the same scene through a top-down ortho camera and the same ink pipeline at low resolution, shown in an `InkFrame`. Replaces the 2D canvas `Renderer`, which is deleted at this point. |
| Pause / options | Volume, line boil on/off, reduced motion, key bindings.                                                                                                                                                             |
| Credits         | Style inspiration: ways.unseen (with links); libraries used.                                                                                                                                                        |

## 5. Phases

### U0: Tokens and CSS migration

- Create `tokens.ts`; wire it to the render pipeline uniforms and to CSS custom properties.
- Convert `src/styles/index.scss` to `index.css` (native nesting), move component styles to CSS modules.
- Remove `sass`. Make `leva` dev-only.

### U1: Ink primitives

- `jitterPath` (unit-tested: deterministic for a given seed), `InkFrame`, `InkButton`, `Stipple`, global filters, paper.
- A dev-only `/ui` page showing every primitive, used for visual checks.

### U2: Menus

- Title/seed screen, pause, options, credits. Keyboard and gamepad-friendly focus order.

### U3: In-game HUD and inventory

- Health/keys/spell HUD and inventory, reading game state from the store that Phase 0 of the rendering plan introduces.

### U4: Ink minimap

- Second ortho camera + low-res pass of the ink pipeline, fog of war shared with the main view.
- Delete `src/scripts/world/Renderer.ts`.

### U5: Polish

- `prefers-reduced-motion`: turn off line boil and wobble animation in both the UI and the game.
- Touch targets ≥ 44px on mobile; check contrast (ink on paper is high, red-on-paper must also pass).
- Screenshot comparison of each screen through Chrome DevTools.

## 6. Done when

- No `sass`, no UI library, `leva` absent from the production bundle.
- Every screen uses the ink primitives and the shared tokens; changing a token updates the game and the UI together.
- Keyboard-only play works through every menu; reduced motion is respected.
