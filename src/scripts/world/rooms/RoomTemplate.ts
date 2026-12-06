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
 *   t torch (on a wall `#`, not on a corner)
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
				if (char !== '#' || (onEdgeX && onEdgeY))
					fail(`torches go on walls, not on corners, at ${x},${y}`);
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

const MIRRORED_FACING: Record<Direction, Direction> = {
	N: 'N',
	E: 'W',
	S: 'S',
	W: 'E',
};

const CLOCKWISE_FACING: Record<Direction, Direction> = {
	N: 'E',
	E: 'S',
	S: 'W',
	W: 'N',
};

/** Moves every tile of a template to `to(x, y)`, in a grid of the given size. */
function remap(
	template: RoomTemplate,
	width: number,
	height: number,
	to: (x: number, y: number) => Point,
	facing: Record<Direction, Direction>,
): RoomTemplate {
	const tiles: Tile[] = new Array(width * height);
	template.tiles.forEach((tile, index) => {
		const target = to(
			index % template.width,
			Math.floor(index / template.width),
		);
		tiles[target.y * width + target.x] = {
			...tile,
			props: [...tile.props],
			...(tile.facing && { facing: facing[tile.facing] }),
		};
	});
	return {
		...template,
		width,
		height,
		tiles,
		doorCandidates: template.doorCandidates.map(({ x, y }) => to(x, y)),
	};
}

/** Mirror left to right: east and west swap. */
export function mirrorTemplate(template: RoomTemplate): RoomTemplate {
	const { width, height } = template;
	return remap(
		template,
		width,
		height,
		(x, y) => ({ x: width - 1 - x, y }),
		MIRRORED_FACING,
	);
}

/** Quarter turn clockwise (north becomes east). */
export function rotateTemplate(template: RoomTemplate): RoomTemplate {
	const { width, height } = template;
	return remap(
		template,
		height,
		width,
		(x, y) => ({ x: height - 1 - y, y: x }),
		CLOCKWISE_FACING,
	);
}

/** Number of distinct orientations of a template: 4 rotations, mirrored or not. */
export const ORIENTATIONS = 8;

/** Orientation 0–3: that many quarter turns; 4–7: the same, after a mirror. */
export function orientTemplate(
	template: RoomTemplate,
	orientation: number,
): RoomTemplate {
	let result = orientation >= 4 ? mirrorTemplate(template) : template;
	for (let turn = 0; turn < orientation % 4; turn++) {
		result = rotateTemplate(result);
	}
	return result;
}
