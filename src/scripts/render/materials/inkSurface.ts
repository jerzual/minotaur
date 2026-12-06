import {
	abs,
	attribute,
	clamp,
	float,
	floor,
	Fn,
	fract,
	fwidth,
	max,
	min,
	mix,
	mrt,
	mx_noise_float,
	normalWorld,
	positionWorld,
	select,
	smoothstep,
	vec2,
	vec3,
} from 'three/tsl';
import { MeshBasicNodeMaterial, type Node } from 'three/webgpu';
import { FaceType } from '../LevelMesher';

/**
 * Surface material for level islands. Lighting is done by hand (no scene lights).
 *
 * - colour (`output` in the MRT): tone, the grey wash value, in display space
 *   (0 black, 1 paper), so the composite can threshold it directly;
 * - `ink`: 1 on procedural lines (flagstones, bricks, rock strata, cracks), 0 elsewhere;
 * - `id`: the mesher's `objectId`, 0 being the background;
 * - `accent`: red mask, always 0 on level surfaces.
 */

/** light from the upper left of the default view: tops light, south faces mid, east faces dark */
const LIGHT = vec3(0.3, 1, 0.6).normalize();
const TONE_BANDS = 4;
/** half-width of procedural lines, in pixels */
const LINE_HALF_WIDTH = 0.6;
/** a pattern fades out between these line spacings, in pixels, instead of turning to noise */
const FADE_SPACING = [4, 8] as const;
/** world height of a brick course, and brick length along the wall (divides a tile) */
const BRICK_HEIGHT = 0.25;
const BRICK_LENGTH = 0.5;

type FloatNode = Node<'float'>;

/** Distance (in pixels) → line coverage, antialiased. */
const coverage = (pixels: FloatNode) =>
	float(1).sub(
		smoothstep(LINE_HALF_WIDTH - 0.5, LINE_HALF_WIDTH + 0.5, pixels),
	);

/**
 * Line coverage from distances to the nearest line of constant u and of constant v.
 * Each distance is divided by its own screen-space derivative, so lines keep the same
 * width on every face, whatever its angle to the camera.
 */
const gridInk = (du: FloatNode, dv: FloatNode, uv: Node<'vec2'>) =>
	coverage(min(du.div(fwidth(uv.x)), dv.div(fwidth(uv.y))));

const edgeDistance = (f: FloatNode) => min(f, float(1).sub(f));

/** 1 when lines `spacing` apart along `coord` are far enough apart on screen, 0 when too dense. */
const legible = (spacing: number, coord: FloatNode) =>
	smoothstep(
		FADE_SPACING[0],
		FADE_SPACING[1],
		float(spacing).div(fwidth(coord)),
	);

/**
 * Flagstones: each tile is two rows of one or two stones, rows shifted by the tile hash.
 * Tile outlines are drawn too, half by each neighbour.
 */
const flagstones = Fn(([uv, hash]: [Node<'vec2'>, FloatNode]) => {
	const rows = float(2);
	const rowCoord = uv.y.mul(rows);
	const row = floor(rowCoord);
	const rowHash = fract(hash.mul(13.37).add(row.mul(0.618)));
	const cols = floor(rowHash.mul(2)).add(1);
	const stone = fract(uv.x.mul(cols).add(rowHash.mul(0.5)));
	const du = min(edgeDistance(stone).div(cols), edgeDistance(uv.x));
	const dv = min(edgeDistance(fract(rowCoord)).div(rows), edgeDistance(uv.y));
	const tileOutline = gridInk(edgeDistance(uv.x), edgeDistance(uv.y), uv);
	// tile outlines survive longer than the stone joints when zooming out
	return mix(
		tileOutline.mul(legible(1, uv.x)),
		gridInk(du, dv, uv),
		legible(0.5, uv.x),
	);
});

/** Running bond: u runs along the wall (tile units), v is world height. */
const bricks = Fn(([uv]: [Node<'vec2'>]) => {
	const course = uv.y.div(BRICK_HEIGHT);
	const row = floor(course);
	const brick = fract(uv.x.div(BRICK_LENGTH).add(row.mul(0.5)));
	const du = edgeDistance(brick).mul(BRICK_LENGTH);
	const dv = edgeDistance(fract(course)).mul(BRICK_HEIGHT);
	return gridInk(du, dv, uv).mul(legible(BRICK_HEIGHT, uv.y));
});

/** Broken, wavy horizontal strata on the rock under the floor. */
const strata = Fn(([uv]: [Node<'vec2'>]) => {
	const spacing = 0.4;
	const warp = mx_noise_float(positionWorld.mul(vec3(0.6, 0.2, 0.6))).mul(0.6);
	const layer = uv.y.div(spacing).add(warp);
	const dv = edgeDistance(fract(layer)).mul(spacing);
	const broken = smoothstep(
		0,
		0.15,
		mx_noise_float(positionWorld.mul(1.3).add(5.1)),
	);
	return coverage(dv.div(fwidth(layer).mul(spacing)))
		.mul(broken)
		.mul(legible(spacing, uv.y));
});

/** Sparse thin cracks: zero crossings of a noise field, kept only where a coarser noise is high. */
const cracks = Fn(() => {
	const field = mx_noise_float(positionWorld.mul(1.8));
	// thinner than pattern lines
	const crack = coverage(abs(field).div(fwidth(field)).mul(1.6));
	const sparse = smoothstep(
		0.4,
		0.46,
		mx_noise_float(positionWorld.mul(0.35).add(17)),
	);
	return crack.mul(sparse).mul(legible(0.5, positionWorld.x));
});

export function createInkSurfaceMaterial() {
	const faceType = attribute<'float'>('faceType', 'float');
	const tileUV = attribute<'vec2'>('tileUV', 'vec2');
	const tileHash = attribute<'float'>('tileHash', 'float');
	const ao = attribute<'float'>('ao', 'float');
	const objectId = attribute<'float'>('objectId', 'float');

	const isType = (type: number) => abs(faceType.sub(type)).lessThan(0.5);

	// tone: banded light × baked AO × low-frequency wash, darker down in pits
	const lambert = max(normalWorld.dot(LIGHT), 0);
	const band = floor(lambert.mul(TONE_BANDS).add(0.5)).div(TONE_BANDS);
	const wash = mx_noise_float(vec2(positionWorld.x, positionWorld.z).mul(0.25))
		.mul(0.08)
		.add(1);
	const depth = mix(0.6, 1, smoothstep(-0.5, 0, positionWorld.y));
	const tone = clamp(mix(0.15, 1.05, band).mul(ao).mul(wash).mul(depth), 0, 1);

	const pattern = select(
		isType(FaceType.Top),
		flagstones(tileUV, tileHash),
		select(
			isType(FaceType.InnerWall),
			bricks(tileUV),
			select(isType(FaceType.Side), strata(tileUV), float(0)),
		),
	);
	const crackable = isType(FaceType.Top).or(isType(FaceType.InnerWall));
	const ink = max(pattern, select(crackable, cracks(), float(0)));

	const material = new MeshBasicNodeMaterial();
	material.colorNode = vec3(tone);
	material.mrtNode = mrt({ ink, id: objectId, accent: float(0) });
	return material;
}
