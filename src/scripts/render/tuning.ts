/**
 * Dev-only tuning panel. In development this is leva's `useControls`; in production
 * leva is never imported (the branch is dropped at build time) and every control
 * returns its default value.
 */

type Control = { value: unknown } | string | number | boolean;
type Schema = Record<string, Control>;
type Values<S extends Schema> = {
	[K in keyof S]: S[K] extends { value: infer V } ? V : S[K];
};

function defaults<S extends Schema>(_folder: string, schema: S): Values<S> {
	return Object.fromEntries(
		Object.entries(schema).map(([key, control]) => [
			key,
			typeof control === 'object' ? control.value : control,
		]),
	) as Values<S>;
}

let useControls: <S extends Schema>(folder: string, schema: S) => Values<S> =
	defaults;

if (import.meta.env.DEV) {
	const leva = await import('leva');
	useControls = leva.useControls as unknown as typeof useControls;
}

/** Tuning controls grouped under `folder`; returns the current values. */
export function useTuning<S extends Schema>(folder: string, schema: S) {
	return useControls(folder, schema);
}
