import { error } from '@sveltejs/kit';
import {
	browseQueryString,
	catalogSortOf,
	hasFilters,
	mySortOf,
	parseBrowseQuery,
	type BrowseScope
} from '../browse-query.ts';
import { categoryLabel } from '../catalog.ts';
import { messages } from '../i18n/index.ts';
import { requireUser } from './auth/guards.ts';
import { getDb } from './db/index.ts';
import { listCatalogWorks, listMyEngagements } from './repo/browse.ts';
import {
	countCatalogWorksByCategory,
	countMyEngagementsByCategory,
	listCategories
} from './repo/categories.ts';

// Shared `load` of "Moje dzieła" (/mine/[[slug]]) and "Wszystkie dzieła" (/catalog/[[slug]]):
// category tabs with counts, the selected tab's list and the filter state (ADR-020).

export type BrowseTab = { slug: string | null; name: string; count: number };

export function loadBrowsePage(
	event: { locals: App.Locals; params: { slug?: string }; url: URL },
	scope: BrowseScope
) {
	const user = requireUser(event.locals);
	const t = messages(event.locals.locale);
	const db = getDb();
	const categories = listCategories(db);
	const slug = event.params.slug ?? null;
	const category = slug === null ? null : categories.find((c) => c.slug === slug);
	if (category === undefined) error(404);

	const counts =
		scope === 'mine' ? countMyEngagementsByCategory(db, user.id) : countCatalogWorksByCategory(db);
	const tabs: BrowseTab[] = [
		{
			slug: null,
			name: t.browse.allCategories,
			count: [...counts.values()].reduce((sum, n) => sum + n, 0)
		},
		...categories.map((c) => ({
			slug: c.slug,
			name: categoryLabel(t, c.name),
			count: counts.get(c.id) ?? 0
		}))
	];

	const query = parseBrowseQuery(event.url.searchParams, scope);
	const categoryId = category?.id ?? null;
	return {
		scope,
		tabs,
		currentSlug: slug,
		categoryName: category ? categoryLabel(t, category.name) : null,
		query,
		filtered: hasFilters(query),
		// Query strings: tabs keep every filter; the view switch keeps the rest.
		links: {
			keep: browseQueryString(query),
			tiles: browseQueryString({ ...query, view: 'tiles' }),
			table: browseQueryString({ ...query, view: 'table' }),
			clear: browseQueryString({
				...query,
				statuses: [],
				myStatus: null,
				tags: [],
				ratingMin: null,
				ratingMax: null,
				year: null
			})
		},
		engagements:
			scope === 'mine'
				? listMyEngagements(db, user.id, categoryId, { ...query, sort: mySortOf(query) })
				: [],
		works:
			scope === 'all'
				? listCatalogWorks(db, user.id, categoryId, { ...query, sort: catalogSortOf(query) })
				: []
	};
}
