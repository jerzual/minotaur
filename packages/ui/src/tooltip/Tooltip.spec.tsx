import { render, screen } from '@testing-library/react';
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
});
