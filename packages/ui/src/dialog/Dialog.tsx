import {
	useEffect,
	useId,
	useRef,
	type ComponentProps,
	type MouseEvent,
	type PointerEvent,
	type ReactNode,
	type SyntheticEvent,
} from 'react';
import { Button } from '../button/Button';
import { Card } from '../card/Card';
import { CloseIcon } from '../icons/icons';
import { Ink, type InkHandle } from '../ink/Ink';
import { prefersReducedMotion } from '../ink/reducedMotion';
import { cx } from '../shared/cx';
import styles from './Dialog.module.css';

/** Particles oozing out of the card's border when the dialog opens. */
const OPEN_BURST = 12;

/** Length of the fade-out, in ms; matches the transitions in Dialog.module.css. */
export const DIALOG_EXIT_MS = 200;

export interface DialogProps extends Omit<
	ComponentProps<'dialog'>,
	'title' | 'open' | 'onClose'
> {
	/** Shown as a modal while true. */
	open: boolean;
	/**
	 * Asks the owner to close the dialog (Escape, the close button, a click on
	 * the overlay). The dialog only closes when `open` becomes false.
	 */
	onClose: () => void;
	/** Heading of the card; also the dialog's accessible name. */
	title: ReactNode;
	/** Shown at the bottom of the card, e.g. buttons. */
	actions?: ReactNode;
	/** Accessible name of the close button (default "Close"). */
	closeLabel?: string;
	/**
	 * When false, there is no close button and neither Escape nor the overlay
	 * close the dialog: only the owner does, through `open`. Default true.
	 */
	dismissible?: boolean;
}

/**
 * Modal dialog: a `Card` over a dotted paper overlay, on a native `<dialog>`
 * opened with `showModal()`, so it sits in the top layer, keeps focus inside
 * and makes the page behind it inert. Focus goes back to the element that was
 * focused before it opened. Controlled: render it with `open` and close it
 * from `onClose`.
 *
 * @example
 * <Dialog open={paused} onClose={resume} title="Paused" actions={<Button onClick={resume}>Resume</Button>}>
 *   The minotaur waits.
 * </Dialog>
 */
export function Dialog({
	open,
	onClose,
	title,
	actions,
	closeLabel = 'Close',
	dismissible = true,
	className,
	children,
	...rest
}: DialogProps) {
	const dialog = useRef<HTMLDialogElement>(null);
	const ink = useRef<InkHandle>(null);
	const titleId = useId();
	// Where the pointer went down, so a drag from the card to the overlay is not a click on the overlay.
	const pressedOverlay = useRef(false);
	// A fade-out in progress, so reopening during it can take the dialog back.
	const exit = useRef<{ timer: number; opener: Element | null } | null>(null);

	useEffect(() => {
		const element = dialog.current;
		if (!open || !element) return;
		let opener = document.activeElement;
		if (exit.current) {
			// Reopened while fading out: it never left, cancel the exit.
			clearTimeout(exit.current.timer);
			opener = exit.current.opener;
			exit.current = null;
			delete element.dataset.closing;
		} else {
			element.showModal();
			ink.current?.burst(OPEN_BURST);
		}
		// Runs when `open` turns false and on unmount.
		return () => {
			const finish = () => {
				exit.current = null;
				delete element.dataset.closing;
				if (element.open) element.close();
				if (opener instanceof HTMLElement && opener.isConnected) {
					opener.focus();
				}
			};
			if (!element.isConnected || prefersReducedMotion()) {
				finish();
				return;
			}
			// Fade out while still open, then close: close() leaves the top layer
			// at once, and only Chrome can keep it there during a transition.
			element.dataset.closing = '';
			exit.current = {
				timer: window.setTimeout(finish, DIALOG_EXIT_MS),
				opener,
			};
		};
	}, [open]);

	// Escape: keep the dialog open until the owner says so.
	const cancel = (event: SyntheticEvent<HTMLDialogElement>) => {
		event.preventDefault();
		if (open && dismissible) onClose();
	};
	// The browser can still close it on its own (e.g. a repeated Escape it
	// will not let a page cancel, or a `<form method="dialog">` inside).
	const closedByBrowser = () => {
		const element = dialog.current;
		if (!open || !element) return;
		if (dismissible) onClose();
		else element.showModal();
	};
	// Clicks on the ::backdrop target the dialog itself; the card fills the rest.
	const press = (event: PointerEvent<HTMLDialogElement>) => {
		pressedOverlay.current = event.target === event.currentTarget;
	};
	const clickOverlay = (event: MouseEvent<HTMLDialogElement>) => {
		if (
			open &&
			dismissible &&
			pressedOverlay.current &&
			event.target === event.currentTarget
		) {
			onClose();
		}
		pressedOverlay.current = false;
	};

	return (
		<dialog
			{...rest}
			ref={dialog}
			aria-labelledby={titleId}
			className={cx(styles.dialog, className)}
			onCancel={cancel}
			onClose={closedByBrowser}
			onPointerDown={press}
			onClick={clickOverlay}
		>
			<div className={styles.frame}>
				<Ink ref={ink} origin="edge" particleSize={[10, 16]} />
				<Card
					className={styles.card}
					title={
						<h2 id={titleId} className={styles.title}>
							{title}
						</h2>
					}
					actions={actions}
				>
					{children}
				</Card>
				{/* Last in the DOM so focus starts in the content, drawn in the corner. */}
				{dismissible && (
					<Button
						className={styles.close}
						aria-label={closeLabel}
						particleSize={[10, 12]}
						onClick={onClose}
					>
						<CloseIcon size={20} />
					</Button>
				)}
			</div>
		</dialog>
	);
}
