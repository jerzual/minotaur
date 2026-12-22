import RNG from '../utils/rng';

export const SEED_LENGTH = 8;
export const SEED_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890';
const SEED_PATTERN = new RegExp(`^[${SEED_CHARS}]{${SEED_LENGTH}}$`);

/**
 * Encapsulate a seed string and a RandomNumberGenerator
 */
export class Seed {
	public string: string;
	public rng: RNG;

	constructor(seed?: { string: string }) {
		this.string = seed ? seed.string : Seed.randomString();
		this.rng = new RNG(this.string);
	}

	/**
	 * Generates a Math.random() human-readable based Seed.
	 */
	static randomString() {
		var randomSeed = '';
		for (let i = 0; i < SEED_LENGTH; i++) {
			randomSeed += SEED_CHARS.charAt(
				Math.floor(Math.random() * SEED_CHARS.length),
			);
		}
		return randomSeed;
	}

	/**
	 * Seed of the day: the UTC date as `YYYYMMDD`, so every player gets the same
	 * dungeon on the same day.
	 */
	static dailyString(date: Date = new Date()): string {
		return date.toISOString().slice(0, 10).replaceAll('-', '');
	}

	/** Whether `value` is a usable seed: exactly 8 of `SEED_CHARS`. */
	static isValid(value: string): boolean {
		return SEED_PATTERN.test(value);
	}

	static seededRandomString(rng: { random: () => number }) {
		var randomSeed = '';
		for (let i = 0; i < SEED_LENGTH; i++) {
			randomSeed += SEED_CHARS.charAt(
				Math.floor(rng.random() * SEED_CHARS.length),
			);
		}

		return new Seed({ string: randomSeed });
	}
}
export default Seed;
