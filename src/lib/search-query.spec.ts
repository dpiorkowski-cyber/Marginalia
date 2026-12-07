import { describe, expect, it } from 'vitest';
import {
	hasCriteria,
	parseSearchQuery,
	searchQueryString,
	SEARCH_TEXT_MAX
} from './search-query.ts';

const parse = (qs: string) => parseSearchQuery(new URLSearchParams(qs));

describe('parseSearchQuery', () => {
	it('returns defaults for an empty query', () => {
		expect(parse('')).toEqual({
			text: '',
			scope: 'mine',
			category: null,
			tags: [],
			statuses: [],
			ratingMin: null,
			ratingMax: null,
			from: null,
			to: null
		});
		expect(hasCriteria(parse(''))).toBe(false);
	});

	it('reads every parameter and round-trips through the query string', () => {
		const qs =
			'q=zolw&scope=all&category=films&tags=horror%2C+klasyka&status=completed&status=dropped' +
			'&ratingMin=5&ratingMax=9&from=2026-01-01&to=2026-12-31';
		const query = parse(qs);
		expect(query).toEqual({
			text: 'zolw',
			scope: 'all',
			category: 'films',
			tags: ['horror', 'klasyka'],
			statuses: ['completed', 'dropped'],
			ratingMin: 5,
			ratingMax: 9,
			from: '2026-01-01',
			to: '2026-12-31'
		});
		expect(parse(searchQueryString(query).slice(1))).toEqual(query);
		expect(searchQueryString(parse(''))).toBe('');
	});

	it('falls back to defaults for invalid values and swaps reversed ranges', () => {
		const query = parse(
			'scope=x&category=Bad%20Slug&status=nope&ratingMin=11&ratingMax=0&from=2026-02-30&to=abc'
		);
		expect(query).toMatchObject({
			scope: 'mine',
			category: null,
			statuses: [],
			ratingMin: null,
			ratingMax: null,
			from: null,
			to: null
		});
		expect(parse('ratingMin=8&ratingMax=3&from=2026-05-01&to=2026-01-01')).toMatchObject({
			ratingMin: 3,
			ratingMax: 8,
			from: '2026-01-01',
			to: '2026-05-01'
		});
	});

	it('trims and limits the text', () => {
		expect(parse(`q=${'a'.repeat(SEARCH_TEXT_MAX + 50)}`).text).toHaveLength(SEARCH_TEXT_MAX);
		expect(parse('q=++').text).toBe('');
	});

	it('counts personal filters as criteria only in the "mine" scope', () => {
		expect(hasCriteria(parse('status=completed'))).toBe(true);
		expect(hasCriteria(parse('status=completed&scope=all'))).toBe(false);
		expect(hasCriteria(parse('scope=all&category=films'))).toBe(true);
		expect(hasCriteria(parse('q=x'))).toBe(true);
	});
});
