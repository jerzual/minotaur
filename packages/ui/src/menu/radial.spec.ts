import { describe, expect, it } from 'vitest';
import { FULL_CIRCLE, outwardSide, radialAngles } from './radial';

describe('radialAngles', () => {
	it('spaces items evenly on a full circle, first on top', () => {
		expect(radialAngles(4, FULL_CIRCLE)).toEqual([-90, 0, 90, 180]);
		expect(radialAngles(5, FULL_CIRCLE)).toEqual([-90, -18, 54, 126, 198]);
	});

	it('puts the ends of a partial arc on its first and last items', () => {
		expect(radialAngles(3, [0, 90])).toEqual([0, 45, 90]);
		expect(radialAngles(4, [180, 270])).toEqual([180, 210, 240, 270]);
	});

	it('follows the arc direction', () => {
		expect(radialAngles(3, [90, 0])).toEqual([90, 45, 0]);
		expect(radialAngles(4, [0, -360])).toEqual([0, -90, -180, -270]);
	});

	it('centres a single item on its arc', () => {
		expect(radialAngles(1, [0, 90])).toEqual([45]);
	});

	it('returns nothing for no items', () => {
		expect(radialAngles(0, FULL_CIRCLE)).toEqual([]);
	});
});

describe('outwardSide', () => {
	it('points away from the centre', () => {
		expect(outwardSide(0)).toBe('right');
		expect(outwardSide(90)).toBe('below');
		expect(outwardSide(180)).toBe('left');
		expect(outwardSide(-90)).toBe('above');
		expect(outwardSide(270)).toBe('above');
	});

	it('prefers the horizontal side on the diagonals', () => {
		expect(outwardSide(45)).toBe('right');
		expect(outwardSide(135)).toBe('left');
	});
});
