import { useEffect } from 'react';
import { useGameStore } from '../state';

/**
 * Escape pauses a run when nothing else handled it: open dialogs close
 * themselves on Escape, and an open menu or tooltip marks it handled
 * (`preventDefault`).
 */
export function useEscapeToPause() {
	const store = useGameStore();
	useEffect(() => {
		const pauseOnEscape = (event: KeyboardEvent) => {
			if (event.key !== 'Escape' || event.repeat || event.defaultPrevented) {
				return;
			}
			const { screen, dialogs, pause } = store.getState();
			if (screen === 'playing' && dialogs.length === 0) {
				event.preventDefault();
				pause();
			}
		};
		window.addEventListener('keydown', pauseOnEscape);
		return () => window.removeEventListener('keydown', pauseOnEscape);
	}, [store]);
}
