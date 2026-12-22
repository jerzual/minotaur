import { describe, expect, it } from 'vitest';
import {
	DEFAULT_KEY_BINDINGS,
	DEFAULT_SETTINGS,
	sanitizeSettings,
} from './settings';

describe('sanitizeSettings', () => {
	it('returns the defaults for nothing saved', () => {
		expect(sanitizeSettings(undefined)).toEqual(DEFAULT_SETTINGS);
		expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS);
		expect(sanitizeSettings('garbage')).toEqual(DEFAULT_SETTINGS);
	});

	it('keeps valid values', () => {
		const saved = {
			boil: true,
			reducedMotion: true,
			volume: 0.25,
			keyBindings: { ...DEFAULT_KEY_BINDINGS, interact: 'KeyF' },
		};
		expect(sanitizeSettings(saved)).toEqual(saved);
	});

	it('replaces missing or wrongly typed values with defaults', () => {
		const result = sanitizeSettings({
			boil: 'yes',
			volume: Number.NaN,
			keyBindings: { moveUp: 'ArrowUp', moveDown: 42, interact: '' },
		});
		expect(result.boil).toBe(DEFAULT_SETTINGS.boil);
		expect(result.reducedMotion).toBe(DEFAULT_SETTINGS.reducedMotion);
		expect(result.volume).toBe(DEFAULT_SETTINGS.volume);
		expect(result.keyBindings).toEqual({
			...DEFAULT_KEY_BINDINGS,
			moveUp: 'ArrowUp',
		});
	});

	it('clamps the volume between 0 and 1', () => {
		expect(sanitizeSettings({ volume: 3 }).volume).toBe(1);
		expect(sanitizeSettings({ volume: -1 }).volume).toBe(0);
	});

	it('drops unknown keys', () => {
		expect(
			sanitizeSettings({ extra: 1, keyBindings: { jump: 'Space' } }),
		).toEqual(DEFAULT_SETTINGS);
	});
});
