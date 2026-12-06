import { BufferGeometry, Float32BufferAttribute } from 'three';
import Level from '../model/Level';
import { DIRECTIONS, Direction, OPPOSITE, Tile, TileKind } from '../model/Tile';
import { hash2, hashString } from '../utils/hash';

/**
 * Level → geometries, one per island (a room, or a connected run of corridor).
 * Pure: no renderer, no DOM, so it runs in unit tests.
 *
 * World axes: tile (x, y) covers x..x+1 on X and y..y+1 on Z; heights go up Y.
 * North (-Z) and west (-X) are the back of the isometric view.
 *
 * Every tile is a stack of solid spans (a floor column, a bridge plank over a pit,
 * a door lintel...). A vertical face is emitted only where a span is not covered
 * by the neighbouring tile's spans, so each island is a closed, hole-free shell.
 */

/** `faceType` vertex attribute values. */
export const FaceType = {
	/** walkable or wall tops */
	Top: 0,
	/** slab sides: rock under the floor, pit walls, raised floor edges */
	Side: 1,
	/** wall and pillar faces above floor level: brickwork */
	InnerWall: 2,
	/** downward faces: the rock underside of the slab */
	Base: 3,
} as const;

export interface MeshDimensions {
	/** world height of one `Tile.height` step */
	stepHeight: number;
	/** back walls (north and west) and pillars */
	wallHeight: number;
	/** cutaway: walls facing the camera (south and east) are cut down to this */
	frontWallHeight: number;
	/** underside of the lintel over a back-wall door */
	doorHeight: number;
	bridgeThickness: number;
	/** how far the slab goes below the floor */
	baseDepth: number;
	/** extra random depth of the slab bottom, per tile corner */
	baseWobble: number;
	stairSteps: number;
	/** darkening per occluding neighbour, for baked ambient occlusion */
	aoStep: number;
}

export const DEFAULT_DIMENSIONS: MeshDimensions = {
	stepHeight: 0.5,
	wallHeight: 1.5,
	frontWallHeight: 0.2,
	doorHeight: 1.1,
	bridgeThickness: 0.15,
	baseDepth: 1.2,
	baseWobble: 0.6,
	stairSteps: 4,
	aoStep: 0.2,
};

export interface Island {
	/** index in `findIslands()`; `objectId` is `id + 1` (0 is the background) */
	id: number;
	/** undefined for corridors */
	roomId?: number;
	/** tile indices, `y * width + x` */
	tiles: number[];
}

export interface IslandMesh {
	island: Island;
	geometry: BufferGeometry;
}

export interface MeshOptions {
	dimensions?: Partial<MeshDimensions>;
	/** fog of war: islands for which this returns false are not meshed */
	isRevealed?: (island: Island) => boolean;
}

/** Rooms (by room id), then corridors split into 4-connected runs. */
export function findIslands(level: Level): Island[] {
	const { width } = level;
	const islands: Island[] = level.rooms.map((room) => ({
		id: room.id,
		roomId: room.id,
		tiles: [],
	}));
	const corridorTiles: number[] = [];
	level.tiles.forEach((tile, index) => {
		if (tile.kind === TileKind.Rock) return;
		if (tile.roomId !== undefined) {
			islands[tile.roomId].tiles.push(index);
		} else {
			corridorTiles.push(index);
		}
	});

	const visited = new Set<number>();
	for (const start of corridorTiles) {
		if (visited.has(start)) continue;
		const island: Island = { id: islands.length, tiles: [] };
		const stack = [start];
		visited.add(start);
		while (stack.length) {
			const index = stack.pop()!;
			island.tiles.push(index);
			const x = index % width;
			const y = Math.floor(index / width);
			for (const dir of Object.values(DIRECTIONS)) {
				const tile = level.get(x + dir.x, y + dir.y);
				const next = (y + dir.y) * width + x + dir.x;
				if (
					tile &&
					tile.kind !== TileKind.Rock &&
					tile.roomId === undefined &&
					!visited.has(next)
				) {
					visited.add(next);
					stack.push(next);
				}
			}
		}
		island.tiles.sort((a, b) => a - b);
		islands.push(island);
	}
	return islands.filter((island) => island.tiles.length > 0);
}

