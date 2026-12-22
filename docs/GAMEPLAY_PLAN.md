# Gameplay plan: from dungeon to rogue-lite

Goal: turn the generated, inked dungeon into the game the README describes: an old school dungeon crawler where
rooms are combat arenas and corridors are safe, the player fights with magic spells and small melee weapons, loot is
placed at random, parts of the dungeon are locked until the right item or ability is found, and the run ends by
killing the final boss, the Minotaur.

Starts once [RENDERING_PLAN.md](RENDERING_PLAN.md) is done (Phases 5–7: props, player and monster silhouettes,
rotating view and cutaway, polish). The HUD, inventory and map phases of [UI_PLAN.md](UI_PLAN.md) (U4–U6) run
alongside, as the state they display appears.

---

## 1. Principles

- **Simulation apart from rendering and React.** Game rules live in plain TypeScript (`src/scripts/game/`), with no
  three.js, R3F or DOM imports, so they are unit-tested in vitest like the generator and the mesher. The renderer
  reads the simulation; it never owns game state.
- **Deterministic from the seed.** Everything placed in the dungeon (enemies, loot, locks, keys, the boss) comes from
  the level seed through the seeded RNG, so a seed always gives the same run layout. Combat randomness uses a
  separate RNG stream, so playing differently doesn't change what the dungeon contains.
- **Fixed timestep.** The simulation advances in fixed ticks (e.g. 60 per second) driven from R3F's `useFrame`, with
  rendering interpolating between ticks. It stops while the store's `paused` is set.
- **Two stores, one direction.** The simulation state is mutable and updated every tick; the UI never reads it
  directly. A small zustand slice (`run`: health, keys, active spell, inventory, current room, messages) is updated
  only when those values change, and the HUD reads that. UI actions (use an item, pick a spell) go back as commands.
- **Solvable by construction.** Locks are only placed when the generator can prove, with the existing reachability
  check, that their key or ability is reachable without them. Every seed must be finishable.
- **Local-first.** No backend: runs and settings are saved in the browser.

## 2. Current state

- Levels: row-major `Tile[]` with kind (floor, wall, door, pit, stairs, bridge, pillar), height, stair facing,
  props (torch, barrel, crate, chest, brazier, spikes, rubble) and room id; `canStep` already knows which steps are
  legal (heights, stairs, pits), and `reachableFrom` floods a level from a tile.
- Rooms come from hand-authored templates; corridors join them through a spanning tree plus loops. Every level of a
  `Dungeon` is generated from the seed. Nothing connects the levels to each other yet.
- The store (`src/state/`) has the screen, the dialog stack, `paused`, the seed and the settings, including key
  bindings (`KeyboardEvent.code`) and volume, both stored but unused.
- No player, entities, input, combat, items or audio.

## 3. Phases

### G0: Simulation core

- `game/World.ts`: the run state (current level, player, entities, items on the ground, opened doors and chests,
  revealed islands) created from a `Dungeon`; `game/tick.ts` advances it by one fixed step given the input of that
  step. Entities are plain data plus per-kind behaviour functions, no class hierarchy.
- `game/loop.ts`: accumulator-based fixed-step loop called from `useFrame`; skipped while paused or while a dialog is
  open; the render side interpolates positions.
- The `run` slice in the store, written by the simulation on change only; `startRun` creates the world from the seed,
  `quitToTitle` drops it.
- Tests: same seed and same inputs give the same world after N ticks.

### G1: Input

- `game/input.ts`: maps raw input to actions (move, interact, attack, cast, next/previous spell, rotate view left or
  right). Keyboard uses the bindings from the store, so rebinding in Options takes effect; the Options key list grows
  with the new actions.
- Gamepad through the Gamepad API (left stick or d-pad to move, face buttons for actions, shoulders to rotate the
  view). In menus, the gamepad moves focus between controls (U-side: focus navigation in `@minotaur/ui`).
- Game input is ignored while a dialog is open; Escape stays with the UI (pause).
- Pointer: click a tile or an object to target it, which also opens its scene tooltip (UI_PLAN 5.1).
- Tests: binding changes reach the action map; held keys and released keys produce the right actions per tick.

### G2: Movement and exploration

