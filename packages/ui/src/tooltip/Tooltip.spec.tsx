import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Tooltip } from './Tooltip';

const tooltip = () => screen.getByRole('tooltip', { hidden: true });
const isOpen = () => tooltip().hasAttribute('data-popover-open');

describe('Tooltip', () => {
	it('is a manual popover with the tooltip role', () => {
		render(
			<Tooltip content="Inventory">
				<button aria-label="Inventory">I</button>
			</Tooltip>,
		);
		expect(tooltip().getAttribute('popover')).toBe('manual');
		expect(tooltip().textContent).toBe('Inventory');
		expect(isOpen()).toBe(false);
	});

	it('shows on hover and hides when left', async () => {
		const user = userEvent.setup();
		render(
			<Tooltip content="Inventory">
				<button aria-label="Inventory">I</button>
			</Tooltip>,
		);
		await user.hover(screen.getByRole('button'));
		expect(isOpen()).toBe(true);
		await user.unhover(screen.getByRole('button'));
		expect(isOpen()).toBe(false);
	});

	it('shows on keyboard focus, hides on Escape and on blur', async () => {
		const user = userEvent.setup();
		render(
			<Tooltip content="Inventory">
				<button aria-label="Inventory">I</button>
			</Tooltip>,
		);
		await user.tab();
		expect(isOpen()).toBe(true);
		await user.keyboard('{Escape}');
		expect(isOpen()).toBe(false);
		await user.hover(screen.getByRole('button'));
		await user.tab();
		expect(isOpen()).toBe(false);
	});

	it('shows nothing without content', async () => {
		render(
			<Tooltip content="">
				<button>I</button>
			</Tooltip>,
		);
		await userEvent.hover(screen.getByRole('button'));
		expect(isOpen()).toBe(false);
	});

	it('anchors itself to its trigger', () => {
		render(
			<Tooltip content="Map" position="above">
				<button>M</button>
			</Tooltip>,
		);
		const anchor = screen.getByRole('button').parentElement!;
		const name =
			anchor.style.getPropertyValue('anchor-name') ||
			(anchor.style as unknown as Record<string, string>).anchorName;
		const used =
			tooltip().style.getPropertyValue('position-anchor') ||
			(tooltip().style as unknown as Record<string, string>).positionAnchor;
		expect(name).toMatch(/^--ui-tooltip-/);
		expect(used).toBe(name);
		expect(tooltip().classList.contains('above')).toBe(true);
	});

	it('defaults to above, with the arrow on that side', () => {
		render(
			<Tooltip content="Map">
				<button>M</button>
			</Tooltip>,
		);
		expect(tooltip().classList.contains('above')).toBe(true);
		expect(tooltip().dataset.side).toBe('above');
	});

	it('points the arrow at the side it actually landed on', async () => {
		render(
			<Tooltip content="Map" position="above">
				<button>M</button>
			</Tooltip>,
		);
		const trigger = screen.getByRole('button').parentElement!;
		// No room above: the panel was flipped below its trigger.
		trigger.getBoundingClientRect = () => new DOMRect(100, 10, 40, 40);
		tooltip().getBoundingClientRect = () => new DOMRect(90, 62, 60, 24);
		await userEvent.hover(screen.getByRole('button'));
		expect(tooltip().dataset.side).toBe('below');
	});

	describe('controlled', () => {
		const trigger = (open: boolean, content = 'Locked door') => (
			<Tooltip content={content} open={open}>
				<button aria-label="Door">D</button>
			</Tooltip>
		);

		it('shows and hides with the open prop', () => {
			const { rerender } = render(trigger(false));
			expect(isOpen()).toBe(false);
			rerender(trigger(true));
			expect(isOpen()).toBe(true);
			rerender(trigger(false));
			expect(isOpen()).toBe(false);
		});

		it('ignores hover, focus and Escape', async () => {
			const user = userEvent.setup();
			const { rerender } = render(trigger(false));
			await user.hover(screen.getByRole('button'));
			await user.tab();
			expect(isOpen()).toBe(false);

			rerender(trigger(true));
			await user.keyboard('{Escape}');
			await user.unhover(screen.getByRole('button'));
			await user.tab();
			expect(isOpen()).toBe(true);
		});

		it('stays hidden while open but empty', () => {
			const { rerender } = render(trigger(true, ''));
			expect(isOpen()).toBe(false);
			rerender(trigger(true));
			expect(isOpen()).toBe(true);
		});
	});

	it('keeps Escape to itself only while open', () => {
		render(
			<Tooltip content="Inventory">
				<button aria-label="Inventory">I</button>
			</Tooltip>,
		);
		const button = screen.getByRole('button');
		fireEvent.focus(button);
		expect(fireEvent.keyDown(button, { key: 'Escape' })).toBe(false);
		expect(isOpen()).toBe(false);
		expect(fireEvent.keyDown(button, { key: 'Escape' })).toBe(true);
	});

	it('hides when its content is emptied while showing', async () => {
		const user = userEvent.setup();
		const tip = (content: string) => (
			<Tooltip content={content}>
				<button aria-label="Menu">M</button>
			</Tooltip>
		);
		const { rerender } = render(tip('Menu'));
		await user.hover(screen.getByRole('button'));
		expect(isOpen()).toBe(true);
		rerender(tip(''));
		expect(isOpen()).toBe(false);
	});
});
