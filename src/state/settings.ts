/** Player settings, saved to `localStorage` by the game store. */

/** Game actions that can be bound to a key. */
export const BINDABLE_ACTIONS = [
	'moveUp',
	'moveDown',
	'moveLeft',
	'moveRight',
	'interact',
] as const;
export type BindableAction = (typeof BINDABLE_ACTIONS)[number];

/** Bindings are `KeyboardEvent.code` values, so they follow the physical key on any layout. */
export type KeyBindings = Record<BindableAction, string>;

export type Settings = {
	/** Redraw the ink lines a few times a second (the renderer reads this once rendering settles). */
	boil: boolean;
	/** Turn off UI and game motion on top of the system setting. */
	reducedMotion: boolean;
	/** Master volume, 0 to 1. Stored only until there is audio. */
	volume: number;
	/** Stored only until there is gameplay input. */
	keyBindings: KeyBindings;
};

export const DEFAULT_KEY_BINDINGS: KeyBindings = {
	moveUp: 'KeyW',
	moveDown: 'KeyS',
	moveLeft: 'KeyA',
	moveRight: 'KeyD',
	interact: 'KeyE',
};

export const DEFAULT_SETTINGS: Settings = {
	boil: false,
	reducedMotion: false,
	volume: 0.8,
	keyBindings: DEFAULT_KEY_BINDINGS,
};

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/**
 * Settings read back from storage, with anything missing or of the wrong type
 * replaced by its default (older saves, hand-edited storage).
 */
export function sanitizeSettings(saved: unknown): Settings {
	const s = (typeof saved === 'object' && saved ? saved : {}) as Partial<
		Record<keyof Settings, unknown>
	>;
	const bindings = (
		typeof s.keyBindings === 'object' && s.keyBindings ? s.keyBindings : {}
	) as Partial<Record<BindableAction, unknown>>;
	return {
		boil: typeof s.boil === 'boolean' ? s.boil : DEFAULT_SETTINGS.boil,
		reducedMotion:
			typeof s.reducedMotion === 'boolean'
				? s.reducedMotion
				: DEFAULT_SETTINGS.reducedMotion,
		volume:
			typeof s.volume === 'number' && Number.isFinite(s.volume)
				? clamp01(s.volume)
				: DEFAULT_SETTINGS.volume,
		keyBindings: Object.fromEntries(
			BINDABLE_ACTIONS.map((action) => {
				const code = bindings[action];
				return [
					action,
					typeof code === 'string' && code
						? code
						: DEFAULT_KEY_BINDINGS[action],
				];
			}),
		) as KeyBindings,
	};
}
