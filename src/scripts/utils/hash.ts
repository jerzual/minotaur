/** FNV-1a: 32-bit hash of a string, used to turn a level seed into a number. */
export function hashString(string: string): number {
	let hash = 0x811c9dc5;
	for (let i = 0; i < string.length; i++) {
		hash ^= string.charCodeAt(i);
		hash = Math.imul(hash, 0x01000193);
	}
	return hash >>> 0;
}

/** Stateless hash of integer grid coordinates, in [0, 1). Same inputs, same output. */
export function hash2(x: number, y: number, seed: number): number {
	let hash = seed ^ Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1);
	hash = Math.imul(hash ^ (hash >>> 15), 0x85ebca6b);
	hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
	hash ^= hash >>> 16;
	return (hash >>> 0) / 4294967296;
}
