import {
	useId,
	useRef,
	useState,
	type CSSProperties,
	type KeyboardEvent,
	type ReactNode,
} from 'react';
import { Button } from '../button/Button';
import { CloseIcon, MenuIcon } from '../icons/icons';
import { cx } from '../shared/cx';
import { Tooltip } from '../tooltip/Tooltip';
import styles from './Menu.module.css';
import { FULL_CIRCLE, outwardSide, radialAngles, type Arc } from './radial';

export interface MenuItem {
	/** Accessible name and tooltip. */
	label: string;
	icon: ReactNode;
	/** Renders a link… */
	href?: string;
	/** …or a button. */
	onSelect?: () => void;
}

export interface MenuProps {
	items: readonly MenuItem[];
	/** Accessible name of the menu and of its toggle. */
	label?: string;
	defaultOpen?: boolean;
	/** Distance from the toggle's centre to each item's centre, in px. */
	radius?: number;
	/**
	 * Arc the items are spread over, in degrees (0 = right, clockwise).
	 * Defaults to a full circle starting on top; e.g. `[0, 90]` fans them
	 * out towards the bottom right, for a menu in the top-left corner.
	 */
	arc?: Arc;
	className?: string;
}

/**
 * Round ink buttons spread on a circle or an arc around a toggle, under one
 * goo filter. Opening, the items ooze out of the toggle and spiral out to
 * their places, one after the other; closing, they spiral back into it.
 * Escape closes the menu and returns focus to the toggle. Every item has a
 * tooltip on its outward side and an accessible name.
 *
 * @example
 * <Menu arc={[0, 90]} items={[{ label: 'Map', icon: <MapIcon />, onSelect: openMap }]} />
 */
export function Menu({
	items,
	label = 'Menu',
	defaultOpen = false,
	radius = 96,
	arc = FULL_CIRCLE,
	className,
}: MenuProps) {
	const [open, setOpen] = useState(defaultOpen);
	const listId = useId();
	const toggle = useRef<HTMLButtonElement>(null);
	const angles = radialAngles(items.length, arc);

	const closeOnEscape = (event: KeyboardEvent) => {
		if (event.key === 'Escape' && open) {
			// handled: the app shouldn't also act on this Escape (e.g. pause)
			event.preventDefault();
			setOpen(false);
			toggle.current?.focus();
		}
	};

	return (
		<nav
			aria-label={label}
			className={cx(styles.menu, open && styles.open, className)}
			style={{ '--ui-menu-radius': `${radius}px` } as CSSProperties}
			onKeyDown={closeOnEscape}
		>
			<ul id={listId} className={styles.list} inert={!open}>
				{items.map((item, index) => {
					const angle = angles[index]!;
					return (
						<li
							key={item.label}
							style={
								{ '--i': index, '--angle': `${angle}deg` } as CSSProperties
							}
						>
							<Tooltip content={item.label} position={outwardSide(angle)}>
								{item.href !== undefined ? (
									<Button
										href={item.href}
										className={styles.item}
										aria-label={item.label}
										onClick={item.onSelect}
									>
										{item.icon}
									</Button>
								) : (
									<Button
										className={styles.item}
										aria-label={item.label}
										onClick={item.onSelect}
									>
										{item.icon}
									</Button>
								)}
							</Tooltip>
						</li>
					);
				})}
			</ul>
			{/* After the list, so it paints over the items tucked under it. */}
			<span className={styles.toggle}>
				<Tooltip content={open ? '' : label}>
					<Button
						ref={toggle}
						className={styles.item}
						aria-label={label}
						aria-expanded={open}
						aria-controls={listId}
						onClick={() => setOpen(!open)}
					>
						{open ? <CloseIcon /> : <MenuIcon />}
					</Button>
				</Tooltip>
			</span>
		</nav>
	);
}
