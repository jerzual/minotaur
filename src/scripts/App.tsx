import { useMemo, useState } from 'react';
import Seed from './model/Seed';
import Dungeon from './model/Dungeon';
import DungeonBuilder from './world/DungeonBuilder';
import Scene from './render/Scene';
import DebugMap from './ui/DebugMap';
import { useGame } from '../state';
import { Screens } from '../screens/Screens';

function generate(seedString: string): Dungeon {
	return new DungeonBuilder(new Seed({ string: seedString })).build();
}

export default function App() {
	const seed = useGame((state) => state.seed);
	const dungeon = useMemo(() => generate(seed), [seed]);
	// the selected level goes back to the first one whenever the seed changes
	const [selected, setSelected] = useState({ seed, index: 0 });
	const levelIndex = selected.seed === seed ? selected.index : 0;

	return (
		<>
			<Scene level={dungeon.levels[levelIndex]} />
			{import.meta.env.DEV && (
				<div className="map-container">
					{dungeon.levels.map((level, index) => (
						<DebugMap
							key={`${level.seed}-${level.index}`}
							level={level}
							selected={index === levelIndex}
							onSelect={() => setSelected({ seed, index })}
						/>
					))}
				</div>
			)}
			<Screens />
		</>
	);
}
