import Tile from '../Tile';

class Door extends Tile {
	public isWall: any;
	public isDoor: any;
	/** Marker for algorithm to say door is visited */
	public isConnected: boolean;
	constructor(options: Partial<Tile>) {
		super(options);
		this.isBlock = false;
		this.isWall = false;
		this.isDoor = true;
	}
}

export default Door;
