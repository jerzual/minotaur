import { describe, expect, it } from 'vitest';
import type { BufferGeometry } from 'three';
import Level from '../model/Level';
import Seed from '../model/Seed';
import { TileKind } from '../model/Tile';
import DungeonBuilder from '../world/DungeonBuilder';
import { parseTemplate } from '../world/rooms/RoomTemplate';
import {
	DEFAULT_DIMENSIONS,
	FaceType,
	findIslands,
	meshLevel,
} from './LevelMesher';

const FLAT = { baseWobble: 0 };
const { baseDepth, wallHeight, frontWallHeight, stepHeight } =
	DEFAULT_DIMENSIONS;

/** A level holding one room built from an ASCII layout, at (1, 1), plus optional corridor tiles. */
function roomLevel(layout: string[], corridor: [number, number][] = []) {
	const template = parseTemplate({ name: 'test', weight: 1, layout });
	const level = new Level({
		seed: 'TESTSEED',
		width: template.width + 4,
		height: template.height + 4,
	});
	template.tiles.forEach((tile, index) => {
		const x = 1 + (index % template.width);
		const y = 1 + Math.floor(index / template.width);
		level.set(x, y, { ...tile, props: [...tile.props], roomId: 0 });
	});
	level.rooms.push({
		id: 0,
		template: 'test',
		left: 1,
		top: 1,
		width: template.width,
		height: template.height,
		doorCandidates: [],
		doors: [],
	});
	for (const [x, y] of corridor) {
		level.set(x, y, { kind: TileKind.Floor, height: 0, props: [] });
	}
	return level;
}

/** Signed volume (divergence theorem). Only translation-invariant if the surface is closed. */
function volume(geometry: BufferGeometry, offset = [0, 0, 0]) {
	const position = geometry.getAttribute('position');
	const index = geometry.getIndex()!;
	const vertex = (i: number) => [
		position.getX(i) + offset[0],
		position.getY(i) + offset[1],
		position.getZ(i) + offset[2],
	];
	let total = 0;
	for (let t = 0; t < index.count; t += 3) {
		const [a, b, c] = [0, 1, 2].map((k) => vertex(index.getX(t + k)));
		total +=
			a[0] * (b[1] * c[2] - b[2] * c[1]) -
			a[1] * (b[0] * c[2] - b[2] * c[0]) +
			a[2] * (b[0] * c[1] - b[1] * c[0]);
	}
	return total / 6;
}

/** Height of the upward faces whose centre is over tile (x, y). */
function topHeights(geometry: BufferGeometry, x: number, y: number) {
	const position = geometry.getAttribute('position');
	const normal = geometry.getAttribute('normal');
	const heights = new Set<number>();
	for (let q = 0; q < position.count; q += 4) {
		if (normal.getY(q) !== 1) continue;
		let cx = 0;
		let cz = 0;
		for (let k = 0; k < 4; k++) {
			cx += position.getX(q + k) / 4;
			cz += position.getZ(q + k) / 4;
		}
		if (Math.floor(cx) === x && Math.floor(cz) === y) {
			heights.add(Math.round(position.getY(q) * 1e5) / 1e5);
		}
	}
	return [...heights].sort((a, b) => a - b);
}

/** AO values of the top face over tile (x, y) at floor height. */
function floorAO(geometry: BufferGeometry, x: number, y: number) {
	const position = geometry.getAttribute('position');
	const normal = geometry.getAttribute('normal');
	const ao = geometry.getAttribute('ao');
	for (let q = 0; q < position.count; q += 4) {
		if (
			normal.getY(q) === 1 &&
			position.getY(q) === 0 &&
			Math.min(position.getX(q), position.getX(q + 2)) === x &&
			Math.min(position.getZ(q), position.getZ(q + 2)) === y
		) {
			return [0, 1, 2, 3].map((k) => ao.getX(q + k));
		}
	}
	throw new Error(`no floor top at ${x},${y}`);
}

const ROOM = [
	'##+##', //
	'#...#',
	'#...#',
	'#...#',
	'#####',
];

