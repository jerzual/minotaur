/** Id of the single SVG filter used by every ink effect: `filter: url(#ui-goo)`. */
export const GOO_FILTER_ID = 'ui-goo';

/**
 * Hidden SVG holding the `goo` filter: blur, then a steep alpha threshold, so
 * nearby blobs merge like ink. Isolated blobs under ~9px disappear.
 * Mount once, at the app root.
 */
export function InkFilters() {
	return (
		<svg
			aria-hidden="true"
			focusable="false"
			width="0"
			height="0"
			style={{ position: 'absolute', overflow: 'hidden' }}
		>
			<defs>
				<filter id={GOO_FILTER_ID}>
					<feGaussianBlur in="SourceGraphic" stdDeviation="4" result="blur" />
					<feColorMatrix
						in="blur"
						mode="matrix"
						values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 19 -9"
						result="goo"
					/>
					<feComposite in="SourceGraphic" in2="goo" operator="atop" />
				</filter>
			</defs>
		</svg>
	);
}
