import { useRef, type ComponentProps, type FocusEvent } from 'react';
import { Ink, type InkHandle } from '../ink/Ink';
import type { ParticleSize } from '../ink/particles';
import { compose } from '../shared/compose';
import { cx } from '../shared/cx';
import styles from './Button.module.css';

interface OwnProps {
	/** Particle diameter range, in px (at least 10). */
	particleSize?: ParticleSize;
}

/** Renders a `<button>` (type="button" unless set)… */
export type ButtonAsButton = OwnProps &
	ComponentProps<'button'> & { href?: undefined };
/** …or an `<a>` when given an `href`. */
export type ButtonAsLink = OwnProps & ComponentProps<'a'> & { href: string };
export type ButtonProps = ButtonAsButton | ButtonAsLink;

/**
 * Black pill with a white label. While hovered or keyboard-focused it keeps
 * emitting ink that oozes out, drifts away, shrinks and fades.
 *
 * @example
 * <Button onClick={save}>Save</Button>
 * <Button href="/credits">Credits</Button>
 */
export function Button(props: ButtonProps) {
	const ink = useRef<InkHandle>(null);
	const { particleSize, className, children, ...rest } = props;
	const disabled = props.href === undefined && props.disabled;

	const start = () => {
		if (!disabled) ink.current?.start();
	};
	const stop = () => ink.current?.stop();
	const startOnKeyboardFocus = (event: FocusEvent<HTMLElement>) => {
		if (event.currentTarget.matches(':focus-visible')) start();
	};

	const content = (
		<>
			<Ink ref={ink} particleSize={particleSize} />
			<span className={styles.label}>{children}</span>
		</>
	);

	if (rest.href !== undefined) {
		const link = rest as ComponentProps<'a'>;
		return (
			<a
				{...link}
				className={cx(styles.button, className)}
				onPointerEnter={compose(start, link.onPointerEnter)}
				onPointerLeave={compose(stop, link.onPointerLeave)}
				onFocus={compose(startOnKeyboardFocus, link.onFocus)}
				onBlur={compose(stop, link.onBlur)}
			>
				{content}
			</a>
		);
	}

	const button = rest as ComponentProps<'button'>;
	return (
		<button
			type="button"
			{...button}
			className={cx(styles.button, className)}
			onPointerEnter={compose(start, button.onPointerEnter)}
			onPointerLeave={compose(stop, button.onPointerLeave)}
			onFocus={compose(startOnKeyboardFocus, button.onFocus)}
			onBlur={compose(stop, button.onBlur)}
		>
			{content}
		</button>
	);
}
