import { createContext, use } from 'react';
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
import { readSeed } from './urlSeed';

export type Screen = 'title' | 'playing';

/** Dialogs over the current screen, opened on top of each other. */
export type DialogName = 'pause' | 'options' | 'credits';

export type GameState = {
	screen: Screen;
	/** True while playing with a dialog open. */
	paused: boolean;
	/** Open dialogs, bottom to top. */
	dialogs: DialogName[];
	seed: string;
	settings: Settings;
};

export type GameActions = {
	setSeed(seed: string): void;
	/** Start a run on `seed` (or the current seed), unpaused. */
	startRun(seed?: string): void;
	/** Open the pause dialog; only while playing with no dialog open. */
	pause(): void;
	/** Close every dialog and carry on playing. */
	resume(): void;
	/** Open `name` on top of the open dialogs (moving it there if already open). Pauses a run. */
	openDialog(name: DialogName): void;
	/** Close the top dialog; a run resumes when none is left. */
	closeDialog(): void;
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
				dialogs: [],
				seed: seed ?? Seed.randomString(),
				settings: DEFAULT_SETTINGS,

				setSeed: (next) => set({ seed: next }),
				startRun: (next) =>
					set((state) => ({
						screen: 'playing',
						paused: false,
						dialogs: [],
						seed: next ?? state.seed,
					})),
				pause: () =>
					set((state) =>
						state.screen === 'playing' && state.dialogs.length === 0
							? { paused: true, dialogs: ['pause'] }
							: state,
					),
				resume: () => set({ paused: false, dialogs: [] }),
				openDialog: (name) =>
					set((state) => ({
						dialogs: [...state.dialogs.filter((open) => open !== name), name],
						paused: state.screen === 'playing',
					})),
				closeDialog: () =>
					set((state) => {
						const dialogs = state.dialogs.slice(0, -1);
						return {
							dialogs,
							paused: state.screen === 'playing' && dialogs.length > 0,
						};
					}),
				quitToTitle: () => set({ screen: 'title', paused: false, dialogs: [] }),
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

/** The game's store; the first run's seed comes from the page URL when it has one. */
export const gameStore = createGameStore({
	seed:
		typeof window === 'undefined' ? undefined : readSeed(window.location.href),
});

const GameStoreContext = createContext<GameStoreApi>(gameStore);

/** Gives the components below a different store (tests); without it they use `gameStore`. */
export const GameStoreProvider = GameStoreContext;

/** The store the calling component reads, for actions outside rendering. */
export function useGameStore(): GameStoreApi {
	return use(GameStoreContext);
}

/** Reads the game store from React; pass a selector to re-render only on what it returns. */
export function useGame<T>(selector: (state: GameStore) => T): T {
	return useStore(useGameStore(), selector);
}
