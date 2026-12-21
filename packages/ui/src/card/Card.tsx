import type { ComponentProps, ReactNode } from 'react';
import { cx } from '../shared/cx';
import styles from './Card.module.css';

export interface CardProps extends Omit<ComponentProps<'div'>, 'title'> {
	/** Shown on top, e.g. a heading. */
	title?: ReactNode;
	/** Shown at the bottom, e.g. buttons. */
	actions?: ReactNode;
}

/**
 * White panel with a thick black border and a hard offset shadow.
 *
 * @example
 * <Card title={<h3>Inventory</h3>} actions={<Button>Close</Button>}>…</Card>
 */
export function Card({
	title,
	actions,
	className,
	children,
	...rest
}: CardProps) {
	return (
		<div {...rest} className={cx(styles.card, className)}>
			{title !== undefined && <div className={styles.title}>{title}</div>}
			<div className={styles.content}>{children}</div>
			{actions !== undefined && <div className={styles.actions}>{actions}</div>}
		</div>
	);
}
