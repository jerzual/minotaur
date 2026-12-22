import { useSyncExternalStore } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

/**
 * Set on the root element (`<html>`) to reduce motion from an app setting,
 * on top of the OS preference. The library's CSS and `prefersReducedMotion()`
 * honour either.
 */
export const REDUCED_MOTION_ATTRIBUTE = 'data-ui-reduced-motion';

function query(): MediaQueryList | null {
	return typeof matchMedia === 'function' ? matchMedia(QUERY) : null;
}

function root(): HTMLElement | null {
	return typeof document === 'undefined' ? null : document.documentElement;
}

/** True when the OS asks for reduced motion or the root attribute is set. */
export function prefersReducedMotion(): boolean {
	return (
		(query()?.matches ?? false) ||
		(root()?.hasAttribute(REDUCED_MOTION_ATTRIBUTE) ?? false)
	);
}

/** Turns the app-level override on or off (sets or removes the root attribute). */
export function setReducedMotion(reduce: boolean): void {
	root()?.toggleAttribute(REDUCED_MOTION_ATTRIBUTE, reduce);
}

function subscribe(onChange: () => void): () => void {
	const list = query();
	list?.addEventListener('change', onChange);
	const element = root();
	const observer =
		element && typeof MutationObserver === 'function'
			? new MutationObserver(onChange)
			: null;
	observer?.observe(element!, {
		attributes: true,
		attributeFilter: [REDUCED_MOTION_ATTRIBUTE],
	});
	return () => {
		list?.removeEventListener('change', onChange);
		observer?.disconnect();
	};
}

/** `prefersReducedMotion()`, re-rendering when either source changes. */
export function useReducedMotion(): boolean {
	return useSyncExternalStore(subscribe, prefersReducedMotion, () => false);
}
