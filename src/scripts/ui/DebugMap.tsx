import { useEffect, useRef } from 'react';
import Level from '../model/Level';
import Renderer from '../world/Renderer';

/** 2D top-down view of a level, for debugging the generator. */
export default function DebugMap({ level }: { level: Level }) {
	const canvas = useRef<HTMLCanvasElement>(null);

	useEffect(() => {
		if (canvas.current) {
			new Renderer({ level, canvas: canvas.current }).draw();
		}
	}, [level]);

	return <canvas ref={canvas} title={`level ${level.index}`} />;
}
