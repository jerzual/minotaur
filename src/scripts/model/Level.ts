import Room from './Room';
import { Prop, Tile, TileKind } from './Tile';

const KIND_CHARS: Record<TileKind, string> = {
	[TileKind.Rock]: ' ',
	[TileKind.Floor]: '.',
	[TileKind.Wall]: '#',
	[TileKind.Door]: '+',
	[TileKind.Pit]: '_',
	[TileKind.Stairs]: 's',
	[TileKind.Bridge]: '=',
	[TileKind.Pillar]: 'O',
};

export const PROP_CHARS: Record<Prop, string> = {
	[Prop.Torch]: 't',
	[Prop.Barrel]: 'b',
	[Prop.Crate]: 'c',
	[Prop.Chest]: 'C',
	[Prop.Brazier]: 'B',
	[Prop.Spikes]: 'x',
	[Prop.Rubble]: 'r',
};

const STAIR_CHARS = { N: '^', E: '>', S: 'v', W: '<' } as const;

/**
 * A Level holds the tile grid (row-major: index = y * width + x) and its rooms.
 */
class Level {
	public seed: string;
	public index = 0;
	public width: number;
	public height: number;
	public tiles: Tile[];
	public rooms: Room[] = [];

	constructor(opts: { seed: string; width: number; height: number }) {
		this.seed = opts.seed;
		this.width = opts.width;
		this.height = opts.height;
		this.tiles = Array.from({ length: this.width * this.height }, () => ({
			kind: TileKind.Rock,
			height: 0,
			props: [],
		}));
	}

	inBounds(x: number, y: number): boolean {
		return x >= 0 && x < this.width && y >= 0 && y < this.height;
	}

	get(x: number, y: number): Tile | undefined {
		return this.inBounds(x, y) ? this.tiles[y * this.width + x] : undefined;
	}

	set(x: number, y: number, tile: Tile) {
		this.tiles[y * this.width + x] = tile;
	}

	/**
	 * One character per tile, same legend as room templates.
	 * Raised floors are `:`, stairs show their uphill arrow; a prop replaces the tile character.
	 */
	toAscii(): string {
		const rows: string[] = [];
		for (let y = 0; y < this.height; y++) {
			let row = '';
			for (let x = 0; x < this.width; x++) {
				const tile = this.get(x, y)!;
				if (tile.props.length) {
					row += PROP_CHARS[tile.props[0]];
				} else if (tile.kind === TileKind.Stairs) {
					row += STAIR_CHARS[tile.facing!];
				} else if (tile.kind === TileKind.Floor && tile.height > 0) {
					row += ':';
				} else {
					row += KIND_CHARS[tile.kind];
				}
			}
			rows.push(row.trimEnd());
		}
		return rows.join('\n');
	}
}

export default Level;
