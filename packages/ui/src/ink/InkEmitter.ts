import { SPAWN_INTERVAL } from './particles';

/**
 * Calls `spawn` once right away, then every `interval` ms, while emitting.
 * `start()` emits until `stop()`; `burst(n)` emits `n` times (or extends a running burst).
 */
export class InkEmitter {
	#timer: ReturnType<typeof setInterval> | undefined;
	/** Spawns still to come; `Infinity` while started. */
	#remaining = 0;

	constructor(
		private readonly spawn: () => void,
		private readonly interval = SPAWN_INTERVAL,
	) {}

	get emitting(): boolean {
		return this.#timer !== undefined;
	}

	start(): void {
		this.#emit(Infinity);
	}

	burst(count: number): void {
		this.#emit(count);
	}

	/** Stops emitting; particles already out finish their animation. */
	stop(): void {
		clearInterval(this.#timer);
		this.#timer = undefined;
		this.#remaining = 0;
	}

	#emit(count: number): void {
		if (count <= 0) {
			return;
		}
		if (this.#timer !== undefined) {
			this.#remaining = Math.max(this.#remaining, count);
			return;
		}
		this.#remaining = count;
		this.#tick();
		if (this.#remaining > 0) {
			this.#timer = setInterval(() => this.#tick(), this.interval);
		}
	}

	#tick(): void {
		if (this.#remaining <= 0) {
			this.stop();
			return;
		}
		this.#remaining--;
		this.spawn();
	}
}
