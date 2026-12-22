import {
	useEffect,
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
	/** Preferred side (default `above`); flips to the opposite side when there is no room. */
	position?: TooltipPosition;
	/**
	 * Controlled opening: when set, the tooltip shows exactly when `open` is
	 * true (and `content` is not empty), and hover, focus and Escape no longer
	 * toggle it. Leave it undefined for the usual hover and focus behaviour.
	 */
	open?: boolean;
	/** The element the tooltip describes. */
	children: ReactNode;
}

/**
 * Shows a small bordered panel next to its children on hover and keyboard
 * focus; Escape hides it. A small arrow points at the children, from whichever
 * side the panel ended up on. Once faded in, ink oozes out of its border.
 *
 * Built on the Popover API (top layer, never clipped) and CSS anchor
 * positioning. The tooltip is visual only: give the described element an
 * accessible name of its own (text or `aria-label`).
 *
 * @example
 * <Tooltip content="Inventory"><Button aria-label="Inventory"><BagIcon /></Button></Tooltip>
 * <Tooltip content="Locked door" open={doorTargeted}>…</Tooltip>
 */
export function Tooltip({
	content,
	position = 'above',
	open: controlledOpen,
	children,
}: TooltipProps) {
	const controlled = controlledOpen !== undefined;
	const anchor = `--ui-tooltip-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
	const trigger = useRef<HTMLSpanElement>(null);
	const popover = useRef<HTMLSpanElement>(null);
	const ink = useRef<InkHandle>(null);
	// A manual popover only closes through hidePopover(), so this stays exact.
	const open = useRef(false);

	const show = () => {
		if (!content || !popover.current || open.current) return;
		popover.current.showPopover();
		open.current = true;
		pointArrow(popover.current, trigger.current, position);
	};
	const hide = () => {
		if (!popover.current || !open.current) return;
		popover.current.hidePopover();
		open.current = false;
	};
	// An open tooltip takes the Escape for itself, so a dialog around it stays open.
	const hideOnEscape = (event: KeyboardEvent) => {
		if (event.key !== 'Escape' || !open.current) return;
		event.preventDefault();
		hide();
	};

	// Emptied while showing (e.g. the menu toggle once the menu opens): hide.
	useEffect(() => {
		if (!content) hide();
		// hide only reads refs.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [content]);

	useEffect(() => {
		if (controlledOpen === undefined) return;
		if (controlledOpen && content) show();
		else hide();
		// show/hide only read refs and the props listed here.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [controlledOpen, content, position]);
	// Particle animations bubble up here too: only react to the fade-in.
	const burstAfterFadeIn = (event: AnimationEvent) => {
		if (event.target === event.currentTarget) ink.current?.burst(ENTER_BURST);
	};

	return (
		<span
			ref={trigger}
			className={styles.anchor}
			style={{ anchorName: anchor } as CSSProperties}
			onPointerEnter={controlled ? undefined : show}
			onPointerLeave={controlled ? undefined : hide}
			onFocus={controlled ? undefined : show}
			onBlur={controlled ? undefined : hide}
			onKeyDown={controlled ? undefined : hideOnEscape}
		>
			{children}
			<span
				ref={popover}
				popover="manual"
				role="tooltip"
				data-side={position}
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

/**
 * Anchor positioning may flip the panel to the opposite side; CSS cannot tell
 * which, so read it back from the layout and point the arrow that way.
 */
function pointArrow(
	tooltip: HTMLElement,
	trigger: HTMLElement | null,
	preferred: TooltipPosition,
): void {
	const tip = tooltip.getBoundingClientRect();
	const anchor = trigger?.getBoundingClientRect();
	// Not laid out (e.g. jsdom): keep the preferred side.
	if (!anchor || tip.width === 0 || anchor.width === 0) {
		tooltip.dataset.side = preferred;
		return;
	}
	tooltip.dataset.side =
		tip.bottom <= anchor.top + 1
			? 'above'
			: tip.top >= anchor.bottom - 1
				? 'below'
				: tip.right <= anchor.left + 1
					? 'left'
					: 'right';
}
