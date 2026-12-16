import { describe, expect, it } from 'vitest';
import { en } from './i18n/en.ts';
import { pl } from './i18n/pl.ts';
import type { Messages } from './i18n/types.ts';
import { formSchemas } from './validation.ts';

const {
	username: usernameSchema,
	password: passwordSchema,
	displayName: displayNameSchema
} = formSchemas(pl);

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

describe('formSchemas', () => {
	it('uses the messages of the given dictionary', () => {
		const issue = (t: Messages) => formSchemas(t).password.safeParse('short').error?.issues[0];
		expect(issue(pl)?.message).toBe(pl.validation.passwordTooShort);
		expect(issue(en)?.message).toBe(en.validation.passwordTooShort);
	});

	it('builds the schemas once per dictionary', () => {
		expect(formSchemas(en)).toBe(formSchemas(en));
		expect(formSchemas(pl)).not.toBe(formSchemas(en));
	});
});
