import { Point } from './Room';
import { canStep, DIRECTIONS, Direction, Tile } from './Tile';

/** Indices (y * width + x) of every tile a walker can reach from `start`. */
export function reachableFrom(
	width: number,
	height: number,
	tileAt: (x: number, y: number) => Tile,
	start: Point,
): Set<number> {
	const seen = new Set<number>([start.y * width + start.x]);
	const queue: Point[] = [start];
	while (queue.length) {
		const { x, y } = queue.shift()!;
		for (const [dir, offset] of Object.entries(DIRECTIONS) as [
			Direction,
			Point,
		][]) {
			const nx = x + offset.x;
			const ny = y + offset.y;
			const index = ny * width + nx;
			if (nx < 0 || ny < 0 || nx >= width || ny >= height || seen.has(index))
				continue;
			if (canStep(tileAt(x, y), tileAt(nx, ny), dir)) {
				seen.add(index);
				queue.push({ x: nx, y: ny });
			}
		}
	}
	return seen;
}
