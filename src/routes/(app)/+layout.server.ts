import { requireUser } from '#lib/server/auth/guards.ts';
import { getDb } from '#lib/server/db/index.ts';
import { countMyEngagementsByCategory, listCategories } from '#lib/server/repo/categories.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => {
	// /settings must stay reachable while a temporary password is pending; pages guard themselves too.
	const user = requireUser(locals, { allowPendingPasswordChange: true });
	const db = getDb();
	const counts = countMyEngagementsByCategory(db, user.id);
	const navCategories = listCategories(db).map((category) => ({
		slug: category.slug,
		name: category.name,
		count: counts.get(category.id) ?? 0
	}));
	return { user, navCategories };
};
