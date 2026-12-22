import { setReducedMotion } from '@minotaur/ui';
import type { GameStoreApi } from './gameStore';
import type { Settings } from './settings';

type Appliers = {
	reducedMotion(reduce: boolean): void;
};

const defaultAppliers: Appliers = { reducedMotion: setReducedMotion };

/**
 * Applies settings that have something to act on, now and on every change.
 * Returns the unsubscribe function.
 */
export function applySettings(
	store: GameStoreApi,
	appliers: Appliers = defaultAppliers,
): () => void {
	let applied: Settings | undefined;
	const apply = (settings: Settings) => {
		if (settings.reducedMotion !== applied?.reducedMotion) {
			appliers.reducedMotion(settings.reducedMotion);
		}
		applied = settings;
	};
	apply(store.getState().settings);
	return store.subscribe((state) => apply(state.settings));
}
