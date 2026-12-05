import LevelBuilder from './LevelBuilder';

import Dungeon from '../model/Dungeon';
import Seed from '../model/Seed';
import RNG from '../utils/rng';

const MIN_DUNGEON_WIDTH = 32;
const MIN_DUNGEON_HEIGHT = 24;
const LEVEL_COUNT = 3;

class DungeonBuilder {
	public dungeon: Dungeon;
	public rng: RNG;

	constructor(seed: Seed) {
		this.dungeon = new Dungeon();
		this.rng = seed.rng;
	}
	generateLevels(max: number) {
		for (let i = 1; i <= max; i++) {
			//generate new rng seed for each levels
			const builder = new LevelBuilder(Seed.seededRandomString(this.rng));
			builder.withDifficulty(i);
			builder.withSize(
				MIN_DUNGEON_WIDTH * this.rng.random(1, i),
				MIN_DUNGEON_HEIGHT * this.rng.random(1, i),
			);
			this.dungeon.levels.push(builder.build());
		}
	}
	build() {
		this.generateLevels(LEVEL_COUNT);
		return this.dungeon;
	}
}

export default DungeonBuilder;
