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

// jsdom has no modal dialogs: open state is the `open` attribute, showModal()
// focuses the first focusable element inside, close() fires `close`, and Escape fires `cancel` on the top modal once the keydown
// is done and nothing prevented it, then closes it unless `cancel` was
// prevented — like the browser does.
const modals: HTMLDialogElement[] = [];
if (typeof HTMLDialogElement.prototype.showModal !== 'function') {
	HTMLDialogElement.prototype.showModal = function showModal() {
		this.setAttribute('open', '');
		modals.push(this);
		this.querySelector<HTMLElement>(
			'[autofocus], button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])',
		)?.focus();
	};
	HTMLDialogElement.prototype.close = function close() {
		const index = modals.indexOf(this);
		if (index !== -1) modals.splice(index, 1);
		if (!this.hasAttribute('open')) return;
		this.removeAttribute('open');
		this.dispatchEvent(new Event('close'));
	};
	window.addEventListener('keydown', (event) => {
		if (event.key !== 'Escape') return;
		queueMicrotask(() => {
			const top = modals.filter((dialog) => dialog.isConnected).at(-1);
			if (event.defaultPrevented || !top) return;
			const cancel = new Event('cancel', { cancelable: true });
			if (top.dispatchEvent(cancel)) top.close();
		});
	});
}
