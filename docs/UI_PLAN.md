# UI plan: gooey ink component library

Goal: menus, HUD and overlays built from a small in-house React component library with a "gooey ink" look:
black ink on white, blobs that ooze particles and merge through one SVG goo filter.
At the same time, cut UI dependencies down to the platform (React + native CSS + SVG).

The reference implementation is the Angular `ui` kit in `b-legrand/local-ci/apps/apm-ssr/src/app/ui`
(plus its `shared/components/menu`). This plan ports its look and behaviour to React. It does not copy
its dependencies (Angular CDK, Font Awesome, Google Fonts).

Related: [RENDERING_PLAN.md](RENDERING_PLAN.md) draws the dungeon; [GAMEPLAY_PLAN.md](GAMEPLAY_PLAN.md) makes it a game.

---

## 1. Principles

- **The UI library is independent of the game engine.** It imports nothing from `src/scripts/`
  (no model, world, render, pipeline, noise or TSL code), and the game shares no tokens with it.
  Dependencies go one way: the game imports the library, never the reverse. The UI can therefore be built,
  tested and restyled without touching the renderer, and it does not wait for [RENDERING_PLAN.md](RENDERING_PLAN.md).
- **One filter: `goo`** (id `ui-goo`). Every ink effect goes through one SVG filter
  (`feGaussianBlur stdDeviation=4` → alpha `feColorMatrix 19 -9` → `feComposite atop`), the Angular kit's `goo-small`.
  The filter erases isolated blobs under ~9px, so particles are never smaller than 10px.
- **DOM for UI, canvas for the world.** Components are real HTML: native inputs stay underneath
  (transparent and on top), so keyboard, pointer and screen readers behave natively.
- **No UI, styling or icon libraries.** CSS modules and native CSS (nesting, custom properties, `@layer`,
  `@starting-style`, the Popover API, anchor positioning). Icons are inline SVG components in the library.
- **Black and white.** Red (`--ui-accent`) is reserved for health and danger.
- **Local-first.** Fonts are self-hosted (OFL); no CDN calls.
- **Reduced motion is built in.** No particles under `prefers-reduced-motion: reduce`; transitions are cut or slowed.

## 2. Package layout

A pnpm workspace package, consumed from source by the game's Vite build (no separate build step):

```
packages/ui/                     @minotaur/ui
  package.json                   peerDependencies: react, react-dom; "exports": "./src/index.ts"
  vite.config.ts                 dev demo page + vitest (jsdom)
  index.html, demo/              dev-only gallery of every component (port of apm-ssr's demo-page)
  src/
    index.ts                     public API
    styles/
      tokens.css                 --ui-ink, --ui-paper, --ui-accent, --ui-border, --ui-border-thin,
                                 --ui-focus-width, --ui-shadow-offset, --ui-font-display, --ui-font-body, --ui-letter-spacing
      base.css                   @layer ui.base: font faces, body text style (uppercase, 0.25em tracking)
      fonts/                     self-hosted woff2 (OFL)
    ink/
      InkFilters.tsx             hidden <svg> with the single #ui-goo filter; mounted once at the app root
      Ink.tsx + Ink.module.css   blob + particle layer, imperative handle { start, stop, burst(n) }
      InkEmitter.ts              spawn timing (start / stop / burst), framework-free; unit-tested
      particles.ts               pure particle maths (edge point, angle, distance, size clamp); unit-tested
      reducedMotion.ts           prefersReducedMotion() and useReducedMotion()
    icons/icons.tsx              inline SVG icons (check, chevron, menu, close, play, map, bag, gear, info, heart, key)
    shared/                      cx, compose, visually hidden class
    button/ card/ checkbox/ switch/ slider/ form-field/ tooltip/ spinner/ menu/
```

- `pnpm-workspace.yaml` gains `packages: ['packages/*']`; the root `package.json` depends on `"@minotaur/ui": "workspace:*"`.
- The boundary is enforced, not just agreed: the package's `tsconfig.json` sets `rootDir: "src"`, so any import
  leaving the package fails `tsc`, and an oxlint `no-restricted-imports` rule rejects `three`, `@react-three/*` and the game package.
