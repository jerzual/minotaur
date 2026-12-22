import Seed from '../scripts/model/Seed';
import type { GameStoreApi } from './gameStore';

/** Query parameter holding the seed, e.g. `?seed=ABCD1234`. */
export const SEED_PARAM = 'seed';

/** The seed in `url`, upper-cased; undefined when absent or invalid. */
export function readSeed(url: string): string | undefined {
	const seed = new URL(url).searchParams.get(SEED_PARAM)?.toUpperCase();
	return seed && Seed.isValid(seed) ? seed : undefined;
}

/** `url` with its seed set to `seed`; every other part is kept. */
export function withSeed(url: string, seed: string): string {
	const next = new URL(url);
	next.searchParams.set(SEED_PARAM, seed);
	return next.href;
}

/**
 * Writes the seed into the page URL whenever a run starts or its seed changes,
 * without adding history entries, so a reload or a shared link gets the same
 * dungeon. Returns the unsubscribe function.
 */
export function syncSeedToUrl(
	store: GameStoreApi,
	location: Pick<Location, 'href'> = window.location,
	history: Pick<History, 'replaceState' | 'state'> = window.history,
): () => void {
	return store.subscribe((state, previous) => {
		if (state.screen !== 'playing') return;
		if (state.seed === previous.seed && previous.screen === 'playing') return;
		const next = withSeed(location.href, state.seed);
		if (next !== location.href) history.replaceState(history.state, '', next);
	});
}
