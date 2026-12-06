import {
	float,
	fract,
	mix,
	mrt,
	normalView,
	output,
	pass,
	select,
	uniform,
	vec3,
	vec4,
} from 'three/tsl';
import {
	RenderPipeline,
	type Camera,
	type Node,
	type Scene,
	type WebGPURenderer,
} from 'three/webgpu';

/**
 * Scene pass writing the ink MRT (see `materials/inkSurface.ts`), and the composite on top.
 * The composite is a debug view for now; every channel is in display space,
 * so the output skips the linear → sRGB transform.
 */

/** display-space (sRGB) values, not linear */
const PAPER = [0xf4, 0xf1, 0xea].map((byte) => byte / 255);
const INK = 0.08;

export const DEBUG_VIEWS = ['preview', 'tone', 'ink', 'normal', 'id'] as const;
export type DebugView = (typeof DEBUG_VIEWS)[number];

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

	const tone = scenePass.getTextureNode('output').r;
	const normal = scenePass.getTextureNode('normal').xyz;
	const ink = scenePass.getTextureNode('ink').r;
	const id = scenePass.getTextureNode('id').r;
	const background = id.lessThan(0.5);
	const paper = vec3(PAPER[0], PAPER[1], PAPER[2]);

	const view = uniform(0);
	const views: Node<'vec3'>[] = [
		mix(vec3(tone), vec3(INK), ink),
		vec3(tone),
		vec3(float(1).sub(ink)),
		normal.mul(0.5).add(0.5),
		vec3(fract(id.mul(0.618))),
	];
	const color = views
		.slice(1)
		.reduce<Node<'vec3'>>(
			(rest, node, index) => select(view.equal(index + 1), node, rest),
			views[0],
		);

	const pipeline = new RenderPipeline(
		renderer,
		vec4(select(background, paper, color), 1),
	);
	pipeline.outputColorTransform = false;

	return {
		pipeline,
		setView(name: DebugView) {
			view.value = DEBUG_VIEWS.indexOf(name);
		},
		dispose() {
			pipeline.dispose();
			scenePass.dispose();
		},
	};
}
