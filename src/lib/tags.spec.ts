import { describe, expect, it } from 'vitest';
import { normalizeTagName, parseTagList } from './tags.ts';

describe('normalizeTagName', () => {
	it.each([
		['Horror', 'horror'],
		['  Sci-Fi  ', 'sci-fi'],
		['Dark   Fantasy', 'dark fantasy'],
		['tab\tand\nnewline', 'tab and newline'],
		['KRYMINAŁ', 'kryminał'],
		['ŻÓŁTE ŚWIATŁO', 'żółte światło']
	])('%j -> %j', (input, expected) => {
		expect(normalizeTagName(input)).toEqual({ ok: true, name: expected });
	});

	it('turns a decomposed "ó" (o + combining acute) into the precomposed form', () => {
		const decomposed = 'zo' + String.fromCharCode(0x301) + 'w';
		expect(normalizeTagName(decomposed)).toEqual({ ok: true, name: 'zów' });
	});

	it('keeps Polish letters (does not fold diacritics)', () => {
		expect(normalizeTagName('Kryminał')).not.toEqual(normalizeTagName('kryminal'));
	});

	it.each(['', '   ', 'a,b', 'x'.repeat(51)])('rejects %j', (input) => {
		expect(normalizeTagName(input).ok).toBe(false);
	});

	it('accepts exactly 50 characters, counting Polish letters as one', () => {
		expect(normalizeTagName('ż'.repeat(50)).ok).toBe(true);
	});
});

describe('parseTagList', () => {
	it('splits by comma, normalizes, skips empty items and removes duplicates', () => {
		expect(parseTagList(' Horror, klimatyczne,, HORROR ,  ')).toEqual({
			ok: true,
			names: ['horror', 'klimatyczne']
		});
	});

	it('returns an empty list for empty input', () => {
		expect(parseTagList('  ')).toEqual({ ok: true, names: [] });
	});

	it('rejects a list with an invalid tag or too many tags', () => {
		expect(parseTagList(`ok, ${'x'.repeat(51)}`).ok).toBe(false);
		expect(parseTagList(Array.from({ length: 21 }, (_, i) => `t${i}`).join(',')).ok).toBe(false);
	});
});
