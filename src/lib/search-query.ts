import { z } from 'zod';
import { ENGAGEMENT_STATUSES, RATING_MAX, RATING_MIN, type EngagementStatus } from './journal.ts';
import { parseTagList } from './tags.ts';
import { isDayDate } from './validation.ts';

// Search page state kept in the query string (GET form, works without JavaScript).
// Invalid values fall back to the defaults, so a URL never breaks the page.

export const SEARCH_TEXT_MAX = 200;

export type SearchQuery = {
	text: string;
	scope: 'mine' | 'all';
	category: string | null;
	tags: string[];
	/** In "all" scope: works the viewer has an engagement with this status. */
	status: EngagementStatus | null;
	ratingMin: number | null;
	ratingMax: number | null;
	from: string | null;
	to: string | null;
};

const intIn = (min: number, max: number) =>
	z.coerce.number().int().min(min).max(max).nullable().catch(null);
const day = z.string().refine(isDayDate).nullable().catch(null);

const single = z.object({
	scope: z.enum(['mine', 'all']).catch('mine'),
	category: z
		.string()
		.regex(/^[a-z0-9-]{1,64}$/)
		.nullable()
		.catch(null),
	status: z.enum(ENGAGEMENT_STATUSES).nullable().catch(null),
	ratingMin: intIn(RATING_MIN, RATING_MAX),
	ratingMax: intIn(RATING_MIN, RATING_MAX),
	from: day,
	to: day
});

/** Reads the search state from the URL. Never throws. */
export function parseSearchQuery(params: URLSearchParams): SearchQuery {
	const get = (key: string) => {
		const value = params.get(key)?.trim();
		return value ? value : null;
	};
	const base = single.parse({
		scope: get('scope') ?? undefined,
		category: get('category'),
		status: get('status'),
		ratingMin: get('ratingMin'),
		ratingMax: get('ratingMax'),
		from: get('from'),
		to: get('to')
	});
	const text = (params.get('q') ?? '').trim().slice(0, SEARCH_TEXT_MAX);
	const parsedTags = parseTagList(params.get('tags') ?? '');
	const tags = parsedTags.ok ? parsedTags.names : [];

	let { ratingMin, ratingMax, from, to } = base;
	if (ratingMin !== null && ratingMax !== null && ratingMin > ratingMax) {
		[ratingMin, ratingMax] = [ratingMax, ratingMin];
	}
	if (from !== null && to !== null && from > to) [from, to] = [to, from];
	return { ...base, text, tags, ratingMin, ratingMax, from, to };
}

/** Filters that only apply in the "only mine" scope (engagement rating and dates). */
export function hasPersonalFilters(query: SearchQuery): boolean {
	return (
		query.ratingMin !== null || query.ratingMax !== null || query.from !== null || query.to !== null
	);
}

/** True when the query asks for anything; an empty query shows no results. */
export function hasCriteria(query: SearchQuery): boolean {
	return (
		query.text !== '' ||
		query.category !== null ||
		query.tags.length > 0 ||
		query.status !== null ||
		(query.scope === 'mine' && hasPersonalFilters(query))
	);
}

/** Query string for the given state, without default values. */
export function searchQueryString(query: SearchQuery): string {
	const params = new URLSearchParams();
	if (query.text) params.set('q', query.text);
	if (query.scope !== 'mine') params.set('scope', query.scope);
	if (query.category) params.set('category', query.category);
	if (query.tags.length > 0) params.set('tags', query.tags.join(', '));
	if (query.status) params.set('status', query.status);
	if (query.ratingMin !== null) params.set('ratingMin', String(query.ratingMin));
	if (query.ratingMax !== null) params.set('ratingMax', String(query.ratingMax));
	if (query.from) params.set('from', query.from);
	if (query.to) params.set('to', query.to);
	const text = params.toString();
	return text ? `?${text}` : '';
}
