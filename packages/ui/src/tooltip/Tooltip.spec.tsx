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
});
