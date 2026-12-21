import { useSyncExternalStore } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

function query(): MediaQueryList | null {
	return typeof matchMedia === 'function' ? matchMedia(QUERY) : null;
}

/** Current value of `prefers-reduced-motion: reduce`; false where unsupported. */
export function prefersReducedMotion(): boolean {
	return query()?.matches ?? false;
}

function subscribe(onChange: () => void): () => void {
	const list = query();
	list?.addEventListener('change', onChange);
	return () => list?.removeEventListener('change', onChange);
}

/** `prefers-reduced-motion: reduce`, re-rendering when the setting changes. */
export function useReducedMotion(): boolean {
	return useSyncExternalStore(subscribe, prefersReducedMotion, () => false);
}
