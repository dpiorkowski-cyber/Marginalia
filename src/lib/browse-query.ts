import { z } from 'zod';
import { ENGAGEMENT_STATUSES, RATING_MAX, RATING_MIN, type EngagementStatus } from './journal.ts';
import { parseTagList } from './tags.ts';

// Category view state kept in the query string, so filtered views can be bookmarked and
// the filter form works without JavaScript (GET). Invalid values fall back to the defaults.

export const BROWSE_SORTS = ['activity', 'rating', 'title', 'finished'] as const;
export type BrowseSort = (typeof BROWSE_SORTS)[number];
export const BROWSE_VIEWS = ['tiles', 'table'] as const;
export type BrowseView = (typeof BROWSE_VIEWS)[number];

export const YEAR_MIN = 1900;
export const YEAR_MAX = 2100;

export type BrowseQuery = {
	scope: 'mine' | 'all';
	statuses: EngagementStatus[];
	tags: string[];
	ratingMin: number | null;
	ratingMax: number | null;
	year: number | null;
	sort: BrowseSort;
	view: BrowseView;
};

const intIn = (min: number, max: number) =>
	z.coerce.number().int().min(min).max(max).nullable().catch(null);

const single = z.object({
	scope: z.enum(['mine', 'all']).catch('mine'),
	ratingMin: intIn(RATING_MIN, RATING_MAX),
	ratingMax: intIn(RATING_MIN, RATING_MAX),
	year: intIn(YEAR_MIN, YEAR_MAX),
	sort: z.enum(BROWSE_SORTS).catch('activity'),
	view: z.enum(BROWSE_VIEWS).catch('tiles')
});

/** Reads the category view state from the URL. Never throws. */
export function parseBrowseQuery(params: URLSearchParams): BrowseQuery {
	const get = (key: string) => {
		const value = params.get(key)?.trim();
		return value ? value : null;
	};
	const base = single.parse({
		scope: get('scope') ?? undefined,
		ratingMin: get('ratingMin'),
		ratingMax: get('ratingMax'),
		year: get('year'),
		sort: get('sort') ?? undefined,
		view: get('view') ?? undefined
	});
	const statuses = ENGAGEMENT_STATUSES.filter((status) => params.getAll('status').includes(status));
	const parsedTags = parseTagList(params.get('tags') ?? '');
	const tags = parsedTags.ok ? parsedTags.names : [];

	let { ratingMin, ratingMax } = base;
	if (ratingMin !== null && ratingMax !== null && ratingMin > ratingMax) {
		[ratingMin, ratingMax] = [ratingMax, ratingMin];
	}
	// Only the title order makes sense for the whole catalog.
	const sort = base.scope === 'all' ? 'title' : base.sort;
	return { ...base, ratingMin, ratingMax, sort, statuses, tags };
}

/** True when any filter (not scope, sort or view) is set. */
export function hasFilters(query: BrowseQuery): boolean {
	return (
		query.statuses.length > 0 ||
		query.tags.length > 0 ||
		query.ratingMin !== null ||
		query.ratingMax !== null ||
		query.year !== null
	);
}

/** Query string for the given state, without default values. */
export function browseQueryString(query: BrowseQuery): string {
	const params = new URLSearchParams();
	if (query.scope !== 'mine') params.set('scope', query.scope);
	for (const status of query.statuses) params.append('status', status);
	if (query.tags.length > 0) params.set('tags', query.tags.join(', '));
	if (query.ratingMin !== null) params.set('ratingMin', String(query.ratingMin));
	if (query.ratingMax !== null) params.set('ratingMax', String(query.ratingMax));
	if (query.year !== null) params.set('year', String(query.year));
	const defaultSort = query.scope === 'all' ? 'title' : 'activity';
	if (query.sort !== defaultSort) params.set('sort', query.sort);
	if (query.view !== 'tiles') params.set('view', query.view);
	const text = params.toString();
	return text ? `?${text}` : '';
}
