import { requireUser } from '#lib/server/auth/guards.ts';
import { getDb } from '#lib/server/db/index.ts';
import { getTimelinePage, parseMonth } from '#lib/server/repo/timeline.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	const user = requireUser(locals);
	// An invalid ?before= is ignored and the newest months are shown.
	const before = parseMonth(url.searchParams.get('before'));
	return { before, page: getTimelinePage(getDb(), user.id, before) };
};
