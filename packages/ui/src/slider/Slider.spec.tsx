import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { particles } from '../../test/ink';
import { Slider } from './Slider';

const range = () => screen.getByRole('slider') as HTMLInputElement;
const ratio = (container: HTMLElement) =>
	(container.firstElementChild as HTMLElement).style.getPropertyValue(
		'--ui-slider-ratio',
	);

describe('Slider', () => {
	it('is a native range input labelled by its children', () => {
		render(
			<Slider min={0} max={10} defaultValue={4}>
				Volume
			</Slider>,
		);
		const input = screen.getByRole('slider', {
			name: 'Volume',
		}) as HTMLInputElement;
		expect([input.min, input.max, input.value]).toEqual(['0', '10', '4']);
	});

	it('fills up to the value when uncontrolled', () => {
		const { container } = render(<Slider defaultValue={25}>Volume</Slider>);
		expect(ratio(container)).toBe('0.25');
		fireEvent.change(range(), { target: { value: '75' } });
		expect(ratio(container)).toBe('0.75');
	});

	it('follows its value when controlled', () => {
		const onChange = vi.fn();
		function Controlled() {
			const [value, setValue] = useState(10);
			return (
				<Slider
					max={20}
					value={value}
					onChange={(event) => {
						onChange(event.target.valueAsNumber);
						setValue(event.target.valueAsNumber);
					}}
				>
					Volume
				</Slider>
			);
		}
		const { container } = render(<Controlled />);
		expect(ratio(container)).toBe('0.5');
		fireEvent.change(range(), { target: { value: '20' } });
		expect(onChange).toHaveBeenCalledWith(20);
		expect(ratio(container)).toBe('1');
	});

	it('clamps the fill to the rail', () => {
		const { container } = render(
			<Slider min={10} max={10} value={10} onChange={() => {}} />,
		);
		expect(ratio(container)).toBe('0');
	});

	it('spills 8 particles when grabbed and 8 more when released', () => {
		vi.useFakeTimers();
		try {
			render(<Slider>Volume</Slider>);
			fireEvent.pointerDown(range());
			vi.advanceTimersByTime(2000);
			expect(particles()).toBe(8);
			fireEvent.pointerUp(document);
			vi.advanceTimersByTime(2000);
			// jsdom never fires animationend, so the first eight are still there
			expect(particles()).toBe(16);
		} finally {
			vi.useRealTimers();
		}
	});

	it('stays dry when disabled', () => {
		render(<Slider disabled>Volume</Slider>);
		fireEvent.pointerDown(range());
		fireEvent.pointerUp(document);
		expect(particles()).toBe(0);
	});
});
