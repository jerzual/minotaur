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

// jsdom has no modal dialogs: open state is the `open` attribute, and close()
// fires `close` like the browser does.
if (typeof HTMLDialogElement.prototype.showModal !== 'function') {
	HTMLDialogElement.prototype.showModal = function showModal() {
		this.setAttribute('open', '');
	};
	HTMLDialogElement.prototype.close = function close() {
		if (!this.hasAttribute('open')) return;
		this.removeAttribute('open');
		this.dispatchEvent(new Event('close'));
	};
}
