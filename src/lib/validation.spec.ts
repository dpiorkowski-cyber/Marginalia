import { describe, expect, it } from 'vitest';
import { displayNameSchema, passwordSchema, usernameSchema } from './validation.ts';

describe('usernameSchema', () => {
	it('normalizes case and whitespace', () => {
		expect(usernameSchema.parse('  Ala.Kot ')).toBe('ala.kot');
	});

	it.each(['ab', 'a'.repeat(33), 'ala kot', 'żółw', 'ala@dom', ''])('rejects %j', (value) => {
		expect(usernameSchema.safeParse(value).success).toBe(false);
	});
});

describe('passwordSchema', () => {
	it('requires at least 10 characters', () => {
		expect(passwordSchema.safeParse('123456789').success).toBe(false);
		expect(passwordSchema.safeParse('1234567890').success).toBe(true);
	});

	it('rejects absurdly long input', () => {
		expect(passwordSchema.safeParse('x'.repeat(257)).success).toBe(false);
	});
});

describe('displayNameSchema', () => {
	it('trims and requires a value', () => {
		expect(displayNameSchema.parse('  Ala ')).toBe('Ala');
		expect(displayNameSchema.safeParse('   ').success).toBe(false);
	});
});