export function meshLevel(
	level: Level,
	options: MeshOptions = {},
): IslandMesh[] {
	const dims = { ...DEFAULT_DIMENSIONS, ...options.dimensions };
	const islands = findIslands(level).filter(
		(island) => options.isRevealed?.(island) ?? true,
	);
	const mesher = new IslandMesher(level, dims);
	return islands.map((island) => ({
		island,
		geometry: mesher.mesh(island),
	}));
}

// ---------------------------------------------------------------------------

/** span bottom meaning "down to the wobbly slab base" */
const BASE = -Infinity;
const EPSILON = 1e-6;

interface Span {
	bottom: number;
	top: number;
	/** wall/pillar/lintel: its vertical faces above the floor are brickwork */
	wall: boolean;
}

/** Spans of a tile along part of one of its edges. `from`/`to` are absolute, along the edge. */
interface EdgeSegment {
	from: number;
	to: number;
	spans: Span[];
}

type Vec3 = [number, number, number];

const NORMALS: Record<Direction, Vec3> = {
	N: [0, 0, -1],
	E: [1, 0, 0],
	S: [0, 0, 1],
	W: [-1, 0, 0],
};
const SIDES = Object.keys(DIRECTIONS) as Direction[];

/** Parts of [bottom, top] not covered by any of `cover`. */
function subtract(
	bottom: number,
	top: number,
	cover: Span[],
): [number, number][] {
	let parts: [number, number][] = [[bottom, top]];
	for (const span of cover) {
		parts = parts.flatMap(([a, b]): [number, number][] => {
			if (span.top <= a || span.bottom >= b) return [[a, b]];
			const out: [number, number][] = [];
			if (span.bottom > a) out.push([a, span.bottom]);
			if (span.top < b) out.push([span.top, b]);
			return out;
		});
	}
	return parts.filter(([a, b]) => b - a > EPSILON);
}

class GeometryBuilder {
	private positions: number[] = [];
	private normals: number[] = [];
	private tileUV: number[] = [];
	private faceType: number[] = [];
	private tileHash: number[] = [];
	private ao: number[] = [];
	private indices: number[] = [];

	constructor(private objectId: number) {}

	/** Corners counter-clockwise seen from the side the normal points to. */
	quad(
		corners: Vec3[],
		normal: Vec3,
		type: number,
		uvs: [number, number][],
		ao: number[],
		hash: number,
	) {
		const first = this.positions.length / 3;
		for (let i = 0; i < 4; i++) {
			this.positions.push(...corners[i]);
			this.normals.push(...normal);
			this.tileUV.push(...uvs[i]);
			this.faceType.push(type);
			this.tileHash.push(hash);
			this.ao.push(ao[i]);
		}
		this.indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
	}

	build(): BufferGeometry {
		const count = this.positions.length / 3;
		const geometry = new BufferGeometry();
		geometry.setAttribute(
			'position',
			new Float32BufferAttribute(this.positions, 3),
		);
		geometry.setAttribute(
			'normal',
			new Float32BufferAttribute(this.normals, 3),
		);
		geometry.setAttribute('tileUV', new Float32BufferAttribute(this.tileUV, 2));
		geometry.setAttribute(
			'faceType',
			new Float32BufferAttribute(this.faceType, 1),
		);
		geometry.setAttribute(
			'tileHash',
			new Float32BufferAttribute(this.tileHash, 1),
		);
		geometry.setAttribute('ao', new Float32BufferAttribute(this.ao, 1));
		geometry.setAttribute(
			'objectId',
			new Float32BufferAttribute(new Array(count).fill(this.objectId), 1),
		);
		geometry.setIndex(this.indices);
		geometry.computeBoundingBox();
		geometry.computeBoundingSphere();
		return geometry;
	}
}

