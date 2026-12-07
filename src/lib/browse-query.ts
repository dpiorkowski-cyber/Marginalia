import { z } from 'zod';
import { ENGAGEMENT_STATUSES, RATING_MAX, RATING_MIN, type EngagementStatus } from './journal.ts';
import { parseTagList } from './tags.ts';

// "My works" / "All works" view state kept in the query string, so filtered views can be
// bookmarked and the filter form works without JavaScript (GET). Invalid values fall back to
// the defaults. The scope comes from the path (/mine or /catalog), not from the query string.

/** Sort orders of "My works" (engagements). */
export const MY_SORTS = ['activity', 'rating', 'title', 'finished'] as const;
export type MySort = (typeof MY_SORTS)[number];
/** Sort orders of "All works" (catalog): date added (newest first), title, release year. */
export const CATALOG_SORTS = ['added', 'title', 'year'] as const;
export type CatalogSort = (typeof CATALOG_SORTS)[number];
export type BrowseSort = MySort | CatalogSort;
export const BROWSE_VIEWS = ['tiles', 'table'] as const;
export type BrowseView = (typeof BROWSE_VIEWS)[number];

/** "All works" status filter: the status of my newest engagement, or "not in my journal". */
export const CATALOG_STATUSES = [...ENGAGEMENT_STATUSES, 'none'] as const;
export type CatalogStatus = (typeof CATALOG_STATUSES)[number];

export const YEAR_MIN = 1900;
export const YEAR_MAX = 2100;

export type BrowseScope = 'mine' | 'all';

export type BrowseQuery = {
	scope: BrowseScope;
	/** "My works" only (checkboxes, many). */
	statuses: EngagementStatus[];
	/** "All works" only (drop-down, one). */
	myStatus: CatalogStatus | null;
	tags: string[];
	ratingMin: number | null;
	ratingMax: number | null;
	year: number | null;
	sort: BrowseSort;
	view: BrowseView;
};

export const DEFAULT_SORT = { mine: 'activity', all: 'added' } as const satisfies Record<
	BrowseScope,
	BrowseSort
>;

const intIn = (min: number, max: number) =>
	z.coerce.number().int().min(min).max(max).nullable().catch(null);

const single = z.object({
	ratingMin: intIn(RATING_MIN, RATING_MAX),
	ratingMax: intIn(RATING_MIN, RATING_MAX),
	year: intIn(YEAR_MIN, YEAR_MAX),
	view: z.enum(BROWSE_VIEWS).catch('tiles')
});
const mySort = z.enum(MY_SORTS).catch(DEFAULT_SORT.mine);
const catalogSort = z.enum(CATALOG_SORTS).catch(DEFAULT_SORT.all);
const catalogStatus = z.enum(CATALOG_STATUSES).nullable().catch(null);

/** Reads the view state from the URL. Never throws. */
export function parseBrowseQuery(
	params: URLSearchParams,
	scope: BrowseScope = 'mine'
): BrowseQuery {
	const get = (key: string) => {
		const value = params.get(key)?.trim();
		return value ? value : null;
	};
	const base = single.parse({
		ratingMin: get('ratingMin'),
		ratingMax: get('ratingMax'),
		year: get('year'),
		view: get('view') ?? undefined
	});
	const parsedTags = parseTagList(params.get('tags') ?? '');
	const tags = parsedTags.ok ? parsedTags.names : [];

	if (scope === 'all') {
		// Rating and year describe my engagements; the catalog has only its own filters.
		return {
			scope,
			statuses: [],
			myStatus: catalogStatus.parse(get('status')),
			tags,
			ratingMin: null,
			ratingMax: null,
			year: null,
			sort: catalogSort.parse(get('sort') ?? undefined),
			view: base.view
		};
	}

	let { ratingMin, ratingMax } = base;
	if (ratingMin !== null && ratingMax !== null && ratingMin > ratingMax) {
		[ratingMin, ratingMax] = [ratingMax, ratingMin];
	}
	const statuses = ENGAGEMENT_STATUSES.filter((status) => params.getAll('status').includes(status));
	const sort = mySort.parse(get('sort') ?? undefined);
	return { ...base, scope, ratingMin, ratingMax, sort, statuses, myStatus: null, tags };
}

/** The query's sort as a "My works" order (the default when it is a catalog order). */
export function mySortOf(query: BrowseQuery): MySort {
	return mySort.parse(query.sort);
}

/** The query's sort as an "All works" order (the default when it is a "My works" order). */
export function catalogSortOf(query: BrowseQuery): CatalogSort {
	return catalogSort.parse(query.sort);
}

/** True when any filter (not sort or view) is set. */
export function hasFilters(query: BrowseQuery): boolean {
	return (
		query.statuses.length > 0 ||
		query.myStatus !== null ||
		query.tags.length > 0 ||
		query.ratingMin !== null ||
		query.ratingMax !== null ||
		query.year !== null
	);
}

/** Query string for the given state, without default values (the scope is in the path). */
export function browseQueryString(query: BrowseQuery): string {
	const params = new URLSearchParams();
	for (const status of query.statuses) params.append('status', status);
	if (query.myStatus !== null) params.set('status', query.myStatus);
	if (query.tags.length > 0) params.set('tags', query.tags.join(', '));
	if (query.ratingMin !== null) params.set('ratingMin', String(query.ratingMin));
	if (query.ratingMax !== null) params.set('ratingMax', String(query.ratingMax));
	if (query.year !== null) params.set('year', String(query.year));
	if (query.sort !== DEFAULT_SORT[query.scope]) params.set('sort', query.sort);
	if (query.view !== 'tiles') params.set('view', query.view);
	const text = params.toString();
	return text ? `?${text}` : '';
}
