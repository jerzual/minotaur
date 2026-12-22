import type { BindableAction } from '../../state';

/** How each bindable action is named in the options. */
export const ACTION_LABELS: Record<BindableAction, string> = {
	moveUp: 'Move up',
	moveDown: 'Move down',
	moveLeft: 'Move left',
	moveRight: 'Move right',
	interact: 'Interact',
};

const NAMED: Record<string, string> = {
	ArrowUp: 'Up arrow',
	ArrowDown: 'Down arrow',
	ArrowLeft: 'Left arrow',
	ArrowRight: 'Right arrow',
	Space: 'Space',
	Enter: 'Enter',
	ShiftLeft: 'Left Shift',
	ShiftRight: 'Right Shift',
	ControlLeft: 'Left Ctrl',
	ControlRight: 'Right Ctrl',
	AltLeft: 'Left Alt',
	AltRight: 'Right Alt',
	Tab: 'Tab',
	Backspace: 'Backspace',
};

/**
 * A readable name for a `KeyboardEvent.code`. Codes name physical keys by
 * their US-layout position, so `KeyW` is shown as W whatever the layout.
 */
export function keyLabel(code: string): string {
	if (code in NAMED) return NAMED[code]!;
	const key = /^Key([A-Z])$/.exec(code);
	if (key) return key[1]!;
	const digit = /^(?:Digit|Numpad)(\d)$/.exec(code);
	if (digit) return digit[1]!;
	// Fall back to the code with spaces: "BracketLeft" → "Bracket Left"
	return code.replace(/([a-z])([A-Z0-9])/g, '$1 $2');
}
