import { describe, expect, it, vi } from 'vitest';
import type { StateStorage } from 'zustand/middleware';
import { applySettings } from './applySettings';
import { createGameStore, SETTINGS_STORAGE_KEY } from './gameStore';
import { DEFAULT_SETTINGS } from './settings';

function memoryStorage(initial: Record<string, string> = {}) {
	const data = new Map(Object.entries(initial));
	const storage: StateStorage = {
		getItem: (key) => data.get(key) ?? null,
		setItem: (key, value) => void data.set(key, value),
		removeItem: (key) => void data.delete(key),
	};
	return { data, storage };
}

const saved = (settings: object) => ({
	[SETTINGS_STORAGE_KEY]: JSON.stringify({ state: { settings }, version: 1 }),
});

describe('game store', () => {
	it('starts on the title screen with the given seed and default settings', () => {
		const store = createGameStore({ ...memoryStorage(), seed: 'ABCD1234' });
		const state = store.getState();
		expect(state.screen).toBe('title');
		expect(state.paused).toBe(false);
		expect(state.seed).toBe('ABCD1234');
		expect(state.settings).toEqual(DEFAULT_SETTINGS);
	});

	it('picks a random 8-character seed when none is given', () => {
		const store = createGameStore(memoryStorage());
		expect(store.getState().seed).toMatch(/^[A-Z0-9]{8}$/);
	});

	describe('run', () => {
		it('starts a run on a new seed, unpaused', () => {
			const store = createGameStore({ ...memoryStorage(), seed: 'AAAAAAAA' });
			store.getState().startRun('BBBBBBBB');
			expect(store.getState()).toMatchObject({
				screen: 'playing',
				paused: false,
				seed: 'BBBBBBBB',
			});
		});

		it('starts a run on the current seed', () => {
			const store = createGameStore({ ...memoryStorage(), seed: 'AAAAAAAA' });
			store.getState().startRun();
			expect(store.getState().seed).toBe('AAAAAAAA');
		});

		it('pauses only while playing', () => {
			const store = createGameStore(memoryStorage());
			store.getState().pause();
			expect(store.getState()).toMatchObject({ paused: false, dialogs: [] });

			store.getState().startRun();
			store.getState().pause();
			expect(store.getState()).toMatchObject({
				paused: true,
				dialogs: ['pause'],
			});
			store.getState().resume();
			expect(store.getState()).toMatchObject({ paused: false, dialogs: [] });
		});

		it('does not pause over an open dialog', () => {
			const store = createGameStore(memoryStorage());
			store.getState().startRun();
			store.getState().openDialog('options');
			store.getState().pause();
			expect(store.getState().dialogs).toEqual(['options']);
		});

		it('quits to the title screen and clears the pause', () => {
			const store = createGameStore(memoryStorage());
			store.getState().startRun();
			store.getState().pause();
			store.getState().openDialog('options');
			store.getState().quitToTitle();
			expect(store.getState()).toMatchObject({
				screen: 'title',
				paused: false,
				dialogs: [],
			});
		});

		it('starts a run with no dialog open', () => {
			const store = createGameStore(memoryStorage());
			store.getState().openDialog('credits');
			store.getState().startRun();
			expect(store.getState()).toMatchObject({ paused: false, dialogs: [] });
		});

		it('keeps the seed when going back to the title screen', () => {
			const store = createGameStore({ ...memoryStorage(), seed: 'AAAAAAAA' });
			store.getState().startRun('CCCCCCCC');
			store.getState().quitToTitle();
			expect(store.getState().seed).toBe('CCCCCCCC');
		});
	});

	describe('dialogs', () => {
		it('stacks dialogs and closes the top one', () => {
			const store = createGameStore(memoryStorage());
			store.getState().startRun();
			store.getState().pause();
			store.getState().openDialog('options');
			expect(store.getState().dialogs).toEqual(['pause', 'options']);

			store.getState().closeDialog();
			expect(store.getState()).toMatchObject({
				dialogs: ['pause'],
				paused: true,
			});
			store.getState().closeDialog();
			expect(store.getState()).toMatchObject({ dialogs: [], paused: false });
		});

		it('moves an open dialog to the top instead of opening it twice', () => {
			const store = createGameStore(memoryStorage());
			store.getState().openDialog('options');
			store.getState().openDialog('credits');
			store.getState().openDialog('options');
			expect(store.getState().dialogs).toEqual(['credits', 'options']);
		});

		it('pauses a run while any dialog is open', () => {
			const store = createGameStore(memoryStorage());
			store.getState().startRun();
			store.getState().openDialog('credits');
			expect(store.getState().paused).toBe(true);
			store.getState().closeDialog();
			expect(store.getState().paused).toBe(false);
		});

		it('never pauses on the title screen', () => {
			const store = createGameStore(memoryStorage());
			store.getState().openDialog('options');
			expect(store.getState()).toMatchObject({
				dialogs: ['options'],
				paused: false,
			});
		});

		it('closing with nothing open does nothing', () => {
			const store = createGameStore(memoryStorage());
			store.getState().closeDialog();
			expect(store.getState().dialogs).toEqual([]);
		});
	});

	describe('settings', () => {
		it('updates and sanitizes settings', () => {
			const store = createGameStore(memoryStorage());
			store.getState().updateSettings({ boil: true, volume: 2 });
			expect(store.getState().settings).toMatchObject({
				boil: true,
				volume: 1,
			});
		});

		it('binds a key without touching the other bindings', () => {
			const store = createGameStore(memoryStorage());
			store.getState().bindKey('interact', 'KeyF');
			expect(store.getState().settings.keyBindings).toEqual({
				...DEFAULT_SETTINGS.keyBindings,
				interact: 'KeyF',
			});
		});

		it('resets to the defaults', () => {
			const store = createGameStore(memoryStorage());
			store.getState().updateSettings({ reducedMotion: true });
			store.getState().resetSettings();
			expect(store.getState().settings).toEqual(DEFAULT_SETTINGS);
		});
	});

	describe('persistence', () => {
		it('saves settings only, not the run', () => {
			const { data, storage } = memoryStorage();
			const store = createGameStore({ storage });
			store.getState().startRun('DDDDDDDD');
			store.getState().pause();
			store.getState().updateSettings({ volume: 0.5 });

			const persisted = JSON.parse(data.get(SETTINGS_STORAGE_KEY) ?? '{}');
			expect(persisted.state).toEqual({
				settings: { ...DEFAULT_SETTINGS, volume: 0.5 },
			});
		});

		it('restores saved settings on creation', () => {
			const { storage } = memoryStorage(
				saved({ ...DEFAULT_SETTINGS, boil: true, reducedMotion: true }),
			);
			const store = createGameStore({ storage });
			expect(store.getState().settings).toMatchObject({
				boil: true,
				reducedMotion: true,
			});
			expect(store.getState().screen).toBe('title');
		});

		it('fills in settings missing from an older save', () => {
			const { storage } = memoryStorage(saved({ volume: 0.3 }));
			const store = createGameStore({ storage });
			expect(store.getState().settings).toEqual({
				...DEFAULT_SETTINGS,
				volume: 0.3,
			});
		});

		it('ignores unreadable saves', () => {
			const { storage } = memoryStorage({
				[SETTINGS_STORAGE_KEY]: '{not json',
			});
			const store = createGameStore({ storage });
			expect(store.getState().settings).toEqual(DEFAULT_SETTINGS);
		});
	});
});

describe('applySettings', () => {
	it('applies reduced motion now and whenever it changes', () => {
		const store = createGameStore(memoryStorage());
		const reducedMotion = vi.fn();
		const stop = applySettings(store, { reducedMotion });
		expect(reducedMotion).toHaveBeenLastCalledWith(false);

		store.getState().updateSettings({ reducedMotion: true });
		expect(reducedMotion).toHaveBeenLastCalledWith(true);

		// other changes don't touch it
		store.getState().updateSettings({ volume: 0.1 });
		store.getState().startRun();
		expect(reducedMotion).toHaveBeenCalledTimes(2);

		stop();
		store.getState().updateSettings({ reducedMotion: false });
		expect(reducedMotion).toHaveBeenCalledTimes(2);
	});

	it('applies restored settings', () => {
		const { storage } = memoryStorage(
			saved({ ...DEFAULT_SETTINGS, reducedMotion: true }),
		);
		const reducedMotion = vi.fn();
		applySettings(createGameStore({ storage }), { reducedMotion });
		expect(reducedMotion).toHaveBeenCalledWith(true);
	});
});
