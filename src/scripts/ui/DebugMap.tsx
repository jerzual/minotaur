import { useEffect, useRef } from 'react';
import Level from '../model/Level';
import Renderer from '../world/Renderer';

interface DebugMapProps {
	level: Level;
	selected: boolean;
	onSelect: () => void;
}

/** 2D top-down view of a level, for debugging the generator. Click to show it in 3D. */
export default function DebugMap({ level, selected, onSelect }: DebugMapProps) {
	const canvas = useRef<HTMLCanvasElement>(null);

	useEffect(() => {
		if (canvas.current) {
			new Renderer({ level, canvas: canvas.current }).draw();
		}
	}, [level]);

	return (
		<button
			type="button"
			className="debug-map"
			aria-pressed={selected}
			title={`show level ${level.index}`}
			onClick={onSelect}
		>
			<canvas ref={canvas} />
		</button>
	);
}
