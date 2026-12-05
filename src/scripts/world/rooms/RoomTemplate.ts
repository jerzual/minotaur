import { Point } from '../../model/Room';
import { Direction, Prop, Tile, TileKind } from '../../model/Tile';

/**
 * Hand-authored room, written as ASCII.
 *
 * `layout` legend (outline must be walls `#` or door candidates `+`):
 *   #  wall            +  door candidate (becomes a wall if no corridor uses it)
 *   .  floor           :  raised floor (height 1)
 *   _  pit (height -1) =  bridge over a pit
 *   O  pillar          ^ > v <  stairs, arrow pointing uphill (from height 0 to 1)
 *
 * `props` legend (optional overlay, same size; any other character means "no prop"):
 *   t torch (back walls only: top row or left column)
 *   b barrel   c crate   C chest   B brazier   x spikes   r rubble
 */
export interface RoomTemplateSource {
	name: string;
	/** relative pick probability */
	weight: number;
	layout: string[];
	props?: string[];
}

export interface RoomTemplate {
	name: string;
	weight: number;
	width: number;
	height: number;
	/** row-major tiles, without roomId */
	tiles: Tile[];
	doorCandidates: Point[];
}

const STAIRS: Record<string, Direction> = {
	'^': 'N',
	'>': 'E',
	v: 'S',
	'<': 'W',
};

const LAYOUT: Record<string, Pick<Tile, 'kind' | 'height'>> = {
	'#': { kind: TileKind.Wall, height: 0 },
	'+': { kind: TileKind.Wall, height: 0 },
	'.': { kind: TileKind.Floor, height: 0 },
	':': { kind: TileKind.Floor, height: 1 },
	_: { kind: TileKind.Pit, height: -1 },
	'=': { kind: TileKind.Bridge, height: 0 },
	O: { kind: TileKind.Pillar, height: 0 },
};

const PROPS: Record<string, Prop> = {
	t: Prop.Torch,
	b: Prop.Barrel,
	c: Prop.Crate,
	C: Prop.Chest,
	B: Prop.Brazier,
	x: Prop.Spikes,
	r: Prop.Rubble,
};

export function parseTemplate(source: RoomTemplateSource): RoomTemplate {
	const { name, layout, props } = source;
	const height = layout.length;
	const width = layout[0].length;
	const fail = (message: string) => {
		throw new Error(`room template "${name}": ${message}`);
	};

	if (layout.some((row) => row.length !== width))
		fail('layout rows have different lengths');
	if (
		props &&
		(props.length !== height || props.some((row) => row.length !== width))
	) {
		fail('props overlay does not match the layout size');
	}

	const tiles: Tile[] = [];
	const doorCandidates: Point[] = [];

	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const char = layout[y][x];
			const onEdgeX = x === 0 || x === width - 1;
			const onEdgeY = y === 0 || y === height - 1;
			const onOutline = onEdgeX || onEdgeY;

			let tile: Tile;
			if (char in STAIRS) {
				tile = {
					kind: TileKind.Stairs,
					height: 0,
					facing: STAIRS[char],
					props: [],
				};
			} else if (char in LAYOUT) {
				tile = { ...LAYOUT[char], props: [] };
			} else {
				return fail(`unknown layout character "${char}" at ${x},${y}`);
			}

			if (onOutline && char !== '#' && char !== '+')
				fail(`outline must be walls or doors at ${x},${y}`);
			if (!onOutline && (char === '#' || char === '+'))
				fail(`interior walls are not supported at ${x},${y}`);
			if (char === '+') {
				if (onEdgeX && onEdgeY) fail(`door candidate on a corner at ${x},${y}`);
				doorCandidates.push({ x, y });
			}

			const prop = PROPS[props?.[y][x] ?? ''];
			if (prop === Prop.Torch) {
				const backWall = (y === 0 || x === 0) && !(onEdgeX && onEdgeY);
				if (!backWall || char !== '#')
					fail(`torches go on back walls (top row / left column) at ${x},${y}`);
			} else if (prop && tile.kind === TileKind.Wall) {
				fail(`only torches can be placed on walls at ${x},${y}`);
			}
			if (prop) tile.props.push(prop);

			tiles.push(tile);
		}
	}

	if (doorCandidates.length === 0) fail('needs at least one door candidate');

	return { name, weight: source.weight, width, height, tiles, doorCandidates };
}

const TRANSPOSED_FACING: Record<Direction, Direction> = {
	N: 'W',
	W: 'N',
	S: 'E',
	E: 'S',
};

/**
 * Mirror across the main diagonal. North and west swap, so back walls stay back walls
 * (torches stay visible in the isometric cutaway).
 */
export function transposeTemplate(template: RoomTemplate): RoomTemplate {
	const { width, height } = template;
	const tiles: Tile[] = [];
	for (let y = 0; y < width; y++) {
		for (let x = 0; x < height; x++) {
			const tile = template.tiles[x * width + y];
			tiles.push({
				...tile,
				props: [...tile.props],
				...(tile.facing && { facing: TRANSPOSED_FACING[tile.facing] }),
			});
		}
	}
	return {
		...template,
		width: height,
		height: width,
		tiles,
		doorCandidates: template.doorCandidates.map(({ x, y }) => ({ x: y, y: x })),
	};
}
