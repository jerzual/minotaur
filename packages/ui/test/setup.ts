import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Vitest runs without globals, so Testing Library cannot register this itself.
afterEach(cleanup);

// jsdom has no Popover API: open state is mirrored in a data attribute for tests.
if (typeof HTMLElement.prototype.showPopover !== 'function') {
	HTMLElement.prototype.showPopover = function showPopover() {
		this.setAttribute('data-popover-open', '');
	};
	HTMLElement.prototype.hidePopover = function hidePopover() {
		this.removeAttribute('data-popover-open');
	};
}
