import { describe, expect, it } from 'vitest';
import { browseQueryString, hasFilters, parseBrowseQuery } from './browse-query.ts';

const parse = (query: string) => parseBrowseQuery(new URLSearchParams(query));

describe('parseBrowseQuery', () => {
	it('uses defaults for an empty query', () => {
		expect(parse('')).toEqual({
			scope: 'mine',
			statuses: [],
			tags: [],
			ratingMin: null,
			ratingMax: null,
			year: null,
			sort: 'activity',
			view: 'tiles'
		});
	});

	it('reads every filter', () => {
		expect(
			parse(
				'status=completed&status=dropped&tags=Horror,%20%20Sci-Fi&ratingMin=6&ratingMax=9&year=2025&sort=rating&view=table'
			)
		).toEqual({
			scope: 'mine',
			statuses: ['completed', 'dropped'],
			tags: ['horror', 'sci-fi'],
			ratingMin: 6,
			ratingMax: 9,
			year: 2025,
			sort: 'rating',
			view: 'table'
		});
	});

	it('falls back to defaults for invalid values instead of failing', () => {
		expect(
			parse(
				'scope=x&status=bogus&ratingMin=0&ratingMax=11&year=abc&sort=drop%20table&view=grid&tags=' +
					encodeURIComponent('a'.repeat(60))
			)
		).toEqual(parse(''));
		expect(parse('ratingMin=&year=').ratingMin).toBeNull();
		expect(parse('ratingMin=2.5').ratingMin).toBeNull();
	});

	it('swaps a reversed rating range', () => {
		expect(parse('ratingMin=9&ratingMax=3')).toMatchObject({ ratingMin: 3, ratingMax: 9 });
	});

	it('takes the scope from the caller (path), not from the query string', () => {
		expect(parse('scope=all').scope).toBe('mine');
		const all = parseBrowseQuery(new URLSearchParams('sort=rating&tags=horror'), 'all');
		expect(all).toMatchObject({ scope: 'all', sort: 'title', tags: ['horror'] });
		expect(browseQueryString(all)).toBe('?tags=horror');
	});

	it('detects active filters and round-trips through the query string', () => {
		const query = parse('status=planned&tags=horror&ratingMin=7&year=2024&view=table&sort=title');
		expect(hasFilters(query)).toBe(true);
		expect(hasFilters(parse('sort=title&view=table'))).toBe(false);
		expect(parse(browseQueryString(query).slice(1))).toEqual(query);
		expect(browseQueryString(parse(''))).toBe('');
	});
});
