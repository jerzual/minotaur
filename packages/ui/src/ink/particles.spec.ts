import { describe, expect, it } from 'vitest';
import {
	clampParticleSize,
	createParticle,
	DISTANCE,
	DURATION,
	EDGE_SPREAD,
	edgePoint,
	MIN_PARTICLE_SIZE,
	type Random,
} from './particles';

/** Deterministic random from a list of values in [0, 1). */
const sequence = (...values: number[]): Random => {
	let i = 0;
	return () => values[i++ % values.length]!;
};

/** Small seeded PRNG (mulberry32) for property-style checks. */
function seeded(seed: number): Random {
	return () => {
		seed |= 0;
		seed = (seed + 0x6d2b79f5) | 0;
		let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

describe('clampParticleSize', () => {
	it('raises both bounds to the minimum the goo filter keeps', () => {
		expect(clampParticleSize([4, 6])).toEqual([10, 10]);
		expect(clampParticleSize([4, 18])).toEqual([10, 18]);
	});

	it('keeps sizes that are already large enough', () => {
		expect(clampParticleSize([12, 20])).toEqual([12, 20]);
	});

	it('keeps max ≥ min', () => {
		expect(clampParticleSize([20, 12])).toEqual([20, 20]);
	});
});

describe('edgePoint', () => {
	it('walks the outline clockwise from the top-left corner', () => {
		// 100 × 50 box: perimeter 300; top 0–100, right 100–150, bottom 150–250, left 250–300.
		expect(edgePoint(100, 50, sequence(0.1))).toEqual({
			x: 30,
			y: 0,
			normal: -90,
		});
		expect(edgePoint(100, 50, sequence(0.4))).toEqual({
			x: 100,
			y: 40,
			normal: 0,
		});
		expect(edgePoint(100, 50, sequence(0.6))).toEqual({
			x: 30,
			y: 100,
			normal: 90,
		});
		expect(edgePoint(100, 50, sequence(0.9))).toEqual({
			x: 0,
			y: 40,
			normal: 180,
		});
	});

	it('always lands on the outline', () => {
		const random = seeded(1);
		for (let i = 0; i < 500; i++) {
			const { x, y } = edgePoint(80, 30, random);
			expect(x === 0 || x === 100 || y === 0 || y === 100).toBe(true);
			expect(x).toBeGreaterThanOrEqual(0);
			expect(x).toBeLessThanOrEqual(100);
			expect(y).toBeGreaterThanOrEqual(0);
			expect(y).toBeLessThanOrEqual(100);
		}
	});

	it('picks sides in proportion to their length', () => {
		const random = seeded(2);
		let horizontal = 0;
		const samples = 4000;
		for (let i = 0; i < samples; i++) {
			const { normal } = edgePoint(300, 100, random);
			if (normal === -90 || normal === 90) horizontal++;
		}
		// top + bottom = 600 of an 800px outline
		expect(horizontal / samples).toBeCloseTo(0.75, 1);
	});

	it('handles an empty box', () => {
		const point = edgePoint(0, 0, sequence(0.5));
		expect(point.y).toBe(0);
		expect(point.x).toBeGreaterThanOrEqual(0);
		expect(point.x).toBeLessThanOrEqual(100);
	});
});

describe('createParticle', () => {
	const box = { width: 120, height: 40 };

	it('starts centre particles in the middle, in any direction', () => {
		const random = seeded(3);
		for (let i = 0; i < 200; i++) {
			const p = createParticle(
				{ origin: 'center', particleSize: [10, 18], ...box },
				random,
			);
			expect([p.x, p.y]).toEqual([50, 50]);
			expect(p.angle).toBeGreaterThanOrEqual(0);
			expect(p.angle).toBeLessThanOrEqual(360);
			expect(p.distance).toBeGreaterThanOrEqual(DISTANCE.center[0]);
			expect(p.distance).toBeLessThanOrEqual(DISTANCE.center[1]);
		}
	});

	it('sends edge particles outward, within the spread of the side normal', () => {
		const random = seeded(4);
		for (let i = 0; i < 500; i++) {
			const p = createParticle(
				{ origin: 'edge', particleSize: [10, 18], ...box },
				random,
			);
			const normal = p.y === 0 ? -90 : p.x === 100 ? 0 : p.y === 100 ? 90 : 180;
			expect(Math.abs(p.angle - normal)).toBeLessThanOrEqual(EDGE_SPREAD);
			expect(p.distance).toBeGreaterThanOrEqual(DISTANCE.edge[0]);
			expect(p.distance).toBeLessThanOrEqual(DISTANCE.edge[1]);
		}
	});

	it('never makes particles the filter would erase', () => {
		const random = seeded(5);
		for (let i = 0; i < 200; i++) {
			const p = createParticle(
				{ origin: 'center', particleSize: [2, 6], ...box },
				random,
			);
			expect(p.size).toBeGreaterThanOrEqual(MIN_PARTICLE_SIZE);
		}
	});

	it('keeps durations in range', () => {
		const random = seeded(6);
		for (let i = 0; i < 200; i++) {
			const { duration } = createParticle(
				{ origin: 'edge', particleSize: [10, 18], ...box },
				random,
			);
			expect(duration).toBeGreaterThanOrEqual(DURATION[0]);
			expect(duration).toBeLessThanOrEqual(DURATION[1]);
		}
	});
});
