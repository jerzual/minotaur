/** Calls the component's own handler, then the consumer's, with the same event. */
export function compose<E>(
	own: (event: E) => void,
	theirs: ((event: E) => void) | undefined,
): (event: E) => void {
	return (event) => {
		own(event);
		theirs?.(event);
	};
}
