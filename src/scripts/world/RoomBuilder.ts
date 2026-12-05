import Room from '../model/Room';
import RNG from '../utils/rng';

import { ROOM_MIN_SIZE, ROOM_MAX_SIZE } from '../Constants';

/** Creates a room with a random size, not positioned yet. */
export default function buildRoom(rng: RNG, index: number): Room {
	return new Room({
		index,
		width: rng.random(ROOM_MIN_SIZE, ROOM_MAX_SIZE),
		height: rng.random(ROOM_MIN_SIZE, ROOM_MAX_SIZE),
	});
}
