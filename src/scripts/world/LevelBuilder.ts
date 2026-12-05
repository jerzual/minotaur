import EasyStar from 'easystarjs';
import {
	EXTRA_CONNECTION_CHANCE,
	GAP_BETWEEN_ROOMS,
	LEVEL_MARGIN,
	ROOM_ATTEMPTS,
	ROOM_NUMBER,
	RUBBLE_CHANCE,
} from '../Constants';
import Level from '../model/Level';
import Room, { Point } from '../model/Room';
import Seed from '../model/Seed';
import { Prop, TileKind } from '../model/Tile';
import RNG from '../utils/rng';
import { RoomTemplate, transposeTemplate } from './rooms/RoomTemplate';
import { ROOM_TEMPLATES } from './rooms/templates';

/** EasyStar grid values. */
enum Cell {
	Blocked = 0,
	Rock,
	Corridor,
	/** the two doors being connected */
	Endpoint,
}

const CELL_COSTS: Partial<Record<Cell, number>> = {
	[Cell.Rock]: 2,
	[Cell.Corridor]: 1,
	[Cell.Endpoint]: 1,
};

const manhattan = (a: Point, b: Point) =>
	Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const center = (room: Room): Point => ({
	x: room.left + room.width / 2,
	y: room.top + room.height / 2,
});

class LevelBuilder {
	public seed: Seed;
	public rng: RNG;
	public difficulty = 1;
	private width = 40;
	private height = 28;
	private level!: Level;

	constructor(seed: Seed) {
		this.seed = seed;
		this.rng = seed.rng;
	}
	withSize(width: number, height: number) {
		this.width = width;
		this.height = height;
	}
	withDifficulty(index: number) {
		this.difficulty = index;
	}

	pickTemplate(): RoomTemplate {
		const total = ROOM_TEMPLATES.reduce(
			(sum, template) => sum + template.weight,
			0,
		);
		let roll = this.rng.uniform() * total;
		const template =
			ROOM_TEMPLATES.find((candidate) => (roll -= candidate.weight) < 0) ??
			ROOM_TEMPLATES[ROOM_TEMPLATES.length - 1];
		return this.rng.uniform() < 0.5 ? transposeTemplate(template) : template;
	}

	createRooms(max = 6) {
		const roomCount = this.rng.random(ROOM_NUMBER, ROOM_NUMBER + max);
		for (let n = 0; n < roomCount; n++) {
			const template = this.pickTemplate();
			const maxLeft = this.width - template.width - LEVEL_MARGIN;
			const maxTop = this.height - template.height - LEVEL_MARGIN;
			if (maxLeft < LEVEL_MARGIN || maxTop < LEVEL_MARGIN) {
				continue;
			}
			//to avoid infinite locking with random position, limit the number of attempts.
			for (let a = 0; a < ROOM_ATTEMPTS; a++) {
				const left = this.rng.random(LEVEL_MARGIN, maxLeft + 1);
				const top = this.rng.random(LEVEL_MARGIN, maxTop + 1);
				if (this.canBePlaced(left, top, template)) {
					this.placeRoom(left, top, template);
					break;
				}
			}
		}
	}

	canBePlaced(left: number, top: number, template: RoomTemplate) {
		for (
			let y = top - GAP_BETWEEN_ROOMS;
			y < top + template.height + GAP_BETWEEN_ROOMS;
			y++
		) {
			for (
				let x = left - GAP_BETWEEN_ROOMS;
				x < left + template.width + GAP_BETWEEN_ROOMS;
				x++
			) {
				if (this.level.get(x, y)?.roomId !== undefined) {
					return false;
				}
			}
		}
		return true;
	}

	placeRoom(left: number, top: number, template: RoomTemplate) {
		const id = this.level.rooms.length;
		for (let y = 0; y < template.height; y++) {
			for (let x = 0; x < template.width; x++) {
				const tile = template.tiles[y * template.width + x];
				this.level.set(left + x, top + y, {
					...tile,
					props: [...tile.props],
					roomId: id,
				});
			}
		}
		this.level.rooms.push({
			id,
			template: template.name,
			left,
			top,
			width: template.width,
			height: template.height,
			doorCandidates: template.doorCandidates.map(({ x, y }) => ({
				x: left + x,
				y: top + y,
			})),
			doors: [],
		});
	}

