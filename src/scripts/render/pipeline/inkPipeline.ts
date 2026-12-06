import {
	abs,
	float,
	floor,
	fract,
	hash,
	length,
	max,
	mix,
	mrt,
	mx_noise_float,
	normalView,
	output,
	pass,
	screenCoordinate,
	screenSize,
	screenUV,
	select,
	smoothstep,
	texture,
	time,
	uniform,
	vec2,
	vec3,
	vec4,
} from 'three/tsl';
import {
	DataTexture,
	NearestFilter,
	RedFormat,
	RenderPipeline,
	RepeatWrapping,
	Vector2,
	Vector3,
	type Camera,
	type Node,
	type OrthographicCamera,
	type Scene,
	type WebGPURenderer,
} from 'three/webgpu';
import { blueNoise } from '../textures/blueNoise';

/**
 * Scene pass into the ink MRT (see `materials/inkSurface.ts`), then the composite:
 * edges, heavy silhouette, wobble, stipple, wash, paper.
 * Every channel is in display space, so the output skips the linear → sRGB transform.
 * Sizes are in CSS pixels, scaled by the device pixel ratio.
 */

/** display-space (sRGB) values, not linear */
const PAPER = vec3(0xf4 / 255, 0xf1 / 255, 0xea / 255);
const INK = vec3(0.08, 0.08, 0.09);
const RED = vec3(0.75, 0.1, 0.08);
const BLUE_NOISE_SIZE = 64;
/** world-space depth jump that draws an interior line */
const DEPTH_BREAK = 0.25;
const NORMAL_BREAK = 0.85;
const GRID_SPACING = 28;

export const DEBUG_VIEWS = [
	'final',
	'tone',
	'ink',
	'edges',
	'stipple',
	'normal',
	'id',
] as const;
export type DebugView = (typeof DEBUG_VIEWS)[number];

export interface InkSettings {
	/** 0: no grey, only ink; 1: full tone */
	wash: number;
	/** share of stipple cells inked in the darkest tone */
	stipple: number;
	/** stipple cell size */
	dotSize: number;
	/** heavy outline where islands meet the background */
	silhouette: number;
	/** interior edge lines */
	lineWidth: number;
	/** line wobble amplitude */
	wobble: number;
	/** redraw the wobble about 8 times per second */
	boil: boolean;
}

export const DEFAULT_INK_SETTINGS: InkSettings = {
	wash: 0.55,
	stipple: 0.55,
	dotSize: 3,
	silhouette: 3.5,
	lineWidth: 1,
	wobble: 1.2,
	boil: false,
};

let blueNoiseTexture: DataTexture | undefined;
function getBlueNoiseTexture() {
	if (!blueNoiseTexture) {
		const ranks = blueNoise(BLUE_NOISE_SIZE);
		const data = new Uint8Array(ranks.length);
		ranks.forEach((rank, i) => {
			data[i] = Math.floor((rank / ranks.length) * 256);
		});
		blueNoiseTexture = new DataTexture(
			data,
			BLUE_NOISE_SIZE,
			BLUE_NOISE_SIZE,
			RedFormat,
		);
		blueNoiseTexture.wrapS = blueNoiseTexture.wrapT = RepeatWrapping;
		blueNoiseTexture.magFilter = blueNoiseTexture.minFilter = NearestFilter;
		blueNoiseTexture.needsUpdate = true;
	}
	return blueNoiseTexture;
}

