import { describe, expect, it, vi } from 'vitest';
import type { StateStorage } from 'zustand/middleware';
import { createGameStore } from './gameStore';
import { readSeed, syncSeedToUrl, withSeed } from './urlSeed';

const storage: StateStorage = {
	getItem: () => null,
	setItem: () => {},
	removeItem: () => {},
};

describe('readSeed', () => {
	it('reads a valid seed, upper-cased', () => {
		expect(readSeed('https://game.test/?seed=ABCD1234')).toBe('ABCD1234');
		expect(readSeed('https://game.test/?seed=abcd1234')).toBe('ABCD1234');
	});

	it('ignores a missing or invalid seed', () => {
		expect(readSeed('https://game.test/')).toBeUndefined();
		expect(readSeed('https://game.test/?seed=')).toBeUndefined();
		expect(readSeed('https://game.test/?seed=SHORT')).toBeUndefined();
		expect(readSeed('https://game.test/?seed=ABCD-234')).toBeUndefined();
	});
});

describe('withSeed', () => {
	it('sets the seed and keeps the rest of the URL', () => {
		expect(
			withSeed('https://game.test/minotaur/?debug=1#top', 'ABCD1234'),
		).toBe('https://game.test/minotaur/?debug=1&seed=ABCD1234#top');
	});

	it('replaces an existing seed', () => {
		expect(withSeed('https://game.test/?seed=AAAAAAAA', 'BBBBBBBB')).toBe(
			'https://game.test/?seed=BBBBBBBB',
		);
	});
});

describe('syncSeedToUrl', () => {
	function setup(href = 'https://game.test/') {
		const location = { href };
		const history = {
			state: { kept: true },
			replaceState: vi.fn((_state: unknown, _unused: string, url: string) => {
				location.href = url;
			}),
		};
		const store = createGameStore({ storage, seed: 'AAAAAAAA' });
		const stop = syncSeedToUrl(store, location, history);
		return { location, history, store, stop };
	}

	it('leaves the URL alone on the title screen', () => {
		const { history, store } = setup();
		store.getState().setSeed('BBBBBBBB');
		expect(history.replaceState).not.toHaveBeenCalled();
	});

	it('writes the seed when a run starts, keeping the history state', () => {
		const { location, history, store } = setup();
		store.getState().startRun();
		expect(location.href).toBe('https://game.test/?seed=AAAAAAAA');
		expect(history.replaceState).toHaveBeenCalledWith(
			{ kept: true },
			'',
			'https://game.test/?seed=AAAAAAAA',
		);
	});

	it('writes a new seed during a run, and nothing for other changes', () => {
		const { location, history, store } = setup();
		store.getState().startRun();
		store.getState().pause();
		store.getState().resume();
		expect(history.replaceState).toHaveBeenCalledTimes(1);

		store.getState().startRun('CCCCCCCC');
		expect(location.href).toBe('https://game.test/?seed=CCCCCCCC');
		expect(history.replaceState).toHaveBeenCalledTimes(2);
	});

	it('skips the write when the URL already has the seed', () => {
		const { history, store } = setup('https://game.test/?seed=AAAAAAAA');
		store.getState().startRun();
		expect(history.replaceState).not.toHaveBeenCalled();
	});

	it('round-trips: the written URL reads back as the same seed', () => {
		const { location, store } = setup();
		store.getState().startRun('D4ILY123');
		expect(readSeed(location.href)).toBe('D4ILY123');
	});

	it('stops writing once unsubscribed', () => {
		const { history, store, stop } = setup();
		stop();
		store.getState().startRun();
		expect(history.replaceState).not.toHaveBeenCalled();
	});
});
