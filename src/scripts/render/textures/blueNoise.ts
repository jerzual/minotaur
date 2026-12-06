/**
 * Void-and-cluster blue noise (Ulichney, 1993), generated in code instead of shipping a texture.
 * Returns the rank (0 to size² - 1) of each pixel, row-major. Thresholding the ranks at any
 * level gives evenly spread points without clumps, which is what stippling needs.
 * Pure and deterministic for a given size and seed. Tileable: distances wrap around.
 */
export function blueNoise(size: number, seed = 1): Uint16Array {
	const n = size * size;
	const sigma = 1.5;
	const kernel = new Float64Array(n);
	for (let dy = 0; dy < size; dy++) {
		for (let dx = 0; dx < size; dx++) {
			const wx = Math.min(dx, size - dx);
			const wy = Math.min(dy, size - dy);
			kernel[dy * size + dx] = Math.exp(
				-(wx * wx + wy * wy) / (2 * sigma * sigma),
			);
		}
	}

	const energy = new Float64Array(n);
	const pattern = new Uint8Array(n);
	const toggle = (p: number, on: boolean) => {
		pattern[p] = on ? 1 : 0;
		const sign = on ? 1 : -1;
		const px = p % size;
		const py = Math.floor(p / size);
		for (let qy = 0; qy < size; qy++) {
			const row = ((qy - py + size) % size) * size;
			for (let qx = 0; qx < size; qx++) {
				energy[qy * size + qx] +=
					sign * kernel[row + ((qx - px + size) % size)];
			}
		}
	};
	/** densest set pixel (`set`) or emptiest unset pixel (`!set`) */
	const extreme = (set: boolean) => {
		let best = -1;
		for (let p = 0; p < n; p++) {
			if (pattern[p] !== (set ? 1 : 0)) continue;
			if (
				best < 0 ||
				(set ? energy[p] > energy[best] : energy[p] < energy[best])
			) {
				best = p;
			}
		}
		return best;
	};

	// initial pattern: ~10% random pixels, then relaxed by moving the tightest cluster into the largest void
	let state = seed >>> 0 || 1;
	const random = () => {
		state ^= state << 13;
		state ^= state >>> 17;
		state ^= state << 5;
		return (state >>> 0) / 4294967296;
	};
	const initialCount = Math.max(1, Math.floor(n / 10));
	for (let placed = 0; placed < initialCount;) {
		const p = Math.floor(random() * n);
		if (!pattern[p]) {
			toggle(p, true);
			placed++;
		}
	}
	for (;;) {
		const cluster = extreme(true);
		toggle(cluster, false);
		const hole = extreme(false);
		toggle(hole, true);
		if (hole === cluster) break;
	}

	const ranks = new Uint16Array(n);
	const initialPattern = pattern.slice();
	const initialEnergy = energy.slice();

	// ranks below the initial count: remove tightest clusters, highest rank first
	for (let rank = initialCount - 1; rank >= 0; rank--) {
		const cluster = extreme(true);
		toggle(cluster, false);
		ranks[cluster] = rank;
	}

	// ranks above: fill the largest voids
	pattern.set(initialPattern);
	energy.set(initialEnergy);
	for (let rank = initialCount; rank < n; rank++) {
		const hole = extreme(false);
		toggle(hole, true);
		ranks[hole] = rank;
	}
	return ranks;
}
