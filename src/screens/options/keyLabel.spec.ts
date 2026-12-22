import { describe, expect, it } from 'vitest';
import { keyLabel } from './keyLabel';

describe('keyLabel', () => {
	it.each([
		['KeyW', 'W'],
		['Digit1', '1'],
		['Numpad7', '7'],
		['ArrowUp', 'Up arrow'],
		['Space', 'Space'],
		['ShiftLeft', 'Left Shift'],
		['BracketLeft', 'Bracket Left'],
		['F5', 'F5'],
	])('%s reads as %s', (code, label) => {
		expect(keyLabel(code)).toBe(label);
	});
});
