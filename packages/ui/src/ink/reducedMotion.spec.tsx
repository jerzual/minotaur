import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	prefersReducedMotion,
	REDUCED_MOTION_ATTRIBUTE,
	setReducedMotion,
	useReducedMotion,
} from './reducedMotion';

function mockOsPreference(reduce: boolean): void {
	vi.stubGlobal('matchMedia', (query: string) => ({
		matches: reduce,
		media: query,
		addEventListener: () => undefined,
		removeEventListener: () => undefined,
	}));
}

function Probe() {
	return <output>{useReducedMotion() ? 'reduce' : 'full'}</output>;
}

describe('reduced motion', () => {
	afterEach(() => {
		setReducedMotion(false);
		vi.unstubAllGlobals();
	});

	it('follows the OS preference', () => {
		mockOsPreference(true);
		expect(prefersReducedMotion()).toBe(true);
		mockOsPreference(false);
		expect(prefersReducedMotion()).toBe(false);
	});

	it('is also turned on by the root attribute', () => {
		mockOsPreference(false);
		setReducedMotion(true);
		expect(
			document.documentElement.hasAttribute(REDUCED_MOTION_ATTRIBUTE),
		).toBe(true);
		expect(prefersReducedMotion()).toBe(true);
		setReducedMotion(false);
		expect(
			document.documentElement.hasAttribute(REDUCED_MOTION_ATTRIBUTE),
		).toBe(false);
		expect(prefersReducedMotion()).toBe(false);
	});

	it('cannot be turned off by the app when the OS asks for it', () => {
		mockOsPreference(true);
		setReducedMotion(false);
		expect(prefersReducedMotion()).toBe(true);
	});

	it('re-renders when the attribute changes', async () => {
		mockOsPreference(false);
		render(<Probe />);
		expect(screen.getByRole('status').textContent).toBe('full');
		// MutationObserver callbacks run as microtasks.
		await act(async () => setReducedMotion(true));
		expect(screen.getByRole('status').textContent).toBe('reduce');
		await act(async () => setReducedMotion(false));
		expect(screen.getByRole('status').textContent).toBe('full');
	});
});
