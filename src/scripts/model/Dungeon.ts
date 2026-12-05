class Dungeon {
	public levels: any;

	constructor(options?: Partial<Dungeon>) {
		Object.assign(this, options);
		this.levels = [];
	}
}
export default Dungeon;
