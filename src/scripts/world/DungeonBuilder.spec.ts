import { describe, it, expect } from 'vitest';
import DungeonBuilder from './DungeonBuilder';
import Seed from '../model/Seed';
import { reachableFrom } from '../model/reachability';
import { TileKind } from '../model/Tile';

const SEEDS = [
	'MINOTAUR',
	'LABYRINT',
	'ABCD1234',
	'DAEDALUS',
	'THESEUS1',
	'ARIADNE2',
];

const build = (seed: string) =>
	new DungeonBuilder(new Seed({ string: seed })).build();
const levels = SEEDS.flatMap((seed) =>
	build(seed).levels.map((level) => ({
		label: `${seed} level ${level.index}`,
		level,
	})),
);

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

	describe.each(levels)('$label', ({ level }) => {
		it('places several rooms', () => {
			expect(level.rooms.length).toBeGreaterThanOrEqual(3);
		});

		it('connects every room', () => {
			const start = level.rooms[0].doors[0];
			const reachable = reachableFrom(
				level.width,
				level.height,
				(x, y) => level.get(x, y)!,
				start,
			);
			for (const room of level.rooms) {
				expect(room.doors.length).toBeGreaterThan(0);
				for (const door of room.doors) {
					expect(reachable.has(door.y * level.width + door.x)).toBe(true);
				}
			}
		});

		it('only opens door candidates', () => {
			for (const room of level.rooms) {
				for (const candidate of room.doorCandidates) {
					const opened = room.doors.some(
						({ x, y }) => x === candidate.x && y === candidate.y,
					);
					expect(level.get(candidate.x, candidate.y)!.kind).toBe(
						opened ? TileKind.Door : TileKind.Wall,
					);
				}
			}
		});

		it('keeps corridors flat', () => {
			level.tiles
				.filter(
					(tile) => tile.roomId === undefined && tile.kind !== TileKind.Rock,
				)
				.forEach((tile) => {
					expect(tile.kind).toBe(TileKind.Floor);
					expect(tile.height).toBe(0);
				});
		});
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
