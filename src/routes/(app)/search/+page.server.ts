import { hasCriteria, parseSearchQuery, searchQueryString } from '#lib/search-query.ts';
import { requireUser } from '#lib/server/auth/guards.ts';
import { getDb } from '#lib/server/db/index.ts';
import { listCategories } from '#lib/server/repo/categories.ts';
import { search, SEARCH_LIMIT } from '#lib/server/repo/search.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	const user = requireUser(locals);
	const query = parseSearchQuery(url.searchParams);
	const db = getDb();
	const outcome = hasCriteria(query) ? search(db, user.id, query) : null;
	return {
		query,
		categories: listCategories(db).map(({ slug, name }) => ({ slug, name })),
		outcome,
		limit: SEARCH_LIMIT,
		// Scope switches keep the other parameters.
		links: {
			mine: searchQueryString({ ...query, scope: 'mine' }),
			all: searchQueryString({ ...query, scope: 'all' })
		}
	};
};
