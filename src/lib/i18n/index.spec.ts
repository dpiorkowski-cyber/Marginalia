import { describe, expect, it } from 'vitest';
import { en } from './en.ts';
import { LOCALES, isLocale, messages, negotiateLocale, resolveLocale } from './index.ts';
import { pl } from './pl.ts';

function leaves(value: unknown, path = ''): Array<[string, unknown]> {
	if (value !== null && typeof value === 'object') {
		return Object.entries(value).flatMap(([key, child]) => leaves(child, `${path}.${key}`));
	}
	return [[path, value]];
}

describe('dictionaries', () => {
	it.each(LOCALES)('%s contains only non-empty strings or message functions', (locale) => {
		for (const [path, value] of leaves(messages(locale))) {
			const text = typeof value === 'function' ? value('x', 'y') : value;
			expect(typeof text, path).toBe('string');
			expect((text as string).trim(), path).not.toBe('');
		}
	});

	it('have the same keys and kinds of values', () => {
		const shape = (dict: unknown) => leaves(dict).map(([path, value]) => `${path}:${typeof value}`);
		expect(shape(en)).toEqual(shape(pl));
	});

	it('have the same number of items in lists', () => {
		expect(en.timeline.monthNames).toHaveLength(12);
		expect(en.reports.monthShort).toHaveLength(12);
	});
});

describe('isLocale', () => {
	it('accepts only supported locales', () => {
		expect(isLocale('pl')).toBe(true);
		expect(isLocale('en')).toBe(true);
		expect(isLocale('de')).toBe(false);
		expect(isLocale('EN')).toBe(false);
		expect(isLocale(undefined)).toBe(false);
	});
});

describe('negotiateLocale', () => {
	it('falls back to Polish', () => {
		expect(negotiateLocale(null)).toBe('pl');
		expect(negotiateLocale('')).toBe('pl');
		expect(negotiateLocale('de-DE,fr;q=0.8')).toBe('pl');
		expect(negotiateLocale('garbage;;;')).toBe('pl');
	});

	it('picks the first supported language by quality', () => {
		expect(negotiateLocale('en-US,en;q=0.9')).toBe('en');
		expect(negotiateLocale('pl-PL,pl;q=0.9,en;q=0.8')).toBe('pl');
		expect(negotiateLocale('de,en;q=0.5,pl;q=0.7')).toBe('pl');
		expect(negotiateLocale('pl;q=0.2,en-GB;q=0.8')).toBe('en');
	});

	it('ignores languages with zero or invalid quality', () => {
		expect(negotiateLocale('en;q=0,pl;q=0.1')).toBe('pl');
		expect(negotiateLocale('en;q=abc')).toBe('pl');
	});
});

describe('resolveLocale', () => {
	it('prefers a valid cookie over Accept-Language', () => {
		expect(resolveLocale('en', 'pl')).toBe('en');
		expect(resolveLocale('pl', 'en')).toBe('pl');
	});

	it('ignores an invalid cookie', () => {
		expect(resolveLocale('xx', 'en')).toBe('en');
		expect(resolveLocale(undefined, null)).toBe('pl');
	});
});
