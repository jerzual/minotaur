import { Canvas, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { attribute, floor, mix, normalWorld, vec3 } from 'three/tsl';
import { MeshBasicNodeMaterial } from 'three/webgpu';
import Level from '../model/Level';
import { DEFAULT_DIMENSIONS, meshLevel } from './LevelMesher';
import { createRenderer } from './webgpu';

/**
 * True isometric view: camera on the (1,1,1) diagonal looking at the origin.
 * Far from the origin so big levels never cross the near plane (ortho: distance doesn't scale).
 */
const ISO_CAMERA = {
	position: [100, 100, 100] as const,
	zoom: 20,
	near: 0.1,
	far: 500,
};
const PAPER = '#f4f1ea';
/** screen-space size of the ground diagonal, and of one vertical unit, at zoom 1 */
const ISO_WIDTH = Math.SQRT1_2;
const ISO_DEPTH = Math.sqrt(1 / 6);
const ISO_RISE = Math.sqrt(2 / 3);

/** Milestone A: grey toon shading, 4 bands of light × baked AO (linear values, sRGB-encoded on output). Shared by every island. */
function useToonMaterial() {
	const material = useMemo(() => {
		const light = vec3(0.3, 1, 0.6).normalize();
		const lambert = normalWorld.dot(light).max(0);
		const band = floor(lambert.mul(4).add(0.5)).div(4);
		const colorNode = vec3(mix(0.04, 0.7, band).mul(attribute('ao', 'float')));
		return new MeshBasicNodeMaterial({ colorNode });
	}, []);
	useEffect(() => () => material.dispose(), [material]);
	return material;
}

/** Zoom so the whole level fits the viewport. */
function FitCamera({ level }: { level: Level }) {
	const camera = useThree((state) => state.camera);
	const size = useThree((state) => state.size);

	useEffect(() => {
		const { wallHeight, baseDepth, baseWobble } = DEFAULT_DIMENSIONS;
		const ground = level.width + level.height;
		const width = ground * ISO_WIDTH;
		const height =
			ground * ISO_DEPTH + (wallHeight + baseDepth + baseWobble) * ISO_RISE;
		camera.zoom = 0.9 * Math.min(size.width / width, size.height / height);
		camera.updateProjectionMatrix();
	}, [camera, size, level]);

	return null;
}

function LevelView({ level }: { level: Level }) {
	const meshes = useMemo(() => meshLevel(level), [level]);
	const material = useToonMaterial();

	useEffect(
		() => () => meshes.forEach(({ geometry }) => geometry.dispose()),
		[meshes],
	);

	return (
		<group position={[-level.width / 2, 0, -level.height / 2]}>
			{meshes.map(({ island, geometry }) => (
				<mesh key={island.id} geometry={geometry} material={material} />
			))}
		</group>
	);
}

export default function Scene({ level }: { level?: Level }) {
	return (
		<Canvas
			className="scene"
			flat
			orthographic
			camera={ISO_CAMERA}
			gl={createRenderer as any}
		>
			<color attach="background" args={[PAPER]} />
			{level && (
				<>
					<LevelView level={level} />
					<FitCamera level={level} />
				</>
			)}
		</Canvas>
	);
}
