import {
	act,
	fireEvent,
	render,
	screen,
	waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setReducedMotion } from '../ink/reducedMotion';
import { particles } from '../../test/ink';
import { Dialog, DIALOG_EXIT_MS, type DialogProps } from './Dialog';

const dialog = () =>
	screen.getByRole('dialog', { hidden: true }) as HTMLDialogElement;

function Harness(props: Partial<DialogProps>) {
	const [open, setOpen] = useState(false);
	return (
		<>
			<button onClick={() => setOpen(true)}>Pause</button>
			<Dialog
				title="Paused"
				actions={<button onClick={() => setOpen(false)}>Resume</button>}
				{...props}
				open={open}
				onClose={() => setOpen(false)}
			>
				<p>The minotaur waits.</p>
			</Dialog>
		</>
	);
}

describe('Dialog', () => {
	afterEach(() => {
		setReducedMotion(false);
		vi.useRealTimers();
	});

	describe('closing', () => {
		const pauseAndResume = () => {
			vi.useFakeTimers();
			render(<Harness />);
			fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
			fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
		};

		it('fades out while still open, then closes', () => {
			pauseAndResume();
			expect(dialog().open).toBe(true);
			expect(dialog().dataset.closing).toBe('');
			act(() => vi.advanceTimersByTime(DIALOG_EXIT_MS));
			expect(dialog().open).toBe(false);
			expect(dialog().dataset.closing).toBeUndefined();
		});

		it('ignores Escape and the overlay while fading out', () => {
			const onClose = vi.fn();
			vi.useFakeTimers();
			const { rerender } = render(
				<Dialog open onClose={onClose} title="Options">
					<p>Settings</p>
				</Dialog>,
			);
			rerender(
				<Dialog open={false} onClose={onClose} title="Options">
					<p>Settings</p>
				</Dialog>,
			);
			fireEvent(dialog(), new Event('cancel', { cancelable: true }));
			fireEvent.pointerDown(dialog());
			fireEvent.click(dialog());
			expect(onClose).not.toHaveBeenCalled();
		});

		it('takes the dialog back when reopened during the fade-out', () => {
			pauseAndResume();
			fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
			act(() => vi.advanceTimersByTime(DIALOG_EXIT_MS * 2));
			expect(dialog().open).toBe(true);
			expect(dialog().dataset.closing).toBeUndefined();
		});

		it('closes at once under reduced motion', () => {
			setReducedMotion(true);
			pauseAndResume();
			expect(dialog().open).toBe(false);
		});
	});

	it('is closed until opened, then labelled by its title', async () => {
		const user = userEvent.setup();
		render(<Harness />);
		expect(dialog().open).toBe(false);

		await user.click(screen.getByRole('button', { name: 'Pause' }));
		expect(dialog().open).toBe(true);
		expect(screen.getByRole('dialog', { name: 'Paused' })).toBe(dialog());
		expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(
			'Paused',
		);
		expect(screen.getByText('The minotaur waits.')).toBeTruthy();
	});

	it('closes from its actions and gives focus back to the opener', async () => {
		const user = userEvent.setup();
		render(<Harness />);
		const pause = screen.getByRole('button', { name: 'Pause' });
		await user.click(pause);
		await user.click(screen.getByRole('button', { name: 'Resume' }));
		await waitFor(() => expect(dialog().open).toBe(false));
		expect(document.activeElement).toBe(pause);
	});

	it('asks to close on Escape, the close button and the overlay', async () => {
		const onClose = vi.fn();
		render(
			<Dialog open onClose={onClose} title="Options" closeLabel="Close options">
				<p>Settings</p>
			</Dialog>,
		);
		fireEvent(dialog(), new Event('cancel', { cancelable: true }));
		expect(onClose).toHaveBeenCalledTimes(1);
		// Escape is only a request: the dialog stays open until `open` changes.
		expect(dialog().open).toBe(true);

		await userEvent.click(
			screen.getByRole('button', { name: 'Close options' }),
		);
		expect(onClose).toHaveBeenCalledTimes(2);

		await userEvent.click(dialog());
		expect(onClose).toHaveBeenCalledTimes(3);
	});

	it('does not close when a press starts in the card and ends on the overlay', () => {
		const onClose = vi.fn();
		render(
			<Dialog open onClose={onClose} title="Options">
				<p>Settings</p>
			</Dialog>,
		);
		fireEvent.pointerDown(screen.getByText('Settings'));
		fireEvent.click(dialog());
		expect(onClose).not.toHaveBeenCalled();
	});

	it('cannot be dismissed when not dismissible', async () => {
		const onClose = vi.fn();
		render(
			<Dialog open onClose={onClose} title="Saving" dismissible={false}>
				<p>Wait</p>
			</Dialog>,
		);
		expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
		fireEvent(dialog(), new Event('cancel', { cancelable: true }));
		await userEvent.click(dialog());
		expect(onClose).not.toHaveBeenCalled();
	});

	it('reopens if the browser closes a non-dismissible dialog itself', () => {
		const onClose = vi.fn();
		render(
			<Dialog open onClose={onClose} title="Saving" dismissible={false}>
				<p>Wait</p>
			</Dialog>,
		);
		act(() => dialog().close());
		expect(dialog().open).toBe(true);
		expect(onClose).not.toHaveBeenCalled();
	});

	it('reports a close made by the browser', () => {
		const onClose = vi.fn();
		render(
			<Dialog open onClose={onClose} title="Options">
				<p>Settings</p>
			</Dialog>,
		);
		act(() => dialog().close());
		expect(onClose).toHaveBeenCalledTimes(1);
	});

	it('bursts ink out of the card when it opens', () => {
		vi.useFakeTimers();
		try {
			render(
				<Dialog open onClose={() => undefined} title="Paused">
					<p>Wait</p>
				</Dialog>,
			);
			expect(particles(dialog())).toBeGreaterThan(0);
		} finally {
			vi.useRealTimers();
		}
	});

	it('gives focus back when unmounted while open', async () => {
		const user = userEvent.setup();
		function Toggle() {
			const [shown, setShown] = useState(false);
			return (
				<>
					<button onClick={() => setShown(true)}>Open</button>
					{shown && (
						<Dialog open onClose={() => setShown(false)} title="Credits">
							<button onClick={() => setShown(false)}>Done</button>
						</Dialog>
					)}
				</>
			);
		}
		render(<Toggle />);
		const opener = screen.getByRole('button', { name: 'Open' });
		await user.click(opener);
		await user.click(screen.getByRole('button', { name: 'Done' }));
		expect(document.activeElement).toBe(opener);
	});
});