describe('render/LevelMesher', () => {
	it('splits rooms and corridor runs into islands', () => {
		const level = roomLevel(ROOM, [
			[3, 0],
			[7, 2],
			[7, 3],
		]);
		const islands = findIslands(level);
		expect(islands.map((island) => island.roomId)).toEqual([
			0,
			undefined,
			undefined,
		]);
		expect(islands.map((island) => island.tiles.length)).toEqual([25, 1, 2]);
	});

	it('gives a closed, outward-facing shell of the right volume', () => {
		const [{ geometry }] = meshLevel(roomLevel(ROOM), { dimensions: FLAT });
		// 9 back-wall tiles, 7 front-wall tiles, 9 floor tiles
		const expected =
			9 * (baseDepth + wallHeight) +
			7 * (baseDepth + frontWallHeight) +
			9 * baseDepth;
		expect(volume(geometry)).toBeCloseTo(expected, 5);
		expect(volume(geometry, [37, -11, 5])).toBeCloseTo(expected, 5);
	});

	it('handles pits, bridges, raised floors, stairs, pillars and lintels', () => {
		const level = roomLevel([
			'##+####', //
			'#.:::.#',
			'#..^O.#',
			'#_=___#',
			'#######',
		]);
		level.get(3, 1)!.kind = TileKind.Door;
		const [{ geometry }] = meshLevel(level, { dimensions: FLAT });
		expect(volume(geometry, [3, 7, -2])).toBeCloseTo(volume(geometry), 5);

		expect(topHeights(geometry, 3, 1)).toEqual([0, wallHeight]); // door + lintel
		expect(topHeights(geometry, 3, 2)).toEqual([stepHeight]); // raised floor
		expect(topHeights(geometry, 5, 3)).toEqual([wallHeight]); // pillar
		expect(topHeights(geometry, 2, 4)).toEqual([-stepHeight]); // pit
		expect(topHeights(geometry, 3, 4)).toEqual([-stepHeight, 0]); // bridge over the pit
		expect(topHeights(geometry, 4, 3)).toEqual(
			[1, 2, 3, 4].map((i) => (i / 4) * stepHeight),
		); // stairs
	});

	it('cuts away the walls facing the camera', () => {
		const [{ geometry }] = meshLevel(roomLevel(ROOM));
		expect(topHeights(geometry, 1, 3)).toEqual([wallHeight]); // west wall
		expect(topHeights(geometry, 3, 1)).toEqual([wallHeight]); // north wall
		expect(topHeights(geometry, 5, 3)).toEqual([frontWallHeight]); // east wall
		expect(topHeights(geometry, 3, 5)).toEqual([frontWallHeight]); // south wall
	});

	it('bakes ambient occlusion into floor corners next to walls', () => {
		const [{ geometry }] = meshLevel(roomLevel(ROOM));
		expect(floorAO(geometry, 3, 3)).toEqual([1, 1, 1, 1]);
		// north-west corner of the room: walls on both sides of the corner
		expect(Math.min(...floorAO(geometry, 2, 2))).toBeLessThan(0.5);
	});

	it('tags faces and islands', () => {
		const level = roomLevel(ROOM, [[3, 0]]);
		const meshes = meshLevel(level);
		meshes.forEach(({ island, geometry }) => {
			const objectId = geometry.getAttribute('objectId');
			const hash = geometry.getAttribute('tileHash');
			for (let i = 0; i < objectId.count; i++) {
				expect(objectId.getX(i)).toBe(island.id + 1);
				expect(hash.getX(i)).toBeGreaterThanOrEqual(0);
				expect(hash.getX(i)).toBeLessThan(1);
			}
		});
		const types = new Set(meshes[0].geometry.getAttribute('faceType').array);
		expect([...types].sort()).toEqual(Object.values(FaceType).sort());
	});

	it('leaves unrevealed islands out', () => {
		const level = roomLevel(ROOM, [[3, 0]]);
		const meshes = meshLevel(level, {
			isRevealed: (island) => island.roomId === undefined,
		});
		expect(meshes.map(({ island }) => island.roomId)).toEqual([undefined]);
	});

	describe.each(['MINOTAUR', 'LABYRINT', 'DAEDALUS'])('seed %s', (seed) => {
		const dungeon = new DungeonBuilder(new Seed({ string: seed })).build();

		it.each(dungeon.levels.map((level) => [level.index, level] as const))(
			'level %i meshes into closed islands covering every tile',
			(_, level) => {
				const meshes = meshLevel(level);
				const meshed = meshes.flatMap(({ island }) => island.tiles);
				const dug = level.tiles.filter((tile) => tile.kind !== TileKind.Rock);
				expect(meshed.length).toBe(dug.length);
				for (const { geometry } of meshes) {
					const v = volume(geometry);
					expect(v).toBeGreaterThan(0);
					expect(volume(geometry, [13, -7, 29])).toBeCloseTo(v, 3);
				}
			},
		);

		it('is deterministic', () => {
			const again = new DungeonBuilder(new Seed({ string: seed })).build();
			const positions = (level: Level) =>
				meshLevel(level).map(({ geometry }) =>
					Array.from(geometry.getAttribute('position').array),
				);
			expect(positions(again.levels[0])).toEqual(positions(dungeon.levels[0]));
		});
	});
});
