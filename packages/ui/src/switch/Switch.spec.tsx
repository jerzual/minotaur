import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Switch } from './Switch';

const control = () => screen.getByRole('switch') as HTMLInputElement;

describe('Switch', () => {
	it('is a native checkbox with the switch role, named by its children', () => {
		render(<Switch>Reduced motion</Switch>);
		expect(
			screen
				.getByRole('switch', { name: 'Reduced motion' })
				.getAttribute('type'),
		).toBe('checkbox');
	});

	it('toggles with a click and with Space', async () => {
		const user = userEvent.setup();
		const onChange = vi.fn();
		render(
			<Switch onChange={(event) => onChange(event.target.checked)}>
				Boil
			</Switch>,
		);
		await user.click(control());
		expect(control().checked).toBe(true);
		await user.keyboard(' ');
		expect(control().checked).toBe(false);
		expect(onChange.mock.calls).toEqual([[true], [false]]);
	});

	it('cannot be toggled when disabled', async () => {
		render(<Switch disabled>Boil</Switch>);
		await userEvent.click(control());
		expect(control().checked).toBe(false);
	});
});
