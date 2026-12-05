export interface Point {
	x: number;
	y: number;
}

/** A room stamped from a hand-authored template, with its position in the level. */
export default interface Room {
	id: number;
	template: string;
	left: number;
	top: number;
	width: number;
	height: number;
	/** door candidates of the template, in level coordinates */
	doorCandidates: Point[];
	/** candidates actually opened by corridors */
	doors: Point[];
}
