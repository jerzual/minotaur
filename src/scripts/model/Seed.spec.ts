import { describe, beforeEach, it, expect } from 'vitest';
import Seed from './Seed';

describe('model/Seed', () => {
	let seed;

	beforeEach(() => {
		seed = new Seed();
	});

	describe('static functions', () => {
		it('randomString', () => {
			const randomStringOne = Seed.randomString();
			const randomStringTwo = Seed.randomString();
			expect(randomStringOne).not.toBe(randomStringTwo);
		});
		it('seededRandomString', () => {
			const result = Seed.seededRandomString(Math);
			expect(result).toBeInstanceOf(Seed);
		});
		it('dailyString is the UTC date as YYYYMMDD', () => {
			expect(Seed.dailyString(new Date('2026-12-22T23:30:00Z'))).toBe(
				'20261222',
			);
		});
		it('dailyString is a valid seed', () => {
			expect(Seed.isValid(Seed.dailyString())).toBe(true);
		});
		it('isValid accepts 8 uppercase letters or digits only', () => {
			expect(Seed.isValid('ABCD1234')).toBe(true);
			expect(Seed.isValid(Seed.randomString())).toBe(true);
			expect(Seed.isValid('abcd1234')).toBe(false);
			expect(Seed.isValid('ABCD123')).toBe(false);
			expect(Seed.isValid('ABCD12345')).toBe(false);
			expect(Seed.isValid('ABCD-234')).toBe(false);
			expect(Seed.isValid('')).toBe(false);
		});
	});
});
