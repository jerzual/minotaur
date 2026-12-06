import { useState } from 'react';
import Seed from './model/Seed';
import Dungeon from './model/Dungeon';
import DungeonBuilder from './world/DungeonBuilder';
import Scene from './render/Scene';
import SeedForm from './ui/SeedForm';
import DebugMap from './ui/DebugMap';

function generate(seedString: string): Dungeon {
	return new DungeonBuilder(new Seed({ string: seedString })).build();
}

export default function App() {
	const [initialSeed] = useState(Seed.randomString);
	const [dungeon, setDungeon] = useState(() => generate(initialSeed));
	const [levelIndex, setLevelIndex] = useState(0);

	return (
		<>
			<Scene level={dungeon.levels[levelIndex]} />
			<SeedForm
				initialSeed={initialSeed}
				onGenerate={(seed) => {
					setDungeon(generate(seed));
					setLevelIndex(0);
				}}
			/>
			<div className="map-container">
				{dungeon.levels.map((level, index) => (
					<DebugMap
						key={`${level.seed}-${level.index}`}
						level={level}
						selected={index === levelIndex}
						onSelect={() => setLevelIndex(index)}
					/>
				))}
			</div>
		</>
	);
}
