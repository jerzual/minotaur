import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Card } from './Card';

describe('Card', () => {
	it('renders its title, content and actions', () => {
		render(
			<Card title={<h3>Inventory</h3>} actions={<button>Close</button>}>
				<p>Empty</p>
			</Card>,
		);
		expect(screen.getByRole('heading', { name: 'Inventory' })).toBeTruthy();
		expect(screen.getByText('Empty')).toBeTruthy();
		expect(screen.getByRole('button', { name: 'Close' })).toBeTruthy();
	});

	it('leaves out the slots it is not given', () => {
		const { container } = render(<Card>Only content</Card>);
		expect(container.firstElementChild?.children).toHaveLength(1);
	});

	it('passes other props to its root', () => {
		render(<Card aria-label="Stats" role="region" />);
		expect(screen.getByRole('region', { name: 'Stats' })).toBeTruthy();
	});
});
