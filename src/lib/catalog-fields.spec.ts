import { describe, expect, it } from 'vitest';
import type { FieldDefinition } from './catalog.ts';
import { parseExtra, readExtraInputs } from './catalog-fields.ts';
import { en } from './i18n/en.ts';
import { pl } from './i18n/pl.ts';

const games: FieldDefinition[] = [
	{ key: 'platform', label: 'Platforma', type: 'text' },
	{ key: 'hours_played', label: 'Godziny gry', type: 'number' }
];
const videos: FieldDefinition[] = [
	{ key: 'url', label: 'Adres URL', type: 'url' },
	{ key: 'channel', label: 'Kanał', type: 'text' }
];

describe('parseExtra', () => {
	it('names the field in the language of the messages', () => {
		const value = { hours_played: 'dużo' };
		expect(parseExtra(games, value, pl)).toEqual({
			success: false,
			message: pl.validation.fieldNumber('Godziny gry')
		});
		expect(parseExtra(games, value, en)).toEqual({
			success: false,
			message: en.validation.fieldNumber('Hours played')
		});
	});

	it('accepts valid values and converts numbers', () => {
		expect(parseExtra(games, { platform: ' PC ', hours_played: '12,5' }, pl)).toEqual({
			success: true,
			data: { platform: 'PC', hours_played: 12.5 }
		});
	});

	it('leaves out empty values', () => {
		expect(parseExtra(games, { platform: '   ', hours_played: '' }, pl)).toEqual({
			success: true,
			data: {}
		});
	});

	it('ignores keys that are not in the category schema', () => {
		expect(parseExtra(games, { platform: 'PS5', director: 'X', __proto__: 'y' }, pl)).toEqual({
			success: true,
			data: { platform: 'PS5' }
		});
	});

	it.each(['-1', 'abc', '1e3', '12.', '2000000'])('rejects number %j', (value) => {
		const result = parseExtra(games, { hours_played: value }, pl);
		expect(result.success).toBe(false);
		expect(!result.success && result.message).toContain('Godziny gry');
	});

	it('rejects too long text', () => {
		expect(parseExtra(games, { platform: 'x'.repeat(201) }, pl).success).toBe(false);
	});

	it('accepts http and https URLs', () => {
		expect(parseExtra(videos, { url: 'https://www.youtube.com/watch?v=abc' }, pl)).toEqual({
			success: true,
			data: { url: 'https://www.youtube.com/watch?v=abc' }
		});
		expect(parseExtra(videos, { url: 'http://example.com' }, pl).success).toBe(true);
	});

	it.each([
		'javascript:alert(1)',
		'JavaScript:alert(1)',
		'data:text/html,<script>alert(1)</script>',
		'ftp://example.com/file',
		'youtube.com/watch',
		'//example.com'
	])('rejects URL %j', (value) => {
		const result = parseExtra(videos, { url: value }, pl);
		expect(result.success).toBe(false);
	});
});

describe('readExtraInputs', () => {
	it('reads only the fields of the category', () => {
		const form = new FormData();
		form.set('extra.platform', 'PC');
		form.set('extra.director', 'ignored');
		expect(readExtraInputs(games, form)).toEqual({ platform: 'PC', hours_played: '' });
	});
});
