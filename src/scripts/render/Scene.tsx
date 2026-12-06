import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useControls } from 'leva';
import { useEffect, useMemo } from 'react';
import type { WebGPURenderer } from 'three/webgpu';
import Level from '../model/Level';
import { DEFAULT_DIMENSIONS, meshLevel } from './LevelMesher';
import { createInkSurfaceMaterial } from './materials/inkSurface';
import {
	createInkPipeline,
	DEBUG_VIEWS,
	DEFAULT_INK_SETTINGS,
	type DebugView,
} from './pipeline/inkPipeline';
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
/** screen-space size of the ground diagonal, and of one vertical unit, at zoom 1 */
const ISO_WIDTH = Math.SQRT1_2;
const ISO_DEPTH = Math.sqrt(1 / 6);
const ISO_RISE = Math.sqrt(2 / 3);

/** Shared by every island. */
function useInkSurface() {
	const material = useMemo(createInkSurfaceMaterial, []);
	useEffect(() => () => material.dispose(), [material]);
	return material;
}

/** Takes over rendering: scene pass into the ink MRT, then the composite. */
function InkPipeline() {
	const gl = useThree((state) => state.gl) as unknown as WebGPURenderer;
	const scene = useThree((state) => state.scene);
	const camera = useThree((state) => state.camera);
	const { view } = useControls('render', {
		view: { value: 'final' as DebugView, options: [...DEBUG_VIEWS] },
	});
	const d = DEFAULT_INK_SETTINGS;
	const settings = useControls('ink', {
		wash: { value: d.wash, min: 0, max: 1, step: 0.05 },
		stipple: { value: d.stipple, min: 0, max: 1, step: 0.05 },
		dotSize: { value: d.dotSize, min: 1, max: 8, step: 0.5 },
		silhouette: { value: d.silhouette, min: 0, max: 8, step: 0.5 },
		lineWidth: { value: d.lineWidth, min: 0.5, max: 3, step: 0.25 },
		wobble: { value: d.wobble, min: 0, max: 4, step: 0.1 },
		boil: d.boil,
	});

	const ink = useMemo(
		() => createInkPipeline(gl, scene, camera),
		[gl, scene, camera],
	);
	useEffect(() => () => ink.dispose(), [ink]);
	useEffect(() => ink.setView(view), [ink, view]);
	useEffect(() => ink.setSettings(settings), [ink, settings]);

	// priority > 0: R3F stops its own render call
	useFrame(() => ink.render(), 1);
	return null;
}

/** Zoom so the whole level fits the viewport. */
function FitCamera({ level }: { level: Level }) {
	const camera = useThree((state) => state.camera);
	const size = useThree((state) => state.size);
	const { zoom } = useControls('render', {
		zoom: { value: 1, min: 1, max: 8, step: 0.25 },
	});

	useEffect(() => {
		const { wallHeight, baseDepth, baseWobble } = DEFAULT_DIMENSIONS;
		const ground = level.width + level.height;
		const width = ground * ISO_WIDTH;
		const height =
			ground * ISO_DEPTH + (wallHeight + baseDepth + baseWobble) * ISO_RISE;
		camera.zoom =
			0.9 * zoom * Math.min(size.width / width, size.height / height);
		camera.updateProjectionMatrix();
	}, [camera, size, level, zoom]);

	return null;
}

function LevelView({ level }: { level: Level }) {
	const meshes = useMemo(() => meshLevel(level), [level]);
	const material = useInkSurface();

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
			<InkPipeline />
			{level && (
				<>
					<LevelView level={level} />
					<FitCamera level={level} />
				</>
			)}
		</Canvas>
	);
}