- Custom properties and the filter id are prefixed `--ui-` / `ui-`; class names are scoped by CSS modules.

## 3. Ink core

- **`<InkFilters />`**: renders the `goo` `<filter>` in a zero-size, `aria-hidden` `<svg>`.
  The app mounts it once. Components reference it as `url(#ui-goo)`.
- **`<Ink ref origin particleSize />`**: the port of `InkComponent`. A black blob the size of its host,
  painted behind it, plus particles oozing out, all filtered by `goo`.
  - `origin: 'center' | 'edge'`. `center` particles travel 60–110px; `edge` particles travel 14–36px
    within ±35° of the side's outward normal, and the side is chosen at random, weighted by its length.
  - `particleSize: [min, max]`, with `min ≥ 10`. Spawn every 90ms, at most 24 alive at once, 900–1600ms each.
  - Imperative API through `useImperativeHandle`: `start()` (until `stop()`), `burst(count)`, `stop()`.
  - Particles are appended and removed as DOM nodes by the component (on `animationend`), not held in React
    state, so a hovered button doesn't re-render React every 90ms while the game loop runs.
  - Styling hooks on the host: `--ui-ink-spread`, `--ui-ink-radius`, `--ui-ink-scale`.
  - Host contract (documented, as in the Angular kit): the host is positioned, `isolation: isolate`,
    and paints its own face above the blob.

## 4. Components

Ported from the Angular kit. Angular idioms map to React ones as follows: signals → props/state;
`ControlValueAccessor` → controlled (`checked`/`value` + `onChange`) or uncontrolled (`defaultChecked`/`defaultValue`)
native props; content projection → `children` and named slot props; CDK overlay → Popover API + CSS anchor positioning;
`animate.enter`/`leave` → `@starting-style` and `transition-behavior: allow-discrete`.

