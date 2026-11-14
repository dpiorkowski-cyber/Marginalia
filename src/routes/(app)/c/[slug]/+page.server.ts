import { error } from '@sveltejs/kit';
import { browseQueryString, hasFilters, parseBrowseQuery } from '#lib/browse-query.ts';
import { pl } from '#lib/i18n/pl.ts';
import { requireUser } from '#lib/server/auth/guards.ts';
import { getDb } from '#lib/server/db/index.ts';
import { listCatalogWorks, listMyEngagementsInCategory } from '#lib/server/repo/browse.ts';
import { getCategoryBySlug } from '#lib/server/repo/categories.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, params, url }) => {
	const user = requireUser(locals);
	const db = getDb();
	const category = getCategoryBySlug(db, params.slug);
	if (!category) error(404, pl.errors.notFound);

	const query = parseBrowseQuery(url.searchParams);
	const mine = query.scope === 'mine';
	return {
		category: { slug: category.slug, name: category.name },
		query,
		filtered: hasFilters(query),
		// Query strings for the scope and view switches; other state is kept.
		links: {
			mine: browseQueryString({ ...query, scope: 'mine', sort: 'activity' }),
			all: browseQueryString({ ...query, scope: 'all', sort: 'title' }),
			tiles: browseQueryString({ ...query, view: 'tiles' }),
			table: browseQueryString({ ...query, view: 'table' }),
			clear: browseQueryString({
				...query,
				statuses: [],
				tags: [],
				ratingMin: null,
				ratingMax: null,
				year: null
			})
		},
		engagements: mine ? listMyEngagementsInCategory(db, user.id, category.id, query) : [],
		works: mine ? [] : listCatalogWorks(db, user.id, category.id, query)
	};
};
