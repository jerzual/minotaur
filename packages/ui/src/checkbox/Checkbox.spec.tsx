import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { particles } from '../../test/ink';
import { Checkbox } from './Checkbox';

const box = () => screen.getByRole('checkbox') as HTMLInputElement;

describe('Checkbox', () => {
	it('is a native checkbox named by its children', () => {
		render(<Checkbox>Line boil</Checkbox>);
		expect(screen.getByRole('checkbox', { name: 'Line boil' })).toBeTruthy();
	});

	it('toggles with a click on the label and with Space', async () => {
		const user = userEvent.setup();
		render(<Checkbox>Line boil</Checkbox>);
		await user.click(screen.getByText('Line boil'));
		expect(box().checked).toBe(true);
		await user.keyboard(' ');
		expect(box().checked).toBe(false);
	});

	it('splashes ink when checked, not when unchecked', async () => {
		const user = userEvent.setup();
		render(<Checkbox defaultChecked>Line boil</Checkbox>);
		await user.click(box());
		expect(particles()).toBe(0);
		await user.click(box());
		expect(particles()).toBeGreaterThan(0);
	});

	it('works controlled, and calls onChange with the event', async () => {
		const onChange = vi.fn();
		function Controlled() {
			const [checked, setChecked] = useState(false);
			return (
				<Checkbox
					checked={checked}
					onChange={(event) => {
						onChange(event.target.checked);
						setChecked(event.target.checked);
					}}
				>
					Line boil
				</Checkbox>
			);
		}
		render(<Controlled />);
		await userEvent.click(box());
		expect(onChange).toHaveBeenCalledWith(true);
		expect(box().checked).toBe(true);
	});

	it('cannot be toggled when disabled', async () => {
		render(<Checkbox disabled>Line boil</Checkbox>);
		await userEvent.click(box());
		expect(box().checked).toBe(false);
		expect(particles()).toBe(0);
	});
});
