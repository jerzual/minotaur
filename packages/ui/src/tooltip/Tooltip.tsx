import {
	useId,
	useRef,
	type AnimationEvent,
	type CSSProperties,
	type KeyboardEvent,
	type ReactNode,
} from 'react';
import { Ink, type InkHandle } from '../ink/Ink';
import { cx } from '../shared/cx';
import styles from './Tooltip.module.css';

export type TooltipPosition = 'above' | 'below' | 'left' | 'right';

/** Particles oozing out of the border once the tooltip has faded in. */
const ENTER_BURST = 8;

export interface TooltipProps {
	/** Tooltip text; nothing is shown when empty. */
	content: ReactNode;
	/** Preferred side; flips to the opposite side when there is no room. */
	position?: TooltipPosition;
	/** The element the tooltip describes. */
	children: ReactNode;
}

/**
 * Shows a small bordered panel next to its children on hover and keyboard
 * focus; Escape hides it. Once faded in, ink oozes out of its border.
 *
 * Built on the Popover API (top layer, never clipped) and CSS anchor
 * positioning. The tooltip is visual only: give the described element an
 * accessible name of its own (text or `aria-label`).
 *
 * @example
 * <Tooltip content="Inventory"><Button aria-label="Inventory"><BagIcon /></Button></Tooltip>
 */
export function Tooltip({
	content,
	position = 'right',
	children,
}: TooltipProps) {
	const anchor = `--ui-tooltip-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
	const popover = useRef<HTMLSpanElement>(null);
	const ink = useRef<InkHandle>(null);
	// A manual popover only closes through hidePopover(), so this stays exact.
	const open = useRef(false);

	const show = () => {
		if (!content || !popover.current || open.current) return;
		popover.current.showPopover();
		open.current = true;
	};
	const hide = () => {
		if (!popover.current || !open.current) return;
		popover.current.hidePopover();
		open.current = false;
	};
	const hideOnEscape = (event: KeyboardEvent) => {
		if (event.key === 'Escape') hide();
	};
	// Particle animations bubble up here too: only react to the fade-in.
	const burstAfterFadeIn = (event: AnimationEvent) => {
		if (event.target === event.currentTarget) ink.current?.burst(ENTER_BURST);
	};

	return (
		<span
			className={styles.anchor}
			style={{ anchorName: anchor } as CSSProperties}
			onPointerEnter={show}
			onPointerLeave={hide}
			onFocus={show}
			onBlur={hide}
			onKeyDown={hideOnEscape}
		>
			{children}
			<span
				ref={popover}
				popover="manual"
				role="tooltip"
				className={cx(styles.tooltip, styles[position])}
				style={{ positionAnchor: anchor } as CSSProperties}
				onAnimationEnd={burstAfterFadeIn}
			>
				<Ink ref={ink} origin="edge" particleSize={[10, 14]} />
				<span className={styles.face}>{content}</span>
			</span>
		</span>
	);
}