class IslandMesher {
	private seed: number;
	/** island id per tile, -1 outside islands */
	private islandOf: Int32Array;
	private spans: Span[][];
	private builder!: GeometryBuilder;
	private islandId = -1;

	constructor(
		private level: Level,
		private dims: MeshDimensions,
	) {
		this.seed = hashString(level.seed);
		this.islandOf = new Int32Array(level.tiles.length).fill(-1);
		for (const island of findIslands(level)) {
			for (const index of island.tiles) this.islandOf[index] = island.id;
		}
		this.spans = level.tiles.map((tile, index) =>
			this.tileSpans(
				tile,
				index % level.width,
				Math.floor(index / level.width),
			),
		);
	}

	mesh(island: Island): BufferGeometry {
		this.islandId = island.id;
		this.builder = new GeometryBuilder(island.id + 1);
		for (const index of island.tiles) {
			const x = index % this.level.width;
			const y = Math.floor(index / this.level.width);
			this.meshTile(x, y, this.level.tiles[index]);
		}
		return this.builder.build();
	}

	// --- tile model -----------------------------------------------------------

	private isBackWall(tile: Tile, x: number, y: number): boolean {
		const room =
			tile.roomId === undefined ? undefined : this.level.rooms[tile.roomId];
		return !!room && (x === room.left || y === room.top);
	}

	private tileSpans(tile: Tile, x: number, y: number): Span[] {
		const { stepHeight, wallHeight, frontWallHeight, doorHeight } = this.dims;
		const floor = tile.height * stepHeight;
		const column = (top: number, wall = false): Span => ({
			bottom: BASE,
			top,
			wall,
		});
		switch (tile.kind) {
			case TileKind.Rock:
				return [];
			case TileKind.Wall:
				return [
					column(
						this.isBackWall(tile, x, y) ? wallHeight : frontWallHeight,
						true,
					),
				];
			case TileKind.Pillar:
				return [column(wallHeight, true)];
			case TileKind.Door:
				return this.isBackWall(tile, x, y)
					? [column(floor), { bottom: doorHeight, top: wallHeight, wall: true }]
					: [column(floor)];
			case TileKind.Bridge:
				return [
					column(floor - stepHeight),
					{
						bottom: floor - this.dims.bridgeThickness,
						top: floor,
						wall: false,
					},
				];
			default:
				// floor, pit, and the column under stairs steps
				return [column(floor)];
		}
	}

	/** Spans of a tile along one of its edges; varies along the edge for the sides of stairs. */
	private edgeProfile(x: number, y: number, side: Direction): EdgeSegment[] {
		const along = side === 'N' || side === 'S' ? x : y;
		const tile = this.level.get(x, y);
		const inIsland =
			tile && this.islandOf[y * this.level.width + x] === this.islandId;
		if (!tile || !inIsland) {
			return [{ from: along, to: along + 1, spans: [] }];
		}
		if (tile.kind !== TileKind.Stairs) {
			return [
				{
					from: along,
					to: along + 1,
					spans: this.spans[y * this.level.width + x],
				},
			];
		}
		const k = this.dims.stairSteps;
		const step = (i: number): Span => ({
			bottom: BASE,
			top: this.stepTop(tile, i),
			wall: false,
		});
		if (side === tile.facing) {
			return [{ from: along, to: along + 1, spans: [step(k - 1)] }];
		}
		if (side === OPPOSITE[tile.facing!]) {
			return [{ from: along, to: along + 1, spans: [step(0)] }];
		}
		return Array.from({ length: k }, (_, i) => {
			const [from, to] = this.stepRange(tile, x, y, i);
			return { from, to, spans: [step(i)] };
		});
	}

	private stepTop(tile: Tile, i: number): number {
		const { stepHeight, stairSteps } = this.dims;
		return (tile.height + (i + 1) / stairSteps) * stepHeight;
	}

	/** Step `i` (0 at the bottom) of stairs, along the facing axis, absolute. */
	private stepRange(
		tile: Tile,
		x: number,
		y: number,
		i: number,
	): [number, number] {
		const k = this.dims.stairSteps;
		const facing = tile.facing!;
		const t = facing === 'N' || facing === 'S' ? y : x;
		return facing === 'S' || facing === 'E'
			? [t + i / k, t + (i + 1) / k]
			: [t + 1 - (i + 1) / k, t + 1 - i / k];
	}

