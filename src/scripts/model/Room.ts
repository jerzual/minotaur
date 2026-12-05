import Door from './tiles/Door';
import Tile from './Tile';

class Room {
	public top: number;
	public left: number;
	public width: number;
	public height: number;
	public isPositioned: boolean;
	public isCompleted: boolean;
	public tiles: Tile[];
	public doors: Door[];

	constructor(options: Partial<Room>) {
		//position
		this.top = options.top;
		this.left = options.left;
		//dimension
		this.width = options.width;
		this.height = options.height;

		this.isPositioned = false;
		this.isCompleted = false;
		this.tiles = options.tiles || [];
		this.doors = options.doors || [];
	}
}
export default Room;
