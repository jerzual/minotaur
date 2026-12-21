import {
	createContext,
	use,
	useId,
	useRef,
	type ComponentProps,
	type FocusEvent,
	type ReactNode,
} from 'react';
import { ChevronDownIcon } from '../icons/icons';
import { Ink, type InkHandle } from '../ink/Ink';
import { cx } from '../shared/cx';
import styles from './FormField.module.css';

/** Particles oozing out of the border when the control gets focus. */
const FOCUS_BURST = 12;

interface FieldContext {
	controlId: string;
	describedBy: string | undefined;
	invalid: boolean;
}

const Field = createContext<FieldContext | null>(null);

export interface FormFieldProps {
	label: ReactNode;
	/** Help text under the control; replaced by `error` while there is one. */
	hint?: ReactNode;
	/** Error message. When set, the control is marked invalid. */
	error?: ReactNode;
	/** One `Input`, `Select` or `Textarea`. */
	children: ReactNode;
	className?: string;
}

/**
 * Wraps one control with its label, hint and error, and links them for
 * assistive technology (`for`, `aria-describedby`, `aria-invalid`).
 * On focus, ink oozes out of the control's border.
 *
 * @example
 * <FormField label="Seed" hint="8 letters or digits" error={valid ? undefined : 'Letters and digits only'}>
 *   <Input value={seed} onChange={…} />
 * </FormField>
 */
export function FormField({
	label,
	hint,
	error,
	children,
	className,
}: FormFieldProps) {
	const id = useId();
	const controlId = `${id}-control`;
	const messageId = `${id}-message`;
	const invalid = error !== undefined && error !== null && error !== false;
	const message = invalid ? error : hint;
	const ink = useRef<InkHandle>(null);

	const burstOnControlFocus = (event: FocusEvent<HTMLDivElement>) => {
		if (event.target.id === controlId) ink.current?.burst(FOCUS_BURST);
	};

	return (
		<Field
			value={{
				controlId,
				describedBy: message !== undefined ? messageId : undefined,
				invalid,
			}}
		>
			<div className={cx(styles.field, className)}>
				<label className={styles.label} htmlFor={controlId}>
					{label}
				</label>
				<div className={styles.box} onFocus={burstOnControlFocus}>
					<Ink ref={ink} origin="edge" particleSize={[10, 18]} />
					{children}
				</div>
				<div className={styles.message} aria-live="polite">
					{message !== undefined && (
						<span id={messageId} className={invalid ? styles.error : undefined}>
							{message}
						</span>
					)}
				</div>
			</div>
		</Field>
	);
}

/** Field wiring for a control; its own props win. */
function useFieldProps<
	P extends ComponentProps<'input' | 'select' | 'textarea'>,
>(props: P) {
	const field = use(Field);
	return {
		id: field?.controlId,
		'aria-describedby': field?.describedBy,
		'aria-invalid': field?.invalid || undefined,
		...props,
		className: cx(styles.control, props.className),
	};
}

export function Input(props: ComponentProps<'input'>) {
	return <input {...useFieldProps(props)} />;
}

export function Textarea(props: ComponentProps<'textarea'>) {
	return <textarea {...useFieldProps(props)} />;
}

export function Select(props: ComponentProps<'select'>) {
	const fieldProps = useFieldProps(props);
	return (
		<>
			<select
				{...fieldProps}
				className={cx(fieldProps.className, styles.select)}
			/>
			<ChevronDownIcon className={styles.chevron} />
		</>
	);
}
