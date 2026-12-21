import {
	useEffect,
	useId,
	useRef,
	useState,
	type ChangeEvent,
	type ComponentProps,
	type CSSProperties,
	type PointerEvent,
} from 'react';
import { Ink, type InkHandle } from '../ink/Ink';
import { compose } from '../shared/compose';
import { cx } from '../shared/cx';
import styles from './Slider.module.css';

/** Particles oozing out of the handle when it is grabbed, and when released. */
const GRAB_BURST = 8;

export interface SliderProps extends Omit<
	ComponentProps<'input'>,
	'type' | 'value' | 'defaultValue' | 'min' | 'max'
> {
	value?: number;
	defaultValue?: number;
	min?: number;
	max?: number;
}

/**
 * Range slider: white rail with a black border, filled with ink up to a round
 * handle. The handle spills a little ink when grabbed, and again when released.
 *
 * A transparent native `<input type="range">` sits on top; every prop but
 * `className` goes to it. Controlled (`value` + `onChange`) or uncontrolled
 * (`defaultValue`). Children are the label.
 *
 * @example
 * <Slider min={0} max={100} defaultValue={80}>Volume</Slider>
 */
export function Slider({
	className,
	children,
	min = 0,
	max = 100,
	value,
	defaultValue,
	...input
}: SliderProps) {
	const labelId = useId();
	const ink = useRef<InkHandle>(null);
	const [uncontrolled, setUncontrolled] = useState(defaultValue ?? min);
	const current = value ?? uncontrolled;
	const span = max - min;
	const ratio = span > 0 ? Math.min(1, Math.max(0, (current - min) / span)) : 0;
	const [grabbed, setGrabbed] = useState(false);

	useEffect(() => {
		if (!grabbed) return;
		const release = () => {
			setGrabbed(false);
			ink.current?.burst(GRAB_BURST);
		};
		document.addEventListener('pointerup', release);
		document.addEventListener('pointercancel', release);
		return () => {
			document.removeEventListener('pointerup', release);
			document.removeEventListener('pointercancel', release);
		};
	}, [grabbed]);

	const track = (event: ChangeEvent<HTMLInputElement>) => {
		if (value === undefined) setUncontrolled(event.currentTarget.valueAsNumber);
	};
	const grab = (_event: PointerEvent<HTMLInputElement>) => {
		if (input.disabled) return;
		setGrabbed(true);
		ink.current?.burst(GRAB_BURST);
	};

	return (
		<div
			className={cx(styles.slider, className)}
			style={{ '--ui-slider-ratio': ratio } as CSSProperties}
		>
			{children !== undefined && (
				<span className={styles.label} id={labelId}>
					{children}
				</span>
			)}
			<div className={styles.track}>
				<div className={styles.rail} aria-hidden="true">
					<div className={styles.fill} />
				</div>
				<div className={styles.thumb} aria-hidden="true">
					<Ink ref={ink} particleSize={[10, 16]} />
				</div>
				<input
					aria-labelledby={children !== undefined ? labelId : undefined}
					{...input}
					type="range"
					min={min}
					max={max}
					value={current}
					className={styles.input}
					onChange={compose(track, input.onChange)}
					onPointerDown={compose(grab, input.onPointerDown)}
				/>
			</div>
		</div>
	);
}
