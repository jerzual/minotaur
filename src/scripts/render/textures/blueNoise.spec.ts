import { describe, expect, it } from 'vitest';
import { blueNoise } from './blueNoise';

const SIZE = 32;
const ranks = blueNoise(SIZE);

describe('render/textures/blueNoise', () => {
	it('ranks every pixel exactly once', () => {
		const sorted = Array.from(ranks).sort((a, b) => a - b);
		expect(sorted).toEqual(Array.from({ length: SIZE * SIZE }, (_, i) => i));
	});

	it('is deterministic for a given seed', () => {
		expect(blueNoise(SIZE)).toEqual(ranks);
		expect(blueNoise(SIZE, 2)).not.toEqual(ranks);
	});

	it.each([1 / 16, 1 / 8])(
		'spreads the darkest %s of pixels without touching neighbours',
		(fraction) => {
			const threshold = SIZE * SIZE * fraction;
			const on = (x: number, y: number) =>
				ranks[((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE)] < threshold;
			for (let y = 0; y < SIZE; y++) {
				for (let x = 0; x < SIZE; x++) {
					if (!on(x, y)) continue;
					expect([on(x + 1, y), on(x, y + 1)]).toEqual([false, false]);
				}
			}
		},
	);

	it('keeps every 8×8 window close to the average density', () => {
		const threshold = (SIZE * SIZE) / 4;
		for (let wy = 0; wy < SIZE; wy += 8) {
			for (let wx = 0; wx < SIZE; wx += 8) {
				let count = 0;
				for (let y = wy; y < wy + 8; y++) {
					for (let x = wx; x < wx + 8; x++) {
						if (ranks[y * SIZE + x] < threshold) count++;
					}
				}
				expect(count).toBeGreaterThanOrEqual(12);
				expect(count).toBeLessThanOrEqual(20);
			}
		}
	});
});
