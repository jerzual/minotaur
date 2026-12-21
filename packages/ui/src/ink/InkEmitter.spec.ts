import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InkEmitter } from './InkEmitter';

describe('InkEmitter', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it('bursts the given count, the first one right away', () => {
		const spawn = vi.fn();
		const emitter = new InkEmitter(spawn, 90);
		emitter.burst(3);
		expect(spawn).toHaveBeenCalledTimes(1);
		vi.advanceTimersByTime(90 * 10);
		expect(spawn).toHaveBeenCalledTimes(3);
		expect(emitter.emitting).toBe(false);
	});

	it('does not start a timer for a single particle', () => {
		const spawn = vi.fn();
		const emitter = new InkEmitter(spawn, 90);
		emitter.burst(1);
		expect(spawn).toHaveBeenCalledTimes(1);
		expect(emitter.emitting).toBe(false);
	});

	it('ignores empty bursts', () => {
		const spawn = vi.fn();
		new InkEmitter(spawn).burst(0);
		expect(spawn).not.toHaveBeenCalled();
	});

	it('emits until stopped', () => {
		const spawn = vi.fn();
		const emitter = new InkEmitter(spawn, 90);
		emitter.start();
		vi.advanceTimersByTime(90 * 20);
		expect(spawn).toHaveBeenCalledTimes(21);
		emitter.stop();
		vi.advanceTimersByTime(90 * 20);
		expect(spawn).toHaveBeenCalledTimes(21);
		expect(emitter.emitting).toBe(false);
	});

	it('extends a running burst instead of stacking a second timer', () => {
		const spawn = vi.fn();
		const emitter = new InkEmitter(spawn, 90);
		emitter.burst(3);
		vi.advanceTimersByTime(90);
		emitter.burst(5);
		vi.advanceTimersByTime(90 * 20);
		// 2 spawned by the first burst, then the remaining count is raised to 5
		expect(spawn).toHaveBeenCalledTimes(7);
	});

	it('keeps emitting when a burst arrives while started', () => {
		const spawn = vi.fn();
		const emitter = new InkEmitter(spawn, 90);
		emitter.start();
		emitter.burst(2);
		vi.advanceTimersByTime(90 * 10);
		expect(emitter.emitting).toBe(true);
		emitter.stop();
	});
});
