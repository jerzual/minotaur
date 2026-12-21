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
import { Tooltip, type TooltipPosition } from '../tooltip/Tooltip';
import styles from './Menu.module.css';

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
	tooltipPosition?: TooltipPosition;
	className?: string;
}

/**
 * Column of round ink buttons under one goo filter, so neighbours merge.
 * A toggle opens it; items slide in one after the other. Escape closes it and
 * returns focus to the toggle. Every item has a tooltip and an accessible name.
 *
 * @example
 * <Menu items={[{ label: 'Map', icon: <MapIcon />, onSelect: openMap }]} />
 */
export function Menu({
	items,
	label = 'Menu',
	defaultOpen = false,
	tooltipPosition = 'right',
	className,
}: MenuProps) {
	const [open, setOpen] = useState(defaultOpen);
	const listId = useId();
	const toggle = useRef<HTMLButtonElement>(null);

	const closeOnEscape = (event: KeyboardEvent) => {
		if (event.key === 'Escape' && open) {
			setOpen(false);
			toggle.current?.focus();
		}
	};

	return (
		<nav
			aria-label={label}
			className={cx(styles.menu, open && styles.open, className)}
			onKeyDown={closeOnEscape}
		>
			<Tooltip
				content={open ? `Close ${label.toLowerCase()}` : label}
				position={tooltipPosition}
			>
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
			<ul id={listId} className={styles.list} inert={!open}>
				{items.map((item, index) => (
					<li key={item.label} style={{ '--i': index } as CSSProperties}>
						<Tooltip content={item.label} position={tooltipPosition}>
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
				))}
			</ul>
		</nav>
	);
}
