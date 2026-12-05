import { describe, it, expect } from 'vitest';
import { parseTemplate, RoomTemplate, transposeTemplate } from './RoomTemplate';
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

const variants = ROOM_TEMPLATES.flatMap((template) => [
	{ label: template.name, template },
	{
		label: `${template.name} (transposed)`,
		template: transposeTemplate(template),
	},
]);

describe('world/rooms/RoomTemplate', () => {
	it('rejects torches on front walls', () => {
		expect(() =>
			parseTemplate({
				name: 'bad',
				weight: 1,
				layout: ['#+#', '#.#', '###'],
				props: ['...', '...', '.t.'],
			}),
		).toThrow(/back walls/);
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

	it('transposing twice gives the original template', () => {
		for (const template of ROOM_TEMPLATES) {
			expect(transposeTemplate(transposeTemplate(template))).toEqual(template);
		}
	});

	it('swaps stair directions when transposing', () => {
		const dais = ROOM_TEMPLATES.find((template) => template.name === 'dais')!;
		const facings = (template: RoomTemplate) =>
			template.tiles
				.filter((tile) => tile.kind === TileKind.Stairs)
				.map((tile) => tile.facing);
		expect(facings(dais)).toEqual(['N']);
		expect(facings(transposeTemplate(dais))).toEqual(['W']);
	});

	describe.each(variants)('$label', ({ template }) => {
		it('keeps torches on back walls', () => {
			template.tiles.forEach((tile, index) => {
				if (tile.props.includes(Prop.Torch)) {
					const x = index % template.width;
					const y = Math.floor(index / template.width);
					expect(x === 0 || y === 0).toBe(true);
				}
			});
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
