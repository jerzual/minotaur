import type { TooltipPosition } from '../tooltip/Tooltip';

/**
 * Arc the items are spread over, in degrees: 0 points right and angles grow
 * clockwise (screen axes). A sweep of 360° or more is a full circle.
 */
export type Arc = readonly [from: number, to: number];

/** Full circle, first item on top. */
export const FULL_CIRCLE: Arc = [-90, 270];

const round = (angle: number) => Math.round(angle * 100) / 100;

/**
 * Angle of each of `count` items. On a full circle they are evenly spaced, and
 * the last one does not land on the first. On a partial arc the first and last
 * items sit on its ends, and a single item sits in its middle.
 */
export function radialAngles(count: number, [from, to]: Arc): number[] {
	if (count <= 0) return [];
	const sweep = to - from;
	if (Math.abs(sweep) >= 360) {
		const step = (Math.sign(sweep) * 360) / count;
		return Array.from({ length: count }, (_, i) => round(from + step * i));
	}
	if (count === 1) return [round(from + sweep / 2)];
	return Array.from({ length: count }, (_, i) =>
		round(from + (sweep * i) / (count - 1)),
	);
}

/** The side pointing away from the centre, for an item at `angle`. */
export function outwardSide(angle: number): TooltipPosition {
	const radians = (angle * Math.PI) / 180;
	const x = Math.cos(radians);
	const y = Math.sin(radians);
	// Diagonals go sideways; the tolerance absorbs floating-point noise (cos 135° ≠ sin 135°).
	if (Math.abs(x) >= Math.abs(y) - 1e-9) return x > 0 ? 'right' : 'left';
	return y > 0 ? 'below' : 'above';
}