	private baseY(cx: number, cz: number): number {
		const x0 = Math.floor(cx);
		const z0 = Math.floor(cz);
		const fx = cx - x0;
		const fz = cz - z0;
		const corner = (x: number, z: number) =>
			-(this.dims.baseDepth + this.dims.baseWobble * hash2(x, z, this.seed));
		// bilinear, so bottom edges of partial faces stay on the base outline
		const top = corner(x0, z0) * (1 - fx) + corner(x0 + 1, z0) * fx;
		const bottom = corner(x0, z0 + 1) * (1 - fx) + corner(x0 + 1, z0 + 1) * fx;
		return fz === 0 ? top : top * (1 - fz) + bottom * fz;
	}

	/** Whether the neighbour at (x, y) of this island has solid matter just above height `y0`. */
	private occludes(x: number, y: number, height: number): boolean {
		if (!this.level.inBounds(x, y)) return false;
		const index = y * this.level.width + x;
		if (this.islandOf[index] !== this.islandId) return false;
		return this.spans[index].some(
			(span) => span.bottom <= height + EPSILON && span.top > height + EPSILON,
		);
	}

	/** Classic voxel AO for the 4 corners of a top face, in quad order. */
	private topAO(x: number, y: number, height: number): number[] {
		const corner = (dx: number, dz: number) => {
			const side1 = this.occludes(x + dx, y, height);
			const side2 = this.occludes(x, y + dz, height);
			const diagonal = this.occludes(x + dx, y + dz, height);
			const count =
				side1 && side2 ? 3 : Number(side1) + Number(side2) + Number(diagonal);
			return 1 - count * this.dims.aoStep;
		};
		return [corner(-1, -1), corner(-1, 1), corner(1, 1), corner(1, -1)];
	}

	// --- emission ---------------------------------------------------------------

	private meshTile(x: number, y: number, tile: Tile) {
		const hash = hash2(x, y, this.seed);
		const spans = this.spans[y * this.level.width + x];

		for (const span of spans) {
			if (tile.kind !== TileKind.Stairs) {
				this.horizontal(
					x,
					x + 1,
					y,
					y + 1,
					span.top,
					true,
					FaceType.Top,
					hash,
					{
						x,
						y,
						ao: this.topAO(x, y, span.top),
					},
				);
			}
			this.horizontal(
				x,
				x + 1,
				y,
				y + 1,
				span.bottom,
				false,
				FaceType.Base,
				hash,
				{
					x,
					y,
				},
			);
		}

		if (tile.kind === TileKind.Stairs) this.meshSteps(x, y, tile, hash);

		for (const side of SIDES) {
			const dir = DIRECTIONS[side];
			const mine = this.edgeProfile(x, y, side);
			const theirs = this.edgeProfile(x + dir.x, y + dir.y, OPPOSITE[side]);
			const plane =
				side === 'N' ? y : side === 'S' ? y + 1 : side === 'W' ? x : x + 1;
			for (const m of mine) {
				for (const n of theirs) {
					const from = Math.max(m.from, n.from);
					const to = Math.min(m.to, n.to);
					if (to - from <= EPSILON) continue;
					for (const span of m.spans) {
						for (const [bottom, top] of subtract(
							span.bottom,
							span.top,
							n.spans,
						)) {
							this.vertical(
								side,
								plane,
								from,
								to,
								bottom,
								top,
								span.wall,
								n.spans,
								x,
								y,
								hash,
							);
						}
					}
				}
			}
		}
	}

