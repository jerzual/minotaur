import type { ComponentProps } from 'react';
import { cx } from '../shared/cx';
import styles from './Switch.module.css';

export type SwitchProps = Omit<ComponentProps<'input'>, 'type' | 'role'>;

/**
 * Black-and-white toggle. The knob's leading edge moves first and its trailing
 * edge catches up, so it stretches across the track like a drop of ink; then
 * ink floods the track. Switching off, the ink drains before the knob slides back.
 *
 * A native checkbox with `role="switch"` stays on top; every prop but
 * `className` goes to it. Children are the label.
 *
 * @example
 * <Switch checked={boil} onChange={(e) => setBoil(e.target.checked)}>Line boil</Switch>
 */
export function Switch({ className, children, ...input }: SwitchProps) {
	return (
		<label className={cx(styles.switch, className)}>
			<span className={styles.track}>
				<span className={styles.flood} aria-hidden="true" />
				<span className={styles.knob} aria-hidden="true" />
				<input
					{...input}
					type="checkbox"
					role="switch"
					className={styles.input}
				/>
			</span>
			{children !== undefined && <span>{children}</span>}
		</label>
	);
}
