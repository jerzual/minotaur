import { useState, type CSSProperties } from 'react';
import { cx } from '../shared/cx';
import hidden from '../shared/visuallyHidden.module.css';
import { createOrbits, type Orbit } from './orbits';
import styles from './Spinner.module.css';

/** Below this the orbiting dots are erased by the goo filter. */
export const MIN_SPINNER_SIZE = 40;

export interface SpinnerProps {
	/** Announced to screen readers. */
	label?: string;
	/** Diameter, in px; at least 40. */
	size?: number;
	className?: string;
}

/**
 * Loading indicator: a core with dots on random tilted ellipses, each with its
 * own speed, phase and direction, swelling as they go. The goo filter merges
 * them, so they stretch and split like ink. Every spinner draws its own orbits.
 * Announced as a status; slowed down under reduced motion.
 */
export function Spinner({
	label = 'Loading',
	size = 48,
	className,
}: SpinnerProps) {
	const [orbits] = useState(createOrbits);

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
				{orbits.map((orbit, index) => (
					<span key={index} className={styles.orbit} style={orbitStyle(orbit)}>
						<span className={styles.dot} />
					</span>
				))}
			</span>
			<span className={hidden.visuallyHidden}>{label}</span>
		</span>
	);
}

function orbitStyle(orbit: Orbit): CSSProperties {
	return {
		'--radius': orbit.radius,
		'--squash': orbit.squash,
		'--unsquash': Number((1 / orbit.squash).toFixed(3)),
		'--tilt': `${orbit.tilt}deg`,
		'--size': orbit.size,
		'--duration': `${orbit.duration}s`,
		'--delay': `${orbit.delay}s`,
		'--direction': orbit.reverse ? 'reverse' : 'normal',
		'--pulse': `${orbit.pulse}s`,
	} as CSSProperties;
}
