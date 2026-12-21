import { useRef, type ChangeEvent, type ComponentProps } from 'react';
import { CheckIcon } from '../icons/icons';
import { Ink, type InkHandle } from '../ink/Ink';
import { compose } from '../shared/compose';
import { cx } from '../shared/cx';
import styles from './Checkbox.module.css';

/** Particles splashing out of the box when it gets checked. */
const CHECK_BURST = 6;

export type CheckboxProps = Omit<ComponentProps<'input'>, 'type'>;

/**
 * Square black-and-white checkbox: ink floods the box when checked, with a
 * small splash. A native checkbox stays on top for keyboard and screen readers;
 * every prop but `className` goes to it (`checked`/`defaultChecked`, `onChange`,
 * `name`, `ref`…). Children are the label.
 *
 * @example
 * <Checkbox defaultChecked name="boil">Line boil</Checkbox>
 */
export function Checkbox({ className, children, ...input }: CheckboxProps) {
	const ink = useRef<InkHandle>(null);
	const splash = (event: ChangeEvent<HTMLInputElement>) => {
		if (event.currentTarget.checked) ink.current?.burst(CHECK_BURST);
	};

	return (
		<label className={cx(styles.checkbox, className)}>
			<span className={styles.box}>
				<Ink ref={ink} origin="edge" particleSize={[10, 14]} />
				<span className={styles.face} aria-hidden="true">
					<span className={styles.fill} />
					<CheckIcon className={styles.mark} />
				</span>
				<input
					{...input}
					type="checkbox"
					className={styles.input}
					onChange={compose(splash, input.onChange)}
				/>
			</span>
			{children !== undefined && <span>{children}</span>}
		</label>
	);
}
