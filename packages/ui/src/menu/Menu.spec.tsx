import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MapIcon } from '../icons/icons';
import { Menu } from './Menu';

const items = (onMap = () => {}) => [
	{ label: 'Map', icon: <MapIcon />, onSelect: onMap },
	{ label: 'Credits', icon: <MapIcon />, href: '/credits' },
];

const toggle = () => screen.getByRole('button', { name: 'Menu' });
const list = () =>
	document.getElementById(toggle().getAttribute('aria-controls')!)!;

describe('Menu', () => {
	it('is a named navigation with a collapsed toggle', () => {
		render(<Menu items={items()} />);
		expect(screen.getByRole('navigation', { name: 'Menu' })).toBeTruthy();
		expect(toggle().getAttribute('aria-expanded')).toBe('false');
		expect(list().hasAttribute('inert')).toBe(true);
	});

	it('opens and closes with its toggle', async () => {
		const user = userEvent.setup();
		render(<Menu items={items()} />);
		await user.click(toggle());
		expect(toggle().getAttribute('aria-expanded')).toBe('true');
		expect(list().hasAttribute('inert')).toBe(false);
		await user.click(toggle());
		expect(toggle().getAttribute('aria-expanded')).toBe('false');
	});

	it('renders buttons and links, each named by its label', async () => {
		const onMap = vi.fn();
		render(<Menu items={items(onMap)} defaultOpen />);
		await userEvent.click(screen.getByRole('button', { name: 'Map' }));
		expect(onMap).toHaveBeenCalledOnce();
		expect(
			screen.getByRole('link', { name: 'Credits' }).getAttribute('href'),
		).toBe('/credits');
	});

	it('gives every item a tooltip on its outward side', () => {
		render(<Menu items={items()} arc={[0, 180]} defaultOpen />);
		const tips = screen.getAllByRole('tooltip', { hidden: true });
		expect(tips.map((tip) => [tip.textContent, tip.dataset.side])).toEqual([
			['Map', 'right'],
			['Credits', 'left'],
			// the toggle's tooltip is empty while the menu is open
			['', 'above'],
		]);
	});

	it('places items on the arc around the toggle', () => {
		render(<Menu items={items()} arc={[0, 90]} radius={120} defaultOpen />);
		const angles = screen
			.getAllByRole('listitem')
			.map((item) => item.style.getPropertyValue('--angle'));
		expect(angles).toEqual(['0deg', '90deg']);
		expect(
			screen.getByRole('navigation').style.getPropertyValue('--ui-menu-radius'),
		).toBe('120px');
	});

	it('closes on Escape and gives focus back to the toggle', async () => {
		const user = userEvent.setup();
		render(<Menu items={items()} defaultOpen />);
		screen.getByRole('button', { name: 'Map' }).focus();
		await user.keyboard('{Escape}');
		expect(toggle().getAttribute('aria-expanded')).toBe('false');
		expect(document.activeElement).toBe(toggle());
	});

	it('keeps Escape to itself only while open', async () => {
		const user = userEvent.setup();
		const seen: boolean[] = [];
		const listener = (event: KeyboardEvent) =>
			seen.push(event.defaultPrevented);
		window.addEventListener('keydown', listener);
		render(<Menu items={items()} defaultOpen />);
		screen.getByRole('button', { name: 'Map' }).focus();
		await user.keyboard('{Escape}');
		await user.keyboard('{Escape}');
		window.removeEventListener('keydown', listener);
		expect(seen).toEqual([true, false]);
	});
});
