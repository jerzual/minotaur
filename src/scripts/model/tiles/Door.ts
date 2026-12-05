import Tile from '../Tile';

class Door extends Tile {
	/** Marker for algorithm to say door is visited */
	public isConnected = false;

	constructor(options: { x: number; y: number }) {
		// a door is part of its room's outline
		super({ ...options, isPlaced: true });
		this.isBlock = false;
		this.isDoor = true;
	}
}

export default Door;
