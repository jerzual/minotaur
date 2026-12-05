/** Map directions. North is -y (the back of the isometric view), west is -x. */
export type Direction = 'N' | 'E' | 'S' | 'W';

export const DIRECTIONS: Record<Direction, { x: number; y: number }> = {
	N: { x: 0, y: -1 },
	E: { x: 1, y: 0 },
	S: { x: 0, y: 1 },
	W: { x: -1, y: 0 },
};

export const OPPOSITE: Record<Direction, Direction> = {
	N: 'S',
	E: 'W',
	S: 'N',
	W: 'E',
};

export enum TileKind {
	/** undug solid rock, never rendered */
	Rock = 'rock',
	Floor = 'floor',
	Wall = 'wall',
	Door = 'door',
	Pit = 'pit',
	/** climbs one step, from `height` to `height + 1`, towards `facing` */
	Stairs = 'stairs',
	/** walkway over a pit, at floor height */
	Bridge = 'bridge',
	Pillar = 'pillar',
}

export enum Prop {
	Torch = 'torch',
	Barrel = 'barrel',
	Crate = 'crate',
	Chest = 'chest',
	Brazier = 'brazier',
	Spikes = 'spikes',
	Rubble = 'rubble',
}

/**
 * The atomic unit of the map. Position is implicit (index in `Level.tiles`).
 * Plain data, so levels can be serialized as-is.
 */
export interface Tile {
	kind: TileKind;
	/** in steps; room floors are 0, raised floors 1, pits -1 */
	height: number;
	/** uphill direction, for stairs */
	facing?: Direction;
	props: Prop[];
	/** room this tile belongs to; undefined for corridors and rock */
	roomId?: number;
}

const WALKABLE_KINDS = new Set([
	TileKind.Floor,
	TileKind.Door,
	TileKind.Bridge,
	TileKind.Stairs,
]);
const BLOCKING_PROPS = new Set([
	Prop.Barrel,
	Prop.Crate,
	Prop.Chest,
	Prop.Brazier,
]);

export function isWalkable(tile: Tile): boolean {
	return (
		WALKABLE_KINDS.has(tile.kind) &&
		!tile.props.some((prop) => BLOCKING_PROPS.has(prop))
	);
}

/** Whether a walker can move from `from` to its neighbour `to`, going in direction `dir`. */
export function canStep(from: Tile, to: Tile, dir: Direction): boolean {
	if (!isWalkable(from) || !isWalkable(to)) {
		return false;
	}
	// up the stairs
	if (from.kind === TileKind.Stairs && dir === from.facing) {
		return to.height === from.height + 1;
	}
	// down onto the stairs, from their top
	if (to.kind === TileKind.Stairs && dir === OPPOSITE[to.facing!]) {
		return from.height === to.height + 1;
	}
	return from.height === to.height;
}