| Component                                   | Behaviour                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Button`                                    | Black pill, white label; a `<button>` (type `button` by default), or an `<a>` when given `href`. Emits ink while hovered or keyboard-focused; scales the blob to 1.06 on hover. Default particles `[10, 18]`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `Card`                                      | White panel, 4px black border, 8px hard offset shadow. Optional `title` and `actions` slots.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `Checkbox`                                  | 28px square, 4px border. Ink floods from the centre when checked, with a 6-particle edge splash. Native checkbox on top; the checked look comes from `:has(:checked)`, so it works controlled or uncontrolled with no state.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `Switch`                                    | 56×32 pill. The knob stretches edge-first like a drop, then ink floods the track. Native `role="switch"` checkbox on top, styled the same way as `Checkbox`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `Slider`                                    | Bordered rail filled up to a round handle. 8-particle burst on grab and on release. Transparent native `range` input on top; controlled or uncontrolled.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `FormField` + `Input`, `Select`, `Textarea` | `label`, `hint` and `error` props; the control picks up `id`, `aria-describedby` and `aria-invalid` from context. 12-particle edge burst on focus; dashed border when invalid. The error replaces the hint and uses the accent.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `Tooltip`                                   | Bordered white panel shown on hover and focus (above by default). Escape hides it and is consumed, so a dialog around it stays open. A speech-bubble arrow (black triangle with a white one on top, opening the border at its base) points at the trigger from the side the panel actually landed on (read back from the layout after anchor positioning may have flipped it). 8-particle edge burst after the fade-in. Hides when its content is emptied while showing. Controlled with `open`: then only the prop shows or hides it. Popover API (`popover="manual"`, so it draws above an open dialog) + anchor positioning (`position-area`). See 5.1 for its use over the game.                                                                                                                                                                                                                                                    |
| `Spinner`                                   | Core + 3–4 dots, each on its own random tilted ellipse (radius, flatness, tilt, speed, phase, direction drawn once per spinner), swelling as they go; the filter merges and splits them. The ellipse comes from a rotate / scale / turn / translate / un-turn / un-scale / un-rotate transform, so dots stay round. `role="status"` with a visually hidden label; slowed under reduced motion. At least 40px, or the filter erases the dots.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `Dialog`                                    | Native `<dialog>` opened with `showModal()` (top layer, focus kept inside, page behind it inert), its content in a `Card` titled by an `h2` that names the dialog, over a paper wash with an ink dot screen. Fades and rises in (`@starting-style`); ink bursts out of the card's border on open. Closing, it fades out while still open (`data-closing`) and calls `close()` after 200ms, since only Chrome can keep a closed dialog in the top layer (`overlay`); reopening during the fade takes it back; reduced motion closes at once. Controlled: `open` + `onClose`; Escape, the round close button on the card's corner and a click on the overlay ask `onClose` (a press that starts in the card does not count). `dismissible={false}` removes all three. Focus returns to the element focused before it opened. The card does not scroll (button ink would count as overflow): tall content brings its own scrolling region. |
| `Menu`                                      | Round ink buttons on a circle or an arc (`arc`, `radius`) around a toggle, under one goo filter. Opening, items ooze out of the toggle and spiral out to their places, staggered (60ms); closing, they spiral back in, then hide with `visibility` (not `display`, which Firefox does not transition). Full circle by default; a partial arc (e.g. `[0, 90]` for a corner) packs the items into one branch of ink. Toggle with `aria-expanded`; Escape closes and refocuses it, and is consumed (`preventDefault`) so the app doesn't also act on it. Each item has a tooltip on its outward side. Places come from `top`/`left` (CSS `cos()`/`sin()`), not transforms: Firefox anchors tooltips to the untransformed box; the spiral transform cancels out once open.                                                                                                                                                                  |

Disabled states everywhere: 0.6 opacity, dotted border, `not-allowed` cursor. The opacity goes on the whole component, never on a face
painted over an ink blob, or the blob would show through.
Focus: a 2px black outline with a 3–4px offset on the visible part (box, track, handle), never removed.
Under a goo filter (the menu) a thin outline would be erased, so the ring is drawn in white inside the button instead.
Reduced motion: the library follows `prefers-reduced-motion`, and also a `data-ui-reduced-motion` attribute on the root
element (`REDUCED_MOTION_ATTRIBUTE`), so an app can turn motion off from its own settings with `setReducedMotion()`.
`prefersReducedMotion()`, `useReducedMotion()` (which also re-renders when the attribute changes) and every stylesheet
check either; the app can add reduction but not remove the OS one.

## 5. Game screens (in `src/screens/`, built from `@minotaur/ui`)

One folder per screen in `src/screens/` (`title/`, `pause/`, `options/`, `credits/`, later `hud/`, `inventory/`, `map/`).
Screens read and change game state through the zustand store in `src/state/`; library components only receive props.
`Screens` (`src/screens/Screens.tsx`) renders the title screen or the quick menu, and every dialog; which dialogs are
open, in which order, is a stack in the store, so Options opened from Pause closes back to it. Any open dialog pauses a
run. Escape closes the top dialog (native), and during play with none open it opens Pause, unless something already
handled it (`preventDefault`: an open `Menu` or `Tooltip`, a key being rebound).
The game mounts `InkFilters` once at the root and uses `@minotaur/ui/base.css` for its page styles.

| Screen       | Built from                                                                                                                                                                                                                                                                        |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Title / seed | `Card` over the scene: `FormField` + `Input` for the seed (upper-cased, other characters dropped; error on Play unless 8 letters or digits); Random and Daily seed `Button`s; Play, Options, Credits. Play starts the run, which writes the seed to the URL (`?seed=`).           |
| HUD          | Health in `--ui-accent` inside a bordered bar (ink burst on damage); keys and active spell as library icons. Reads game state from the store; the library components only receive props.                                                                                          |
| Inventory    | Grid of `Card`-styled slots; the selected slot is flooded with ink.                                                                                                                                                                                                               |
| Map          | `Card` hosting a `<canvas>` that the game renders into (top-down ortho camera). The library only provides the frame; the game owns the canvas. Replaces `world/Renderer.ts`.                                                                                                      |
| Quick menu   | Radial `Menu` in the top-left corner during play (toggle 48px from the corner, items on `[0, 90]`): pause, options, credits, and map / inventory once they exist.                                                                                                                 |
| Pause        | `Dialog` opened with Escape or from the quick menu: labelled `Button`s for Resume, Options, Credits, Quit to title.                                                                                                                                                               |
| Options      | `Dialog`: `Switch`es for reduced motion (applied to the UI) and line boil (reaches the ink pipeline once leva stops driving it); volume `Slider` and key bindings (press a key's button, then the new key; Escape cancels) stored until audio and input exist. Reset to defaults. |
| Credits      | Style inspiration (ways.unseen, linked), libraries and fonts.                                                                                                                                                                                                                     |

### 5.1 Tooltips in the game

The library's `Tooltip` is also the game's tooltip: over 3D objects in the scene (doors, items, enemies, the
minotaur) and over dialogs. Same look everywhere, so the scene and the interface read as one drawing.

- **Two kinds of anchor.** As now, an element: the tooltip wraps it (HUD icons, inventory slots, dialog controls).
  And a screen point: `<Tooltip at={{ x, y }} open content=…>`, for things with no element, which renders a
  zero-size fixed anchor at that point and anchors to it exactly like an element.
- **Controlled opening.** An `open` prop overrides hover and focus, so the game decides when a scene tooltip shows
  (pointer ray hits an object, the player is close, a target is selected with keyboard or gamepad).
- **The game projects, the library places.** The render code projects the object's position to screen pixels
  (`Vector3.project(camera)`) every frame, and hides the tooltip when the object is behind the camera, off screen
  or occluded. The library only receives screen coordinates: it still imports nothing from the engine.
- **No React render per frame.** The point moves by writing the anchor's position directly (an imperative handle,
  like the ink particles), not through props, so a tooltip following a moving enemy costs no re-render.
- **Above dialogs.** Game dialogs are native `<dialog>` opened with `showModal()`. Dialogs and tooltips both live in
  the top layer, and the last one shown is on top: a tooltip opened from inside a dialog draws over it.
  Scene tooltips are closed while a modal dialog is open, since the scene behind it is inert.
- **Accessibility.** Scene objects are not focusable, so a scene tooltip is visual only; its text is also announced
  through the HUD's live region when keyboard or gamepad selection picks the object.

## 6. Dependencies

| Dependency                         | Action                                                                                                                                       |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `sass`                             | **Remove.** Native CSS and CSS modules cover it. Drop `@parcel/watcher` from `pnpm-workspace.yaml` `allowBuilds`.                            |
| `leva`                             | **Dev-only.** Dynamic `import()` behind `import.meta.env.DEV` so it never ships in the production bundle.                                    |
| `@testing-library/react` + `jsdom` | Dev dependencies of `packages/ui` and of the root: the game test project runs in jsdom for the screen tests.                                 |
| `zustand`                          | Game state store (`src/state/`): screen, paused, seed, settings. Settings persisted to `localStorage` with its `persist` middleware.         |
| Fonts                              | Self-hosted OFL display + body fonts (Montserrat 900 for headings and Roboto 400 for body; both OFL/Apache and can be self-hosted as woff2). |
| Other new runtime dependencies     | None. `@minotaur/ui` itself stays dependency-free (React only).                                                                              |

## 7. Phases

U0–U3 are done. U4–U6 come after the rendering plan, alongside [GAMEPLAY_PLAN.md](GAMEPLAY_PLAN.md): the HUD,
inventory and map display state that gameplay creates, and the map needs the ortho map camera.

### U0: Workspace and CSS migration (done)

- Create `packages/ui` (package.json, vite/vitest config, oxlint boundary rule) and register it in the workspace.
- Convert `src/styles/index.scss` to `index.css`; move `SeedForm` styles to a CSS module. Remove `sass`; make `leva` dev-only.

### U1: Ink core (done)

- `tokens.css`, `base.css`, self-hosted fonts, `InkFilters`, `Ink` (+ `particles.ts` unit tests: edge point on the outline,
  angle within ±35° of the normal, `min ≥ 10` enforced), `useReducedMotion`.
- Dev demo page (`pnpm --filter @minotaur/ui dev`) showing the blob with both origins.

### U2: Components (done)

- Button, Card, Checkbox, Switch, Slider, FormField family, Spinner, Tooltip, Menu, icons (`icons/icons.tsx`).
- Testing Library tests for each: native input state, ARIA wiring, keyboard (Space/Enter/arrows/Escape), disabled.
- Every component on the demo page, in every state.

### U3: Menus (done)

- Library: `Dialog`; `Tooltip` `open` prop (checked over an open dialog, 5.1); the `data-ui-reduced-motion` override.
- State: zustand store in `src/state/` (`gameStore`, read in React with `useGame(selector)`; tests pass their own
  through `GameStoreProvider`) with the current screen (title, playing), the dialog stack, `paused`, the seed, and settings (line boil, reduced motion, volume, key bindings as
  `KeyboardEvent.code`). Only settings are persisted to `localStorage` (`minotaur:settings`, versioned); saved
  values are sanitized against the defaults on load. `applySettings` applies the ones with something to act on:
  reduced motion onto the root attribute. Line boil is stored but not wired: leva stays the renderer's dev panel
  until the rendering work settles, then the ink pipeline reads boil from the store.
- Screens in `src/screens/`: title/seed, radial quick menu, pause, options, credits (section 5).
- Seed in the URL: the store's first seed is read from `?seed=` (invalid ones ignored); `syncSeedToUrl` writes it with
  `history.replaceState` when a run starts or its seed changes; no router.
- `Seed.dailyString()` is the UTC date as `YYYYMMDD` (a valid seed); `Seed.isValid()` checks a seed. `lang="en"`.
- Game page styles from `@minotaur/ui/base.css`; `src/styles/index.css` keeps only the scene and debug-map layout.
- Tests: the game test project runs in jsdom (`test/setup.ts` shims modal dialogs, including Escape → `cancel` on
  the top one, and popovers); a walkthrough of every screen (open, navigate, close, focus returns), store unit tests,
  URL seed round trip.
- Debug level maps stay as a dev-only overlay until U5 replaces them.
- Later, not U3: volume does something once there is audio, key bindings and gamepad focus navigation with gameplay
  input (GAMEPLAY_PLAN G1, G7).

### U4: HUD and inventory (after rendering)

- Health/keys/spell HUD and inventory, reading the `run` slice of the store (GAMEPLAY_PLAN G0, G4, G5).
- Scene tooltips (5.1): `Tooltip` point anchor with an imperative position update; game-side projection, off-screen and
  occlusion hiding, keyboard/gamepad target selection announced through the HUD.

### U5: Map (after rendering)

- Game-side ortho camera rendering into a canvas hosted by a `Card`; fog of war shared with the main view.
- Delete `src/scripts/world/Renderer.ts` and `ui/DebugMap.tsx`.

### U6: Polish (after rendering)

- Reduced motion checked on every component and screen; touch targets ≥ 44px; contrast (red on white must pass AA).
- Screenshot comparison of the demo page and each screen through Chrome DevTools, side by side with the Angular reference.

## 8. Done when

- `packages/ui` builds and tests on its own and imports nothing from the game or from Three.js.
- One SVG filter (`goo`) in the whole app; no `sass`, no UI/icon library, no CDN, `leva` absent from the production bundle.
- Every screen is made of library components; changing `tokens.css` restyles the whole UI without touching the game.
- Keyboard-only play works through every menu; reduced motion is respected.
