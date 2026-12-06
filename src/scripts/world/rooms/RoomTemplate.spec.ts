import { describe, it, expect } from 'vitest';
import {
	mirrorTemplate,
	ORIENTATIONS,
	orientTemplate,
	parseTemplate,
	RoomTemplate,
	rotateTemplate,
} from './RoomTemplate';
import { ROOM_TEMPLATES } from './templates';
import { reachableFrom } from '../../model/reachability';
import { DIRECTIONS, Prop, TileKind } from '../../model/Tile';

/** Template with its door candidates opened, as the level builder would do. */
function opened(template: RoomTemplate) {
	const tiles = template.tiles.map((tile) => ({ ...tile }));
	for (const { x, y } of template.doorCandidates) {
		tiles[y * template.width + x].kind = TileKind.Door;
	}
	return (x: number, y: number) => tiles[y * template.width + x];
}

const variants = ROOM_TEMPLATES.flatMap((template) =>
	Array.from({ length: ORIENTATIONS }, (_, orientation) => ({
		label: `${template.name} (orientation ${orientation})`,
		template: orientTemplate(template, orientation),
	})),
);

const facings = (template: RoomTemplate) =>
	template.tiles
		.filter((tile) => tile.kind === TileKind.Stairs)
		.map((tile) => tile.facing);

describe('world/rooms/RoomTemplate', () => {
	it('accepts torches on any wall', () => {
		expect(() =>
			parseTemplate({
				name: 'ok',
				weight: 1,
				layout: ['#+#', '#.#', '###'],
				props: ['...', 't..', '.t.'],
			}),
		).not.toThrow();
	});

	it.each([
		['on the floor', ['...', '.t.', '...']],
		['on a corner', ['t..', '...', '...']],
		['on a door candidate', ['.t.', '...', '...']],
	])('rejects torches %s', (_, props) => {
		expect(() =>
			parseTemplate({
				name: 'bad',
				weight: 1,
				layout: ['#+#', '#.#', '###'],
				props,
			}),
		).toThrow(/torches go on walls/);
	});

	it('rejects door candidates on corners', () => {
		expect(() =>
			parseTemplate({ name: 'bad', weight: 1, layout: ['+##', '#.#', '###'] }),
		).toThrow(/corner/);
	});

	it('rejects open outlines', () => {
		expect(() =>
			parseTemplate({ name: 'bad', weight: 1, layout: ['#+#', '...', '###'] }),
		).toThrow(/outline/);
	});

	it('gives back the original after four turns or two mirrors', () => {
		for (const template of ROOM_TEMPLATES) {
			const turned = [1, 2, 3, 4].reduce(rotateTemplate, template);
			expect(turned).toEqual(template);
			expect(mirrorTemplate(mirrorTemplate(template))).toEqual(template);
		}
	});

	it('turns stairs with the room', () => {
		const dais = ROOM_TEMPLATES.find((template) => template.name === 'dais')!;
		expect(
			Array.from({ length: ORIENTATIONS }, (_, orientation) =>
				facings(orientTemplate(dais, orientation)),
			).flat(),
		).toEqual(['N', 'E', 'S', 'W', 'N', 'E', 'S', 'W']);
		const sideways = rotateTemplate(dais);
		expect(facings(mirrorTemplate(sideways))).toEqual(['W']);
	});

	describe.each(variants)('$label', ({ template }) => {
		it('keeps torches on walls and door candidates on the outline', () => {
			template.tiles.forEach((tile, index) => {
				if (tile.props.includes(Prop.Torch)) {
					expect(tile.kind).toBe(TileKind.Wall);
				}
			});
			for (const { x, y } of template.doorCandidates) {
				const onEdgeX = x === 0 || x === template.width - 1;
				const onEdgeY = y === 0 || y === template.height - 1;
				expect(onEdgeX !== onEdgeY).toBe(true);
				expect(template.tiles[y * template.width + x].kind).toBe(TileKind.Wall);
			}
		});

		it('connects every door candidate to the others', () => {
			const [first, ...others] = template.doorCandidates;
			const reachable = reachableFrom(
				template.width,
				template.height,
				opened(template),
				first,
			);
			for (const { x, y } of others) {
				expect(reachable.has(y * template.width + x)).toBe(true);
			}
		});

		it('leaves every chest reachable from a door', () => {
			const tileAt = opened(template);
			const reachable = reachableFrom(
				template.width,
				template.height,
				tileAt,
				template.doorCandidates[0],
			);
			template.tiles.forEach((tile, index) => {
				if (!tile.props.includes(Prop.Chest)) return;
				const x = index % template.width;
				const y = Math.floor(index / template.width);
				const reachableNeighbour = Object.values(DIRECTIONS).some(
					(dir) =>
						tileAt(x + dir.x, y + dir.y).height === tile.height &&
						reachable.has((y + dir.y) * template.width + x + dir.x),
				);
				expect(reachableNeighbour).toBe(true);
			});
		});
	});
});
