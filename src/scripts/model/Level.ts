import Room from './Room';
import Tile from './Tile';

/**
 * A Level contains a set of rooms, the tiles array, logic for entering and leaving.
 */
class Level {
	public seed: string;
	public index = 0;
	/** column-major: tiles[x][y] */
	public tiles: Tile[][] = [];
	public rooms: Room[] = [];
	public width = 0;
	public height = 0;

	constructor(opts: { seed: string }) {
		this.seed = opts.seed;
	}

	/**
	 * Fill the level with empty tiles.
	 */
	initialize(width: number, height: number) {
		this.width = width;
		this.height = height;

		this.tiles = [];
		for (let x = 0; x < this.width; x++) {
			this.tiles[x] = [];
			for (let y = 0; y < this.height; y++) {
				this.tiles[x][y] = new Tile({ x, y });
			}
		}
	}

	getTileAt(x: number, y: number): Tile | undefined {
		if (x >= 0 && x < this.width && y >= 0 && y < this.height) {
			return this.tiles[x][y];
		}
		return undefined;
	}

	/**
	 * Grid for EasyStar (row-major: grid[y][x]): 1 where a corridor can be dug
	 * (outside rooms, or through a door), 0 otherwise.
	 */
	toDiggableGrid(): number[][] {
		const grid: number[][] = [];
		for (let y = 0; y < this.height; y++) {
			grid[y] = [];
			for (let x = 0; x < this.width; x++) {
				const tile = this.tiles[x][y];
				grid[y][x] = !tile.isPlaced || tile.isDoor ? 1 : 0;
			}
		}
		return grid;
	}

	/** One character per tile: `#` rock, `.` floor, `W` wall, `D` door. */
	toAscii(): string {
		const rows: string[] = [];
		for (let y = 0; y < this.height; y++) {
			let row = '';
			for (let x = 0; x < this.width; x++) {
				const tile = this.tiles[x][y];
				row += tile.isDoor ? 'D' : tile.isWall ? 'W' : tile.isBlock ? '#' : '.';
			}
			rows.push(row);
		}
		return rows.join('\n');
	}
}

export default Level;