	/** Minimum spanning tree over room centers, plus a few random loops. */
	roomConnections(): [Room, Room][] {
		const rooms = this.level.rooms;
		if (rooms.length < 2) return [];

		const connected = new Set<Room>([rooms[0]]);
		const edges: [Room, Room][] = [];
		while (connected.size < rooms.length) {
			let best: [Room, Room] | undefined;
			let bestDistance = Infinity;
			for (const from of connected) {
				for (const to of rooms) {
					if (connected.has(to)) continue;
					const distance = manhattan(center(from), center(to));
					if (distance < bestDistance) {
						bestDistance = distance;
						best = [from, to];
					}
				}
			}
			connected.add(best![1]);
			edges.push(best!);
		}

		for (let i = 0; i < rooms.length; i++) {
			for (let j = i + 1; j < rooms.length; j++) {
				const inTree = edges.some(
					([a, b]) =>
						(a === rooms[i] && b === rooms[j]) ||
						(a === rooms[j] && b === rooms[i]),
				);
				if (!inTree && this.rng.uniform() < EXTRA_CONNECTION_CHANCE) {
					edges.push([rooms[i], rooms[j]]);
				}
			}
		}
		return edges;
	}

	connectRooms() {
		for (const [a, b] of this.roomConnections()) {
			const [doorA, doorB] = a.doorCandidates
				.flatMap((doorA) =>
					b.doorCandidates.map((doorB) => [doorA, doorB] as const),
				)
				.sort((p, q) => manhattan(p[0], p[1]) - manhattan(q[0], q[1]))[0];

			const path = this.findPath(doorA, doorB);
			if (path) {
				this.digCorridor(path);
				this.openDoor(a, path[0]);
				this.openDoor(b, path[path.length - 1]);
			}
		}
	}

	findPath(doorA: Point, doorB: Point): Point[] | null {
		const { width, height } = this.level;
		const grid: number[][] = [];
		for (let y = 0; y < height; y++) {
			grid[y] = [];
			for (let x = 0; x < width; x++) {
				const tile = this.level.get(x, y)!;
				grid[y][x] =
					tile.roomId !== undefined
						? Cell.Blocked
						: tile.kind === TileKind.Floor
							? Cell.Corridor
							: Cell.Rock;
			}
		}
		grid[doorA.y][doorA.x] = Cell.Endpoint;
		grid[doorB.y][doorB.x] = Cell.Endpoint;

		const easystar = new EasyStar.js();
		// synchronous: corridors must be dug before build() returns.
		easystar.enableSync();
		easystar.setGrid(grid);
		easystar.setAcceptableTiles(Object.keys(CELL_COSTS).map(Number));
		for (const [cell, cost] of Object.entries(CELL_COSTS)) {
			easystar.setTileCost(Number(cell), cost);
		}

		let result: Point[] | null = null;
		easystar.findPath(doorA.x, doorA.y, doorB.x, doorB.y, (path) => {
			result = path;
		});
		easystar.calculate();
		return result;
	}

	digCorridor(path: Point[]) {
		for (const { x, y } of path) {
			const tile = this.level.get(x, y)!;
			if (tile.roomId === undefined) {
				tile.kind = TileKind.Floor;
				tile.height = 0;
			}
		}
	}

	openDoor(room: Room, door: Point) {
		this.level.get(door.x, door.y)!.kind = TileKind.Door;
		if (!room.doors.some(({ x, y }) => x === door.x && y === door.y)) {
			room.doors.push(door);
		}
	}

	scatterRubble() {
		for (const tile of this.level.tiles) {
			if (
				tile.kind === TileKind.Floor &&
				tile.roomId === undefined &&
				this.rng.uniform() < RUBBLE_CHANCE
			) {
				tile.props.push(Prop.Rubble);
			}
		}
	}

	build() {
		this.level = new Level({
			seed: this.seed.string,
			width: this.width,
			height: this.height,
		});
		this.createRooms();
		this.connectRooms();
		this.scatterRubble();
		this.level.index = this.difficulty;
		return this.level;
	}
}
export default LevelBuilder;
