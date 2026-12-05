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
	const [dungeon, setDungeon] = useState<Dungeon | null>(null);

	return (
		<>
			<Scene />
			<SeedForm
				initialSeed={Seed.randomString()}
				onGenerate={(seed) => setDungeon(generate(seed))}
			/>
			{dungeon && (
				<div className="map-container">
					{dungeon.levels.map((level) => (
						<DebugMap key={`${level.seed}-${level.index}`} level={level} />
					))}
				</div>
			)}
		</>
	);
}
