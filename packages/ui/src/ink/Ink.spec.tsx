import { act, createRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Ink, type InkHandle } from './Ink';

declare global {
	var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function mockReducedMotion(reduce: boolean): void {
	vi.stubGlobal('matchMedia', (query: string) => ({
		matches: reduce && query.includes('reduce'),
		media: query,
		addEventListener: () => undefined,
		removeEventListener: () => undefined,
	}));
}

describe('Ink', () => {
	let container: HTMLElement;
	let root: Root;
	const ink = createRef<InkHandle>();

	const particles = () =>
		container.querySelectorAll('[aria-hidden] > span > span');

	beforeEach(() => {
		vi.useFakeTimers();
		mockReducedMotion(false);
		container = document.createElement('div');
		document.body.append(container);
		root = createRoot(container);
		act(() => root.render(<Ink ref={ink} origin="edge" />));
	});

	afterEach(() => {
		act(() => root.unmount());
		container.remove();
		vi.unstubAllGlobals();
		vi.useRealTimers();
	});

	it('is hidden from assistive technology', () => {
		expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe(
			'true',
		);
	});

	it('adds particles as DOM nodes with their animation values', () => {
		act(() => ink.current?.burst(3));
		vi.advanceTimersByTime(1000);
		expect(particles()).toHaveLength(3);
		const style = (particles()[0] as HTMLElement).style;
		for (const property of ['--angle', '--distance', '--size', '--duration']) {
			expect(style.getPropertyValue(property)).not.toBe('');
		}
	});

	it('removes a particle when its animation ends', () => {
		act(() => ink.current?.burst(1));
		particles()[0]!.dispatchEvent(new Event('animationend'));
		expect(particles()).toHaveLength(0);
	});

	it('caps the particles alive at once', () => {
		act(() => ink.current?.start());
		vi.advanceTimersByTime(90 * 100);
		act(() => ink.current?.stop());
		expect(particles()).toHaveLength(24);
	});

	it('emits nothing under reduced motion', () => {
		mockReducedMotion(true);
		act(() => {
			ink.current?.burst(5);
			ink.current?.start();
		});
		vi.advanceTimersByTime(1000);
		expect(particles()).toHaveLength(0);
	});

	it('stops emitting when unmounted', () => {
		act(() => ink.current?.start());
		act(() => root.unmount());
		expect(vi.getTimerCount()).toBe(0);
		root = createRoot(container);
	});
});