	private meshSteps(x: number, y: number, tile: Tile, hash: number) {
		const k = this.dims.stairSteps;
		const alongZ = tile.facing === 'N' || tile.facing === 'S';
		const downhill = OPPOSITE[tile.facing!];
		for (let i = 0; i < k; i++) {
			const [lo, hi] = this.stepRange(tile, x, y, i);
			const top = this.stepTop(tile, i);
			if (alongZ) {
				this.horizontal(x, x + 1, lo, hi, top, true, FaceType.Top, hash, {
					x,
					y,
				});
			} else {
				this.horizontal(lo, hi, y, y + 1, top, true, FaceType.Top, hash, {
					x,
					y,
				});
			}
			if (i > 0) {
				// riser between step i-1 and step i, on step i's downhill boundary
				const plane = downhill === 'N' || downhill === 'W' ? lo : hi;
				const from = alongZ ? x : y;
				this.vertical(
					downhill,
					plane,
					from,
					from + 1,
					this.stepTop(tile, i - 1),
					top,
					false,
					[],
					x,
					y,
					hash,
				);
			}
		}
	}

	private horizontal(
		x0: number,
		x1: number,
		z0: number,
		z1: number,
		height: number,
		up: boolean,
		type: number,
		hash: number,
		tile: { x: number; y: number; ao?: number[] },
	) {
		const at = (x: number, z: number): Vec3 => [
			x,
			height === BASE ? this.baseY(x, z) : height,
			z,
		];
		const uv = (x: number, z: number): [number, number] => [
			x - tile.x,
			z - tile.y,
		];
		const ao = tile.ao ?? [1, 1, 1, 1];
		if (up) {
			this.builder.quad(
				[at(x0, z0), at(x0, z1), at(x1, z1), at(x1, z0)],
				[0, 1, 0],
				type,
				[uv(x0, z0), uv(x0, z1), uv(x1, z1), uv(x1, z0)],
				ao,
				hash,
			);
		} else {
			this.builder.quad(
				[at(x0, z0), at(x1, z0), at(x1, z1), at(x0, z1)],
				[0, -1, 0],
				type,
				[uv(x0, z0), uv(x1, z0), uv(x1, z1), uv(x0, z1)],
				[ao[0], ao[3], ao[2], ao[1]],
				hash,
			);
		}
	}

	/**
	 * Vertical face on `side`, on the plane `plane` (z for N/S, x for E/W),
	 * from `from` to `to` along the edge. Wall spans are split at floor level:
	 * rock below, brickwork above.
	 */
	private vertical(
		side: Direction,
		plane: number,
		from: number,
		to: number,
		bottom: number,
		top: number,
		wall: boolean,
		neighbour: Span[],
		x: number,
		y: number,
		hash: number,
	) {
		if (wall && bottom < 0 && top > 0) {
			this.vertical(
				side,
				plane,
				from,
				to,
				bottom,
				0,
				false,
				neighbour,
				x,
				y,
				hash,
			);
			this.vertical(side, plane, from, to, 0, top, true, neighbour, x, y, hash);
			return;
		}
		const alongX = side === 'N' || side === 'S';
		const point = (along: number): [number, number] =>
			alongX ? [along, plane] : [plane, along];
		// left to right, seen from outside
		const [a, b] =
			side === 'N' || side === 'E'
				? [point(to), point(from)]
				: [point(from), point(to)];
		const low = (p: [number, number]) =>
			bottom === BASE ? this.baseY(p[0], p[1]) : bottom;
		const u = (p: [number, number]) => (alongX ? p[0] - x : p[1] - y);
		// dark joint where the face rises from the neighbour's floor
		const joint = neighbour.some(
			(span) => Math.abs(span.top - bottom) < EPSILON,
		);
		const aoLow = joint ? 1 - 2 * this.dims.aoStep : 1;
		const lowA = low(a);
		const lowB = low(b);
		this.builder.quad(
			[
				[a[0], lowA, a[1]],
				[b[0], lowB, b[1]],
				[b[0], top, b[1]],
				[a[0], top, a[1]],
			],
			NORMALS[side],
			wall && bottom >= 0 ? FaceType.InnerWall : FaceType.Side,
			[
				[u(a), lowA],
				[u(b), lowB],
				[u(b), top],
				[u(a), top],
			],
			[aoLow, aoLow, 1, 1],
			hash,
		);
	}
}
