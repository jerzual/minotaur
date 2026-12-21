import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { particles } from '../../test/ink';
import { Button } from './Button';

describe('Button', () => {
	it('is a plain button by default', async () => {
		const onClick = vi.fn();
		render(<Button onClick={onClick}>Save</Button>);
		const button = screen.getByRole('button', { name: 'Save' });
		expect(button.getAttribute('type')).toBe('button');
		await userEvent.click(button);
		expect(onClick).toHaveBeenCalledOnce();
	});

	it('keeps an explicit type', () => {
		render(<Button type="submit">Go</Button>);
		expect(screen.getByRole('button').getAttribute('type')).toBe('submit');
	});

	it('is a link when given an href', () => {
		render(<Button href="/credits">Credits</Button>);
		expect(
			screen.getByRole('link', { name: 'Credits' }).getAttribute('href'),
		).toBe('/credits');
	});

	it('emits ink while hovered, and stops when left', async () => {
		const user = userEvent.setup();
		render(<Button>Ink</Button>);
		await user.hover(screen.getByRole('button'));
		expect(particles()).toBeGreaterThan(0);
		await user.unhover(screen.getByRole('button'));
		const count = particles();
		await new Promise((resolve) => setTimeout(resolve, 200));
		expect(particles()).toBe(count);
	});

	it('emits ink on keyboard focus', async () => {
		render(<Button>Ink</Button>);
		await userEvent.tab();
		expect(document.activeElement).toBe(screen.getByRole('button'));
		expect(particles()).toBeGreaterThan(0);
	});

	it('stays dry when disabled', async () => {
		render(<Button disabled>Ink</Button>);
		await userEvent.hover(screen.getByRole('button'));
		expect(particles()).toBe(0);
	});

	it('calls the consumer handlers too', async () => {
		const onPointerEnter = vi.fn();
		render(<Button onPointerEnter={onPointerEnter}>Ink</Button>);
		await userEvent.hover(screen.getByRole('button'));
		expect(onPointerEnter).toHaveBeenCalledOnce();
	});

	it('forwards its ref', () => {
		let element: HTMLButtonElement | null = null;
		render(
			<Button ref={(node: HTMLButtonElement | null) => void (element = node)}>
				Ink
			</Button>,
		);
		expect(element).toBe(screen.getByRole('button'));
	});
});
