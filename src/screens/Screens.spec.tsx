import {
	act,
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { StateStorage } from 'zustand/middleware';
import Seed from '../scripts/model/Seed';
import { createGameStore, DEFAULT_SETTINGS, GameStoreProvider } from '../state';
import { Screens } from './Screens';

const memory: StateStorage = {
	getItem: () => null,
	setItem: () => {},
	removeItem: () => {},
};

function setup(seed = 'ABCD1234') {
	const store = createGameStore({ storage: memory, seed });
	const user = userEvent.setup();
	render(
		<GameStoreProvider value={store}>
			<Screens />
		</GameStoreProvider>,
	);
	return { store, user };
}

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const dialog = (name: string) => screen.getByRole('dialog', { name });
const openDialogs = () =>
	[...document.querySelectorAll('dialog[open]')]
		.filter((d) => !d.hasAttribute('data-closing'))
		.map((d) => d.getAttribute('aria-labelledby'))
		.map((id) => document.getElementById(id!)?.textContent);
/** Waits for the last dialog to finish closing (they fade out first). */
const closed = () =>
	waitFor(() => expect(document.querySelector('dialog[open]')).toBeNull());

describe('title screen', () => {
	it('starts with the seed focused and filled in', () => {
		setup('ABCD1234');
		expect(screen.getByRole('heading', { name: 'Minotaur' })).toBeTruthy();
		const seed = screen.getByRole('textbox', { name: 'Seed' });
		expect((seed as HTMLInputElement).value).toBe('ABCD1234');
		expect(document.activeElement).toBe(seed);
	});

	it('upper-cases typed seeds and drops characters a seed cannot have', async () => {
		const { user } = setup();
		const seed = screen.getByRole('textbox', { name: 'Seed' });
		await user.clear(seed);
		await user.type(seed, 'ab-c d12');
		expect((seed as HTMLInputElement).value).toBe('ABCD12');
	});

	it('refuses to play on an invalid seed and says why', async () => {
		const { user, store } = setup();
		const seed = screen.getByRole('textbox', { name: 'Seed' });
		await user.clear(seed);
		await user.type(seed, 'ABC{Enter}');
		expect(store.getState().screen).toBe('title');
		expect(seed.getAttribute('aria-invalid')).toBe('true');
		expect(screen.getByText(/use exactly 8 letters or digits/i)).toBeTruthy();
	});

	it('fills a random seed or the daily seed', async () => {
		const { user } = setup();
		const seed = screen.getByRole('textbox', {
			name: 'Seed',
		}) as HTMLInputElement;
		await user.click(button('Random'));
		expect(Seed.isValid(seed.value)).toBe(true);
		await user.click(button('Daily seed'));
		expect(seed.value).toBe(Seed.dailyString());
	});

	it('plays on the typed seed with Enter', async () => {
		const { user, store } = setup();
		const seed = screen.getByRole('textbox', { name: 'Seed' });
		await user.clear(seed);
		await user.type(seed, 'zzzz9999{Enter}');
		expect(store.getState()).toMatchObject({
			screen: 'playing',
			seed: 'ZZZZ9999',
		});
		expect(screen.queryByRole('heading', { name: 'Minotaur' })).toBeNull();
		expect(screen.getByRole('navigation', { name: 'Game menu' })).toBeTruthy();
	});

	it('ignores Escape', async () => {
		const { user, store } = setup();
		await user.keyboard('{Escape}');
		expect(store.getState()).toMatchObject({ screen: 'title', dialogs: [] });
	});

	it('opens the credits and gives focus back when they close', async () => {
		const { user } = setup();
		await user.tab(); // Random
		await user.tab(); // Daily seed
		await user.tab(); // Play
		await user.tab(); // Options
		await user.tab(); // Credits
		expect(document.activeElement).toBe(button('Credits'));
		await user.keyboard('{Enter}');
		expect(openDialogs()).toEqual(['Credits']);
		expect(
			within(dialog('Credits')).getByText(/SIL Open Font License/),
		).toBeTruthy();
		expect(
			within(dialog('Credits'))
				.getByRole('link', { name: 'ways.unseen' })
				.getAttribute('href'),
		).toBe('https://linktr.ee/ways.unseen');

		await user.click(
			within(dialog('Credits')).getByRole('button', { name: 'Back' }),
		);
		await closed();
		expect(document.activeElement).toBe(button('Credits'));
	});
});

describe('during a run', () => {
	async function playing() {
		const ctx = setup();
		await ctx.user.keyboard('{Enter}');
		expect(ctx.store.getState().screen).toBe('playing');
		return ctx;
	}

	it('pauses on Escape and resumes on the next one', async () => {
		const { user, store } = await playing();
		await user.keyboard('{Escape}');
		expect(store.getState()).toMatchObject({
			paused: true,
			dialogs: ['pause'],
		});
		expect(openDialogs()).toEqual(['Paused']);
		expect(dialog('Paused').contains(document.activeElement)).toBe(true);

		await user.keyboard('{Escape}');
		expect(store.getState()).toMatchObject({ paused: false, dialogs: [] });
		await closed();
	});

	it('resumes from the pause dialog', async () => {
		const { user, store } = await playing();
		await user.keyboard('{Escape}');
		await user.click(
			within(dialog('Paused')).getByRole('button', { name: 'Resume' }),
		);
		expect(store.getState().paused).toBe(false);
		await closed();
	});

	it('opens options over the pause dialog, and Escape goes back to it', async () => {
		const { user, store } = await playing();
		await user.keyboard('{Escape}');
		const optionsButton = within(dialog('Paused')).getByRole('button', {
			name: 'Options',
		});
		await user.click(optionsButton);
		expect(store.getState().dialogs).toEqual(['pause', 'options']);

		await user.keyboard('{Escape}');
		expect(store.getState()).toMatchObject({
			paused: true,
			dialogs: ['pause'],
		});
		await waitFor(() => expect(openDialogs()).toEqual(['Paused']));
		await waitFor(() => expect(document.activeElement).toBe(optionsButton));
	});

	it('quits to the title screen', async () => {
		const { user, store } = await playing();
		await user.keyboard('{Escape}');
		await user.click(button('Quit to title'));
		expect(store.getState()).toMatchObject({ screen: 'title', dialogs: [] });
		expect(screen.getByRole('heading', { name: 'Minotaur' })).toBeTruthy();
		await closed();
	});

	describe('quick menu', () => {
		it('closes on Escape without pausing', async () => {
			const { user, store } = await playing();
			await user.click(button('Game menu'));
			expect(button('Game menu').getAttribute('aria-expanded')).toBe('true');
			await user.keyboard('{Escape}');
			expect(button('Game menu').getAttribute('aria-expanded')).toBe('false');
			expect(store.getState().paused).toBe(false);
		});

		it('pauses, and opens options and credits', async () => {
			const { user, store } = await playing();
			await user.click(button('Game menu'));
			await user.click(button('Pause'));
			expect(store.getState().dialogs).toEqual(['pause']);
			await user.keyboard('{Escape}');
			await closed();

			await user.click(button('Options'));
			expect(store.getState()).toMatchObject({
				dialogs: ['options'],
				paused: true,
			});
			await user.keyboard('{Escape}');
			await closed();

			await user.click(button('Credits'));
			expect(store.getState().dialogs).toEqual(['credits']);
		});
	});
});

describe('options', () => {
	async function openOptions() {
		const ctx = setup();
		await ctx.user.click(button('Options'));
		return { ...ctx, options: within(dialog('Options')) };
	}

	it('changes and saves the settings', async () => {
		const { user, store, options } = await openOptions();
		await user.click(options.getByRole('switch', { name: 'Reduce motion' }));
		await user.click(options.getByRole('switch', { name: 'Line boil' }));
		const volume = options.getByRole('slider', { name: /volume/i });
		// jsdom doesn't move range inputs with the arrow keys
		fireEvent.change(volume, { target: { value: '79' } });
		expect(store.getState().settings).toMatchObject({
			reducedMotion: true,
			boil: true,
			volume: 0.79,
		});
		expect(volume.getAttribute('aria-valuetext')).toBe('79%');
	});

	it('rebinds a key to the next key pressed', async () => {
		const { user, store, options } = await openOptions();
		const moveUp = options.getByRole('button', { name: 'Move up W' });
		await user.click(moveUp);
		expect(moveUp.getAttribute('aria-pressed')).toBe('true');
		expect(moveUp.textContent).toBe('Press a key');
		await user.keyboard('{ArrowUp}');
		expect(store.getState().settings.keyBindings.moveUp).toBe('ArrowUp');
		expect(moveUp.textContent).toBe('Up arrow');
		expect(moveUp.getAttribute('aria-pressed')).toBe('false');
	});

	it('cancels a rebind on Escape without closing the dialog', async () => {
		const { user, store, options } = await openOptions();
		await user.click(options.getByRole('button', { name: 'Interact E' }));
		await user.keyboard('{Escape}');
		expect(store.getState().settings.keyBindings.interact).toBe('KeyE');
		expect(store.getState().dialogs).toEqual(['options']);
		expect(options.getByRole('button', { name: 'Interact E' })).toBeTruthy();
	});

	it('resets to the defaults', async () => {
		const { user, store, options } = await openOptions();
		await user.click(options.getByRole('switch', { name: 'Reduce motion' }));
		await user.click(
			options.getByRole('button', { name: 'Reset to defaults' }),
		);
		expect(store.getState().settings).toEqual(DEFAULT_SETTINGS);
	});

	it('closes with Done and gives focus back to the title screen', async () => {
		const { user } = await openOptions();
		await user.click(
			within(dialog('Options')).getByRole('button', { name: 'Done' }),
		);
		await closed();
		expect(document.activeElement).toBe(button('Options'));
	});
});

describe('store changes from outside', () => {
	it('shows the dialogs the store opens', async () => {
		const { store } = setup();
		act(() => store.getState().openDialog('credits'));
		expect(openDialogs()).toEqual(['Credits']);
	});
});
