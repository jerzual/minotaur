import type { CSSProperties } from 'react';
import { cx } from '../shared/cx';
import hidden from '../shared/visuallyHidden.module.css';
import styles from './Spinner.module.css';

/** Below this the orbiting dots (26% of the size) are erased by the goo filter. */
export const MIN_SPINNER_SIZE = 40;

export interface SpinnerProps {
	/** Announced to screen readers. */
	label?: string;
	/** Diameter, in px; at least 40. */
	size?: number;
	className?: string;
}

/**
 * Loading indicator: black blobs orbiting a core, merged by the goo filter so
 * they stretch and split like ink. Announced as a status; slowed under reduced motion.
 */
export function Spinner({
	label = 'Loading',
	size = 48,
	className,
}: SpinnerProps) {
	return (
		<span
			role="status"
			className={cx(styles.spinner, className)}
			style={
				{
					'--ui-spinner-size': `${Math.max(MIN_SPINNER_SIZE, size)}px`,
				} as CSSProperties
			}
		>
			<span className={styles.ink} aria-hidden="true">
				<span className={styles.core} />
				<span className={styles.dot} />
				<span className={styles.dot} />
				<span className={styles.dot} />
			</span>
			<span className={hidden.visuallyHidden}>{label}</span>
		</span>
	);
}
