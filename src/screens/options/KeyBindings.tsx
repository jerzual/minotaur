import { useEffect, useId, useState } from 'react';
import { Button } from '@minotaur/ui';
import { BINDABLE_ACTIONS, useGame, type BindableAction } from '../../state';
import { ACTION_LABELS, keyLabel } from './keyLabel';
import styles from './OptionsDialog.module.css';

/** Keys that stay with the UI and can't be bound to a game action. */
const RESERVED = new Set(['Escape', 'Tab']);

/**
 * One button per action showing its key. Pressing it waits for the next key,
 * which becomes the binding; Escape cancels.
 */
export function KeyBindings() {
	const bindings = useGame((state) => state.settings.keyBindings);
	const bindKey = useGame((state) => state.bindKey);
	const [listening, setListening] = useState<BindableAction | null>(null);
	const id = useId();

	useEffect(() => {
		if (!listening) return;
		const capture = (event: KeyboardEvent) => {
			if (event.code === 'Tab') {
				setListening(null);
				return; // let focus move on
			}
			// Keep the key from the dialog (Escape would close it) and the page.
			event.preventDefault();
			event.stopPropagation();
			if (!RESERVED.has(event.code)) bindKey(listening, event.code);
			setListening(null);
		};
		window.addEventListener('keydown', capture, { capture: true });
		return () =>
			window.removeEventListener('keydown', capture, { capture: true });
	}, [listening, bindKey]);

	return (
		<ul className={styles.bindings}>
			{BINDABLE_ACTIONS.map((action) => {
				const waiting = listening === action;
				return (
					<li key={action}>
						<span id={`${id}-${action}`}>{ACTION_LABELS[action]}</span>
						<Button
							aria-labelledby={`${id}-${action} ${id}-${action}-key`}
							aria-pressed={waiting}
							onClick={() => setListening(waiting ? null : action)}
							onBlur={() => waiting && setListening(null)}
						>
							<span id={`${id}-${action}-key`}>
								{waiting ? 'Press a key' : keyLabel(bindings[action])}
							</span>
						</Button>
					</li>
				);
			})}
		</ul>
	);
}
