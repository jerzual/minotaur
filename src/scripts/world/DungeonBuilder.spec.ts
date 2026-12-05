import { describe, it, expect } from 'vitest';
import DungeonBuilder from './DungeonBuilder';
import Seed from '../model/Seed';

const build = (seed: string) =>
	new DungeonBuilder(new Seed({ string: seed })).build();

describe('world/DungeonBuilder', () => {
	it('is deterministic for a given seed', () => {
		const first = build('MINOTAUR').levels.map((level) => level.toAscii());
		const second = build('MINOTAUR').levels.map((level) => level.toAscii());
		expect(second).toEqual(first);
	});

	it('gives different dungeons for different seeds', () => {
		expect(build('MINOTAUR').levels[0].toAscii()).not.toEqual(
			build('LABYRINT').levels[0].toAscii(),
		);
	});

	it('digs corridors before build() returns', () => {
		const level = build('MINOTAUR').levels[0];
		const corridorTiles = level.tiles
			.flat()
			.filter((tile) => !tile.isPlaced && !tile.isBlock);
		expect(corridorTiles.length).toBeGreaterThan(0);
	});

	it('keeps doors inside their room outline', () => {
		for (const level of build('MINOTAUR').levels) {
			for (const room of level.rooms) {
				for (const door of room.doors) {
					expect(door.isPlaced).toBe(true);
					const onCorner =
						(door.x === room.left || door.x === room.left + room.width - 1) &&
						(door.y === room.top || door.y === room.top + room.height - 1);
					expect(onCorner).toBe(false);
				}
			}
		}
	});

	it.each(['MINOTAUR', 'LABYRINT', 'ABCD1234'])(
		'matches the snapshot for seed %s',
		(seed) => {
			expect(
				build(seed)
					.levels.map((level) => level.toAscii())
					.join('\n\n'),
			).toMatchSnapshot();
		},
	);
});
