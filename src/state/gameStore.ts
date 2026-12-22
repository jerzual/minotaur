import { createStore, useStore } from 'zustand';
import {
	createJSONStorage,
	persist,
	type StateStorage,
} from 'zustand/middleware';
import Seed from '../scripts/model/Seed';
import {
	DEFAULT_SETTINGS,
	sanitizeSettings,
	type BindableAction,
	type Settings,
} from './settings';

export type Screen = 'title' | 'playing';

export type GameState = {
	screen: Screen;
	/** Only meaningful while playing. */
	paused: boolean;
	seed: string;
	settings: Settings;
};

export type GameActions = {
	setSeed(seed: string): void;
	/** Start a run on `seed` (or the current seed), unpaused. */
	startRun(seed?: string): void;
	setPaused(paused: boolean): void;
	quitToTitle(): void;
	updateSettings(changes: Partial<Omit<Settings, 'keyBindings'>>): void;
	bindKey(action: BindableAction, code: string): void;
	resetSettings(): void;
};

export type GameStore = GameState & GameActions;

/** `localStorage` key of the saved settings. */
export const SETTINGS_STORAGE_KEY = 'minotaur:settings';
const SETTINGS_VERSION = 1;

/**
 * The browser's `localStorage`. Throws outside a browser or when storage is blocked;
 * the store then keeps settings in memory only.
 */
function browserStorage(): StateStorage {
	if (typeof window === 'undefined') throw new Error('No localStorage here');
	return window.localStorage;
}

type Options = {
	/** Where settings are saved; defaults to `localStorage`. */
	storage?: StateStorage;
	/** Seed of the first run; defaults to a random one. */
	seed?: string;
};

/** A game store. The app uses the single `gameStore`; tests make their own. */
export function createGameStore({ storage, seed }: Options = {}) {
	return createStore<GameStore>()(
		persist(
			(set) => ({
				screen: 'title',
				paused: false,
				seed: seed ?? Seed.randomString(),
				settings: DEFAULT_SETTINGS,

				setSeed: (next) => set({ seed: next }),
				startRun: (next) =>
					set((state) => ({
						screen: 'playing',
						paused: false,
						seed: next ?? state.seed,
					})),
				setPaused: (paused) =>
					set((state) => ({ paused: state.screen === 'playing' && paused })),
				quitToTitle: () => set({ screen: 'title', paused: false }),
				updateSettings: (changes) =>
					set((state) => ({
						settings: sanitizeSettings({ ...state.settings, ...changes }),
					})),
				bindKey: (action, code) =>
					set((state) => ({
						settings: {
							...state.settings,
							keyBindings: { ...state.settings.keyBindings, [action]: code },
						},
					})),
				resetSettings: () => set({ settings: DEFAULT_SETTINGS }),
			}),
			{
				name: SETTINGS_STORAGE_KEY,
				version: SETTINGS_VERSION,
				// Only settings survive a reload; the run state starts fresh.
				partialize: (state) => ({ settings: state.settings }),
				merge: (saved, current) => ({
					...current,
					settings: sanitizeSettings(
						(saved as { settings?: unknown } | undefined)?.settings,
					),
				}),
				storage: createJSONStorage(() => storage ?? browserStorage()),
			},
		),
	);
}

export type GameStoreApi = ReturnType<typeof createGameStore>;

/** The game's store. */
export const gameStore = createGameStore();

/** Reads the game store from React; pass a selector to re-render only on what it returns. */
export function useGame<T>(selector: (state: GameStore) => T): T {
	return useStore(gameStore, selector);
}
