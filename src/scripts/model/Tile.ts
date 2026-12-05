/**
 * a Tile is the atomic unit of the map. Every thing on the map should be on a tile.
 */
export default class Tile {
	public x: number;
	public y: number;
	/** not dug: solid rock */
	public isBlock: boolean;
	/** belongs to a room */
	public isPlaced: boolean;
	public isWall = false;
	public isDoor = false;

	constructor(options: { x: number; y: number; isPlaced?: boolean }) {
		this.x = options.x;
		this.y = options.y;
		this.isBlock = true;
		this.isPlaced = options.isPlaced ?? false;
	}
	toString() {
		return `(${this.x},${this.y})`;
	}
}
