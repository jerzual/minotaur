import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Spinner } from './Spinner';

describe('Spinner', () => {
	it('is a status announcing its label', () => {
		render(<Spinner label="Generating dungeon" />);
		expect(screen.getByRole('status').textContent).toBe('Generating dungeon');
	});

	it('defaults to "Loading"', () => {
		render(<Spinner />);
		expect(screen.getByRole('status').textContent).toBe('Loading');
	});

	it('never shrinks below the size the goo filter keeps', () => {
		render(<Spinner size={24} />);
		expect(
			screen.getByRole('status').style.getPropertyValue('--ui-spinner-size'),
		).toBe('40px');
	});

	it('draws three or four orbiting dots around a core', () => {
		const { container } = render(<Spinner />);
		const orbits = container.querySelectorAll('.orbit');
		expect([3, 4]).toContain(orbits.length);
		for (const orbit of orbits) {
			const style = (orbit as HTMLElement).style;
			expect(style.getPropertyValue('--squash')).not.toBe('');
			expect(style.getPropertyValue('--tilt')).toMatch(/deg$/);
		}
	});

	it('takes its size as a custom property', () => {
		render(<Spinner size={64} />);
		expect(
			screen.getByRole('status').style.getPropertyValue('--ui-spinner-size'),
		).toBe('64px');
	});
});