export function createInkPipeline(
	renderer: WebGPURenderer,
	scene: Scene,
	camera: Camera,
) {
	const scenePass = pass(scene, camera);
	// defaults for meshes without their own `mrtNode`
	scenePass.setMRT(
		mrt({
			output,
			normal: normalView,
			ink: float(0),
			id: float(0),
			accent: float(0),
		}),
	);
	const toneTexture = scenePass.getTextureNode('output');
	const normalTexture = scenePass.getTextureNode('normal');
	const inkTexture = scenePass.getTextureNode('ink');
	const idTexture = scenePass.getTextureNode('id');
	const accentTexture = scenePass.getTextureNode('accent');
	const depthTexture = scenePass.getTextureNode('depth');

	const u = {
		view: uniform(0),
		pixelRatio: uniform(1),
		/** world origin projected on screen, in device pixels: anchors stipple, wobble and grid to the world */
		origin: uniform(new Vector2()),
		/** DEPTH_BREAK in depth-buffer units (orthographic depth is linear) */
		depthBreak: uniform(0.001),
		wash: uniform(DEFAULT_INK_SETTINGS.wash),
		stipple: uniform(DEFAULT_INK_SETTINGS.stipple),
		dotSize: uniform(DEFAULT_INK_SETTINGS.dotSize),
		silhouette: uniform(DEFAULT_INK_SETTINGS.silhouette),
		lineWidth: uniform(DEFAULT_INK_SETTINGS.lineWidth),
		wobble: uniform(DEFAULT_INK_SETTINGS.wobble),
		boil: uniform(0),
	};

	// position on the sheet in CSS pixels, locked to the world while panning
	const sheet = screenCoordinate.xy.sub(u.origin).div(u.pixelRatio);

	// 3. wobble: every scene sample is displaced by a low-frequency noise field
	const boilSeed = floor(time.mul(8)).mul(u.boil).mul(7.31);
	const wobbleAt = (offset: number) =>
		mx_noise_float(vec3(sheet.mul(0.02), boilSeed.add(offset)));
	const wobblePx = vec2(wobbleAt(0), wobbleAt(19.7)).mul(
		u.wobble.mul(u.pixelRatio),
	);
	const baseUV = screenUV.add(wobblePx.div(screenSize));
	/** UV of a sample `dx, dy` CSS pixels away, times `scale` */
	const near = (dx: number, dy: number, scale: Node<'float'>) =>
		baseUV.add(vec2(dx, dy).mul(scale.mul(u.pixelRatio)).div(screenSize));

	const tone = toneTexture.sample(baseUV).r;
	const ink = inkTexture.sample(baseUV).r;
	const id = idTexture.sample(baseUV).r;
	const normal = normalTexture.sample(baseUV).xyz;
	const depth = depthTexture.sample(baseUV).r;
	const accent = accentTexture.sample(baseUV).r;
	const inside = id.greaterThan(0.5);

	// 1. interior edges: id, normal and depth breaks with the right and lower neighbours (1 line wide)
	const breakWith = (dx: number, dy: number) => {
		const uv = near(dx, dy, u.lineWidth);
		const idBreak = abs(idTexture.sample(uv).r.sub(id)).greaterThan(0.5);
		const normalBreak = normalTexture
			.sample(uv)
			.xyz.dot(normal)
			.lessThan(NORMAL_BREAK);
		const depthBreak = abs(depthTexture.sample(uv).r.sub(depth)).greaterThan(
			u.depthBreak,
		);
		return select(idBreak.or(normalBreak).or(depthBreak), float(1), float(0));
	};
	const edges = max(breakWith(1, 0), breakWith(0, 1)).mul(
		select(inside, float(1), float(0)),
	);

	// 2. silhouette: any sample within half the width on the other side of the island outline
	const outline: Node<'float'>[] = [];
	for (const radius of [0.25, 0.5]) {
		for (let k = 0; k < 8; k++) {
			const angle = (k / 8) * Math.PI * 2;
			const sample = idTexture.sample(
				near(Math.cos(angle) * radius, Math.sin(angle) * radius, u.silhouette),
			).r;
			const otherSide = select(
				inside,
				sample.lessThan(0.5),
				sample.greaterThan(0.5),
			);
			outline.push(select(otherSide, float(1), float(0)));
		}
	}
	const silhouette = outline.reduce((a, b) => max(a, b));

	// 4. stipple: round dots in a world-locked grid of cells, kept by blue-noise rank against tone
	const cellSize = u.dotSize;
	const cellCoord = sheet.div(cellSize);
	const rank = texture(
		getBlueNoiseTexture(),
		floor(cellCoord).add(0.5).div(BLUE_NOISE_SIZE),
	).r;
	const darkness = float(1).sub(smoothstep(0.3, 0.88, tone));
	const inDot = length(fract(cellCoord).sub(0.5)).lessThan(0.4);
	const stipple = select(
		inside.and(inDot).and(rank.lessThan(darkness.mul(u.stipple))),
		float(1),
		float(0),
	);

	// 5. wash: grey marker with blotches, pooling darker where the tone changes
	const toneJump = [
		[2, 0],
		[-2, 0],
		[0, 2],
		[0, -2],
	]
		.map(([dx, dy]) =>
			abs(toneTexture.sample(near(dx, dy, float(1))).r.sub(tone)),
		)
		.reduce((a, b) => max(a, b));
	const blotch = mx_noise_float(sheet.mul(0.006)).mul(0.08).add(1);
	const pooling = float(1).sub(smoothstep(0.03, 0.15, toneJump).mul(0.12));
	const grey = select(
		inside,
		mix(float(1), tone, u.wash).mul(blotch).mul(pooling),
		float(1),
	);

	// 6. paper: dot grid on the background, grain everywhere
	const gridCell = fract(sheet.div(GRID_SPACING)).sub(0.5).mul(GRID_SPACING);
	const gridDot = select(
		inside.not().and(length(gridCell).lessThan(1)),
		float(0.85),
		float(1),
	);
	const grain = hash(screenCoordinate.x.add(screenCoordinate.y.mul(8192)))
		.sub(0.5)
		.mul(0.04)
		.add(1);
	const paper = PAPER.mul(grey).mul(gridDot).mul(grain);

	const inkAmount = max(
		max(ink.mul(select(inside, float(1), float(0))), edges),
		max(silhouette, stipple),
	);
	const final = mix(mix(paper, INK, inkAmount), RED, accent);

	const views: Node<'vec3'>[] = [
		final,
		select(inside, vec3(tone), PAPER),
		vec3(float(1).sub(ink)),
		vec3(float(1).sub(max(edges, silhouette))),
		vec3(rank),
		normal.mul(0.5).add(0.5),
		select(inside, vec3(fract(id.mul(0.618))), PAPER),
	];
	const color = views
		.slice(1)
		.reduce<Node<'vec3'>>(
			(rest, node, index) => select(u.view.equal(index + 1), node, rest),
			views[0],
		);

	const pipeline = new RenderPipeline(renderer, vec4(color, 1));
	pipeline.outputColorTransform = false;

	const projected = new Vector3();
	const bufferSize = new Vector2();

	return {
		pipeline,
		setView(name: DebugView) {
			u.view.value = DEBUG_VIEWS.indexOf(name);
		},
		setSettings(settings: InkSettings) {
			u.wash.value = settings.wash;
			u.stipple.value = settings.stipple;
			u.dotSize.value = settings.dotSize;
			u.silhouette.value = settings.silhouette;
			u.lineWidth.value = settings.lineWidth;
			u.wobble.value = settings.wobble;
			u.boil.value = settings.boil ? 1 : 0;
		},
		render() {
			renderer.getDrawingBufferSize(bufferSize);
			projected.set(0, 0, 0).project(camera);
			// whole pixels: otherwise every stipple dot rasterises with the same lopsided shape
			u.origin.value.set(
				Math.round(((projected.x + 1) / 2) * bufferSize.x),
				Math.round(((1 - projected.y) / 2) * bufferSize.y),
			);
			u.pixelRatio.value = renderer.getPixelRatio();
			const { near: cameraNear, far: cameraFar } = camera as OrthographicCamera;
			u.depthBreak.value = DEPTH_BREAK / (cameraFar - cameraNear);
			pipeline.render();
		},
		dispose() {
			pipeline.dispose();
			scenePass.dispose();
		},
	};
}
