export type Random = () => number;

/** One orbiting dot. Lengths are fractions of the spinner size; times in seconds. */
export interface Orbit {
	/** Semi-major axis of the ellipse. */
	radius: number;
	/** Minor / major axis ratio: 1 is a circle, lower is flatter. */
	squash: number;
	/** Rotation of the ellipse, in degrees. */
	tilt: number;
	/** Dot diameter. */
	size: number;
	/** Time for one lap. */
	duration: number;
	/** Negative: the dot starts part-way round. */
	delay: number;
	reverse: boolean;
	/** Period of the dot's swelling. */
	pulse: number;
}

export const ORBIT_RANGES = {
	// Far enough out for dots to break away from the core, close enough to rejoin it.
	radius: [0.32, 0.5],
	squash: [0.35, 0.85],
	tilt: [0, 180],
	// At the 40px minimum, 0.25 keeps dots at 10px: the smallest the goo filter keeps.
	size: [0.25, 0.3],
	duration: [1.3, 2.8],
	pulse: [0.7, 1.4],
} as const;

const between = (random: Random, [min, max]: readonly [number, number]) =>
	min + random() * (max - min);

const round = (value: number, digits = 3) => Number(value.toFixed(digits));

/** Three or four dots on random tilted ellipses, each with its own speed, phase and direction. */
export function createOrbits(random: Random = Math.random): Orbit[] {
	const count = random() < 0.5 ? 3 : 4;
	return Array.from({ length: count }, () => {
		const duration = between(random, ORBIT_RANGES.duration);
		return {
			radius: round(between(random, ORBIT_RANGES.radius)),
			squash: round(between(random, ORBIT_RANGES.squash)),
			tilt: Math.round(between(random, ORBIT_RANGES.tilt)),
			size: round(between(random, ORBIT_RANGES.size)),
			duration: round(duration, 2),
			delay: round(-random() * duration, 2),
			reverse: random() < 0.35,
			pulse: round(between(random, ORBIT_RANGES.pulse), 2),
		};
	});
}
