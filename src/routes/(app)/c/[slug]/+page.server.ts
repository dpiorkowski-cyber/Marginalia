import { error } from '@sveltejs/kit';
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

	const categoryView = { slug: category.slug, name: category.name };
	if (url.searchParams.get('scope') === 'all') {
		return {
			category: categoryView,
			scope: 'all' as const,
			works: listCatalogWorks(db, user.id, category.id),
			engagements: []
		};
	}
	return {
		category: categoryView,
		scope: 'mine' as const,
		works: [],
		engagements: listMyEngagementsInCategory(db, user.id, category.id)
	};
};
