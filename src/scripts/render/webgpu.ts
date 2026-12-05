import { extend, type ThreeElement } from '@react-three/fiber';
import * as THREE from 'three/webgpu';

// Register three/webgpu classes as JSX elements, so node materials
// can be written as <meshBasicNodeMaterial colorNode={...} />.
extend(THREE as any);

type NodeMaterialName = Extract<keyof typeof THREE, `${string}NodeMaterial`>;
type NodeMaterialElements = {
	[K in NodeMaterialName as Uncapitalize<K>]: ThreeElement<(typeof THREE)[K]>;
};

declare module '@react-three/fiber' {
	interface ThreeElements extends NodeMaterialElements {}
}

/**
 * R3F `gl` factory. WebGPURenderer falls back to its WebGL2 backend
 * when WebGPU is not available.
 */
export async function createRenderer(props: {
	canvas: HTMLCanvasElement | OffscreenCanvas;
}) {
	const renderer = new THREE.WebGPURenderer({
		canvas: props.canvas as HTMLCanvasElement,
		antialias: true,
	});
	await renderer.init();
	return renderer;
}
