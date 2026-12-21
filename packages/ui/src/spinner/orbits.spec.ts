import { describe, expect, it } from 'vitest';
import { createOrbits, ORBIT_RANGES, type Random } from './orbits';

function seeded(seed: number): Random {
	return () => {
		seed = (seed * 16807) % 2147483647;
		return (seed - 1) / 2147483646;
	};
}

const within = (value: number, [min, max]: readonly [number, number]) =>
	value >= min && value <= max;

describe('createOrbits', () => {
	it('makes three or four orbits, all within range', () => {
		const random = seeded(7);
		const counts = new Set<number>();
		for (let i = 0; i < 200; i++) {
			const orbits = createOrbits(random);
			counts.add(orbits.length);
			for (const orbit of orbits) {
				expect(within(orbit.radius, ORBIT_RANGES.radius)).toBe(true);
				expect(within(orbit.squash, ORBIT_RANGES.squash)).toBe(true);
				expect(within(orbit.tilt, ORBIT_RANGES.tilt)).toBe(true);
				expect(within(orbit.size, ORBIT_RANGES.size)).toBe(true);
				expect(within(orbit.duration, ORBIT_RANGES.duration)).toBe(true);
				expect(within(orbit.pulse, ORBIT_RANGES.pulse)).toBe(true);
				// starts somewhere along its first lap
				expect(orbit.delay).toBeLessThanOrEqual(0);
				expect(orbit.delay).toBeGreaterThanOrEqual(-orbit.duration);
			}
		}
		expect([...counts].sort()).toEqual([3, 4]);
	});

	it('keeps dots big enough for the goo filter at the smallest spinner', () => {
		expect(40 * ORBIT_RANGES.size[0]).toBeGreaterThanOrEqual(10);
	});

	it('runs some orbits backwards', () => {
		const random = seeded(11);
		const directions = new Set(
			Array.from({ length: 50 }, () => createOrbits(random))
				.flat()
				.map((orbit) => orbit.reverse),
		);
		expect(directions).toEqual(new Set([true, false]));
	});
});
