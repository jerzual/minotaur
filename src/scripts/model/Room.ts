import Door from './tiles/Door';

class Room {
	public index: number;
	public top: number;
	public left: number;
	public width: number;
	public height: number;
	public isPositioned = false;
	public doors: Door[] = [];

	constructor(options: { index: number; width: number; height: number }) {
		this.index = options.index;
		this.top = 0;
		this.left = 0;
		this.width = options.width;
		this.height = options.height;
	}
}
export default Room;
