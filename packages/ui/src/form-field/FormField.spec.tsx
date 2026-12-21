import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { particles } from '../../test/ink';
import { FormField, Input, Select, Textarea } from './FormField';

describe('FormField', () => {
	it('labels its control and describes it with the hint', () => {
		render(
			<FormField label="Seed" hint="8 letters or digits">
				<Input />
			</FormField>,
		);
		const input = screen.getByRole('textbox', { name: 'Seed' });
		expect(input.getAttribute('aria-invalid')).toBeNull();
		const hint = document.getElementById(
			input.getAttribute('aria-describedby')!,
		);
		expect(hint?.textContent).toBe('8 letters or digits');
	});

	it('shows the error instead of the hint and marks the control invalid', () => {
		render(
			<FormField
				label="Seed"
				hint="8 letters or digits"
				error="Letters and digits only"
			>
				<Input />
			</FormField>,
		);
		const input = screen.getByRole('textbox', { name: 'Seed' });
		expect(input.getAttribute('aria-invalid')).toBe('true');
		expect(
			document.getElementById(input.getAttribute('aria-describedby')!)
				?.textContent,
		).toBe('Letters and digits only');
		expect(screen.queryByText('8 letters or digits')).toBeNull();
	});

	it('leaves aria-describedby out when there is nothing to say', () => {
		render(
			<FormField label="Seed">
				<Input />
			</FormField>,
		);
		expect(screen.getByRole('textbox').hasAttribute('aria-describedby')).toBe(
			false,
		);
	});

	it('lets the control keep its own id', () => {
		render(
			<FormField label="Seed">
				<Input id="seed" />
			</FormField>,
		);
		expect(screen.getByRole('textbox').id).toBe('seed');
	});

	it('wires selects and text areas the same way', () => {
		render(
			<>
				<FormField label="Difficulty">
					<Select defaultValue="normal">
						<option value="normal">Normal</option>
						<option value="hard">Hard</option>
					</Select>
				</FormField>
				<FormField label="Notes">
					<Textarea />
				</FormField>
			</>,
		);
		expect(screen.getByRole('combobox', { name: 'Difficulty' })).toBeTruthy();
		expect(screen.getByRole('textbox', { name: 'Notes' })).toBeTruthy();
	});

	it('oozes ink when the control gets focus', async () => {
		render(
			<FormField label="Seed">
				<Input />
			</FormField>,
		);
		expect(particles()).toBe(0);
		await userEvent.click(screen.getByRole('textbox'));
		expect(particles()).toBeGreaterThan(0);
	});

	it('works without a field around it', () => {
		render(<Input aria-label="Loose" />);
		expect(screen.getByRole('textbox', { name: 'Loose' }).id).toBe('');
	});
});
