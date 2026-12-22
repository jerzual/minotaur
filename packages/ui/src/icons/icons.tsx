import type { ReactNode, SVGProps } from 'react';

export type IconProps = SVGProps<SVGSVGElement> & {
	/** Width and height, in px or any CSS length. Defaults to 1em. */
	size?: number | string;
};

/**
 * Line icons drawn for this library: 24×24 grid, round 2.5px strokes in
 * `currentColor`. Decorative (aria-hidden) unless given an `aria-label`.
 */
function icon(name: string, paths: ReactNode) {
	function Icon({ size = '1em', ...props }: IconProps) {
		const labelled = props['aria-label'] !== undefined;
		return (
			<svg
				viewBox="0 0 24 24"
				width={size}
				height={size}
				fill="none"
				stroke="currentColor"
				strokeWidth={2.5}
				strokeLinecap="round"
				strokeLinejoin="round"
				aria-hidden={labelled ? undefined : true}
				role={labelled ? 'img' : undefined}
				focusable="false"
				{...props}
			>
				{paths}
			</svg>
		);
	}
	Icon.displayName = name;
	return Icon;
}

export const CheckIcon = icon('CheckIcon', <path d="M5 12.5l4.5 4.5L19 7" />);

export const ChevronDownIcon = icon(
	'ChevronDownIcon',
	<path d="M6 9l6 6 6-6" />,
);

export const MenuIcon = icon('MenuIcon', <path d="M4 7h16M4 12h16M4 17h16" />);

export const CloseIcon = icon('CloseIcon', <path d="M6 6l12 12M18 6L6 18" />);

export const PlayIcon = icon('PlayIcon', <path d="M8 5.5v13l10-6.5z" />);

export const PauseIcon = icon('PauseIcon', <path d="M9 6v12M15 6v12" />);

export const MapIcon = icon(
	'MapIcon',
	<path d="M3 6.5l6-2.5 6 2.5 6-2.5v13.5l-6 2.5-6-2.5-6 2.5zM9 4v13.5M15 6.5V20" />,
);

export const BagIcon = icon(
	'BagIcon',
	<path d="M5 8h14l-1 12H6zM9 8V6a3 3 0 016 0v2" />,
);

export const GearIcon = icon(
	'GearIcon',
	<>
		<circle cx="12" cy="12" r="3" />
		<path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" />
	</>,
);

export const InfoIcon = icon(
	'InfoIcon',
	<>
		<circle cx="12" cy="12" r="9" />
		<path d="M12 11v6M12 7.5v.01" />
	</>,
);

export const HeartIcon = icon(
	'HeartIcon',
	<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0112 7.3 4.3 4.3 0 0119.5 10c0 5.4-7.5 10-7.5 10z" />,
);

export const KeyIcon = icon(
	'KeyIcon',
	<>
		<circle cx="8" cy="12" r="4" />
		<path d="M12 12h9M18 12v3M21 12v2" />
	</>,
);
