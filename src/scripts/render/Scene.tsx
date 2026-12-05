import { Canvas } from '@react-three/fiber';
import { useMemo } from 'react';
import { normalWorld, vec3 } from 'three/tsl';
import { createRenderer } from './webgpu';

/** True isometric view: camera on the (1,1,1) diagonal looking at the origin. */
const ISO_CAMERA = {
	position: [10, 10, 10] as const,
	zoom: 60,
	near: 0.1,
	far: 100,
};
const PAPER = '#f4f1ea';

/** Smoke test for TSL: hand-written lambert-ish grey from a fixed light direction. */
function TslCube() {
	const colorNode = useMemo(() => {
		const light = vec3(0.4, 1, 0.6).normalize();
		return vec3(normalWorld.dot(light).mul(0.5).add(0.5));
	}, []);

	return (
		<mesh>
			<boxGeometry args={[2, 1, 2]} />
			<meshBasicNodeMaterial colorNode={colorNode} />
		</mesh>
	);
}

export default function Scene() {
	return (
		<Canvas
			className="scene"
			flat
			orthographic
			camera={ISO_CAMERA}
			gl={createRenderer as any}
		>
			<color attach="background" args={[PAPER]} />
			<TslCube />
		</Canvas>
	);
}