- Player movement over the tile grid with collision from `canStep` (walls, heights, stairs up and down, pits only
  from bridges). The camera follows the player and rotates in 90° steps on the rotate actions (RENDERING Phase 6
  provides the rotation and the cutaway of the player's room).
- Fog of war: an island is revealed when the player enters it or sees into it through an open door; the mesher's
  `isRevealed` filter and the map (U5) share the same revealed set.
- Stairs tiles that lead to another level: the generator marks one way down per level (and up, except on the first),
  placed in rooms reachable from the level's start.
- Tests: no move ever crosses an illegal step; every revealed island was reachable from the start.

### G3: Rooms as arenas

- Each room gets an encounter from its template and the seed (none for the start room and stair rooms). Entering a
  room with an encounter closes its doors until every enemy is down; corridors never spawn enemies.
- Corridors are where the player recovers: health regenerates slowly there, never in a room.
- Tests: no encounter in corridors or the start room; doors always reopen once the room is cleared.

### G4: Combat

- Health for the player and enemies; damage, knock-back and a short invulnerability after a hit. Red is used only for
  health and blood, as the README asks.
- Melee: small weapons with a short reach and an arc in front of the player.
- Spells: a few kinds to start (projectile, area around the player, a slowing or binding spell), each with a cooldown
  or a mana cost; one active spell, switched with next/previous.
- Enemies: a handful of kinds with simple behaviours (chase, keep distance and shoot, charge). Pathfinding on the tile
  grid with `canStep` (breadth-first or A* over the level; EasyStar is already a dependency).
- Tests: damage and death rules; enemies never path through illegal steps; seeded encounters are stable.

### G5: Loot and inventory

- Item model (`game/items.ts`): weapons, spells (scrolls that teach one), consumables (healing), keys, and the
  progression items of G6. Chests and breakable props (barrels, crates) hold loot, placed from the seed.
- Inventory with a limited number of slots; equip a weapon, learn or select a spell, use a consumable. Commands come
  from the HUD and inventory screens (U4) or from bound keys.
- Tests: the same seed gives the same loot in the same places; the inventory never exceeds its slots.

### G6: Progression and the Minotaur

- Metroidvania gating: some doors are locked (key of the right kind), some paths need an ability found in the dungeon
  (e.g. cross pits, break rubble, light the way). The generator places each lock only where reachability without it
  still leads to its key or ability, checked over many seeds in tests.
- Levels are joined by their stairs into one dungeon; deeper levels have harder encounters and better loot.
- The last level ends in the Minotaur's arena: a boss with phases, in a room built for it.
- Tests: over a few hundred seeds, every level is finishable from its start, and the boss room is reachable.

### G7: Run loop, saving and sound

- Death ends the run: a summary dialog (depth reached, enemies, loot, seed, time) then back to the title screen.
  Killing the Minotaur ends it with a victory summary. The daily seed gives everyone the same dungeon each day.
- Saving: the run state is saved in IndexedDB at safe moments (on entering a corridor, on changing level), so a
  reload offers to continue; settings stay in `localStorage`.
- Sound with the Web Audio API: effects for steps, hits, spells and doors, plus ambience, all through one gain node
  driven by the volume setting.

## 4. Proposed layout

```
src/scripts/game/
  World.ts       run state created from a Dungeon (plain data)
  tick.ts        one fixed step of the simulation (pure)
  loop.ts        fixed-step accumulator driven by useFrame
  input.ts       raw keyboard / gamepad / pointer → actions, using the stored bindings
  movement.ts    grid movement and collision through canStep
  combat.ts      health, damage, melee arcs, spells
  enemies/       one file per enemy kind (behaviour functions)
  items.ts       item kinds, loot tables
  encounters.ts  per-room encounters from the seed
  save.ts        IndexedDB save and load of a run
src/state/run.ts the `run` slice read by the HUD
```

## 5. Open decisions

To settle before G0, since they shape everything after it:

- **Real time or turn-based.** The README's arena rooms and spells read as real time; turn-based would make the
  simulation simpler and fully deterministic per input. Recommended: real time with fixed ticks.
- **Grid steps or free movement.** Free movement inside the grid (collision against tile edges) feels better in real
  time; grid steps match the tiles and turn-based play. Recommended: free movement, tile-based collision.
- **Meta-progression.** A pure rogue-lite (nothing carries over between runs) or unlocks that persist.
- **How many levels per dungeon**, and whether a level can be revisited after going down.
- **Touch controls** on mobile (virtual stick and buttons), or desktop only for the first playable version.

## 6. Done when

- A run can be played from the title screen to the Minotaur's death or the player's, with keyboard or gamepad.
- Every seed is finishable, checked by tests over many seeds.
- The simulation has no three.js, R3F or DOM imports and is covered by unit tests.
- Key bindings, volume and reduced motion from Options all take effect in the game.
