/** Where particles start: the centre of the blob, or a point of its outline. */
export type InkOrigin = 'center' | 'edge';

/** Smallest and largest particle diameter, in px. */
export type ParticleSize = readonly [min: number, max: number];

/** One particle, handed to CSS as position and custom properties. */
export interface Particle {
	/** Starting point, in % of the blob. */
	x: number;
	y: number;
	/** Direction, in degrees. */
	angle: number;
	/** How far it travels, in px. */
	distance: number;
	/** Starting diameter, in px. */
	size: number;
	/** Animation duration, in ms. */
	duration: number;
}

export type Random = () => number;

/** The goo filter erases isolated blobs under ~9px: smaller particles would never show. */
export const MIN_PARTICLE_SIZE = 10;
/** Delay between two particles, in ms. */
export const SPAWN_INTERVAL = 90;
/** Upper bound of particles alive at once, per ink layer. */
export const MAX_PARTICLES = 24;
/** Travel distance range per origin, in px. */
export const DISTANCE: Record<InkOrigin, readonly [number, number]> = {
	center: [60, 110],
	edge: [14, 36],
};
/** Edge particles leave within ± this many degrees of the outward normal. */
export const EDGE_SPREAD = 35;
/** Animation duration range, in ms. */
export const DURATION = [900, 1600] as const;

const between = (random: Random, min: number, max: number): number =>
	min + random() * (max - min);

/** Raises both bounds to `MIN_PARTICLE_SIZE` and keeps `max ≥ min`. */
export function clampParticleSize([min, max]: ParticleSize): ParticleSize {
	const low = Math.max(MIN_PARTICLE_SIZE, min);
	return [low, Math.max(low, max)];
}

/**
 * Random point of a `width × height` outline, weighted by side length,
 * in % of the box, with the side's outward normal in degrees (screen axes: y down).
 */
export function edgePoint(
	width: number,
	height: number,
	random: Random = Math.random,
): { x: number; y: number; normal: number } {
	const w = width;
	const h = height;
	const along = between(random, 0, 2 * (w + h));
	if (w + h === 0 || along < w) {
		return { x: w ? (along / w) * 100 : random() * 100, y: 0, normal: -90 };
	}
	if (along < w + h) {
		return { x: 100, y: ((along - w) / h) * 100, normal: 0 };
	}
	if (along < 2 * w + h) {
		return { x: ((along - w - h) / w) * 100, y: 100, normal: 90 };
	}
	return { x: 0, y: ((along - 2 * w - h) / h) * 100, normal: 180 };
}

export interface ParticleOptions {
	origin: InkOrigin;
	particleSize: ParticleSize;
	/** Blob size, in px. */
	width: number;
	height: number;
}

export function createParticle(
	{ origin, particleSize, width, height }: ParticleOptions,
	random: Random = Math.random,
): Particle {
	const start =
		origin === 'edge'
			? edgePoint(width, height, random)
			: { x: 50, y: 50, normal: null };
	const angle =
		start.normal === null
			? between(random, 0, 360)
			: start.normal + between(random, -EDGE_SPREAD, EDGE_SPREAD);
	return {
		x: start.x,
		y: start.y,
		angle: Math.round(angle),
		distance: Math.round(between(random, ...DISTANCE[origin])),
		size: Math.round(between(random, ...clampParticleSize(particleSize))),
		duration: Math.round(between(random, ...DURATION)),
	};
}
