import { ROOM_ATTEMPTS, ROOM_NUMBER, GAP_BETWEEN_ROOMS } from '../Constants';
import Level from '../model/Level';
import Door from '../model/tiles/Door';
import buildRoom from './RoomBuilder';
import EasyStar from 'easystarjs';
import Seed from '../model/Seed';
import Room from '../model/Room';
import RNG from '../utils/rng';

class LevelBuilder {
	public seed: Seed;
	public rng: RNG;
	public level: Level;
	public difficulty: number;

	constructor(seed: Seed) {
		this.seed = seed;
		this.rng = seed.rng;
		this.level = new Level({ seed: seed.string });
		this.difficulty = 1;
	}
	withSize(width: number, height: number) {
		this.level.initialize(width, height);
	}
	withDifficulty(index: number) {
		this.difficulty = index;
	}
	createRooms(max = 6) {
		//todo max room number should depend on level.
		const roomCount = this.rng.random(ROOM_NUMBER, ROOM_NUMBER + max);
		for (let n = 0; n < roomCount; n++) {
			const room = buildRoom(this.rng, n);
			//to avoid infinite locking with random position, limit the number of attempts.
			for (let a = 0; a < ROOM_ATTEMPTS; a++) {
				room.left = this.rng.random(1, this.level.width - room.width - 1);
				room.top = this.rng.random(1, this.level.height - room.height - 1);
				if (this.canBePlaced(room)) {
					this.placeRoomInDungeon(room);
					this.digWalls(room);
					this.placeDoors(room);
					room.isPositioned = true;
					this.level.rooms.push(room);
					break;
				}
			}
		}
	}

	placeRoomInDungeon(room: Room) {
		for (let x = 0; x < room.width; x++) {
			for (let y = 0; y < room.height; y++) {
				const tile = this.level.tiles[room.left + x][room.top + y];
				tile.isPlaced = true;
				tile.isBlock = false;
			}
		}
	}

	canBePlaced(room: Room) {
		for (let x = -GAP_BETWEEN_ROOMS; x < room.width + GAP_BETWEEN_ROOMS; x++) {
			for (
				let y = -GAP_BETWEEN_ROOMS;
				y < room.height + GAP_BETWEEN_ROOMS;
				y++
			) {
				if (this.level.getTileAt(room.left + x, room.top + y)?.isPlaced) {
					return false;
				}
			}
		}
		return true;
	}

	digWalls(room: Room) {
		for (let x = 0; x < room.width; x++) {
			for (let y = 0; y < room.height; y++) {
				if (x == 0 || x == room.width - 1 || y == 0 || y == room.height - 1) {
					this.level.tiles[room.left + x][room.top + y].isWall = true;
				}
			}
		}
	}

	/** 1 to 3 doors, one per side (left, right, bottom), never on a corner. */
	placeDoors(room: Room) {
		const amount = this.rng.random(1, 3.2);
		for (let n = 0; n < amount; n++) {
			const door = {
				x: room.left + this.rng.random(1, room.width - 1),
				y: room.top + this.rng.random(1, room.height - 1),
			};
			if (n == 0) {
				door.x = room.left;
			}
			if (n == 1) {
				door.x = room.left + room.width - 1;
			}
			if (n == 2) {
				door.y = room.top + room.height - 1;
			}
			const tile = new Door(door);
			this.level.tiles[door.x][door.y] = tile;
			room.doors.push(tile);
		}
	}

	/** Chains every door to the next unconnected one with an A* corridor. */
	connectDoors() {
		const doors = this.level.rooms.flatMap((room) => room.doors);
		const easystar = new EasyStar.js();
		// synchronous: corridors must be dug before build() returns.
		easystar.enableSync();
		easystar.setGrid(this.level.toDiggableGrid());
		easystar.setAcceptableTiles([1]);

		for (const door of doors) {
			door.isConnected = true;
			const nextDoor = doors.find((other) => !other.isConnected);
			if (!nextDoor) {
				break;
			}
			nextDoor.isConnected = true;
			easystar.findPath(door.x, door.y, nextDoor.x, nextDoor.y, (path) => {
				path?.forEach(({ x, y }) => {
					this.level.tiles[x][y].isBlock = false;
				});
			});
			easystar.calculate();
		}
	}

	build() {
		this.createRooms();
		this.connectDoors();
		this.level.index = this.difficulty;
		return this.level;
	}
}
export default LevelBuilder;
