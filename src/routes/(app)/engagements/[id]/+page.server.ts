import { error } from '@sveltejs/kit';
import { pl } from '#lib/i18n/pl.ts';
import { requireUser } from '#lib/server/auth/guards.ts';
import { getDb } from '#lib/server/db/index.ts';
import { parseIdParam } from '#lib/server/params.ts';
import { getMyEngagement } from '#lib/server/repo/engagements.ts';
import type { PageServerLoad } from './$types';

/** Engagement pages exist only for their owner; everyone else gets 404. */
export const load: PageServerLoad = ({ locals, params }) => {
	const user = requireUser(locals);
	const engagement = getMyEngagement(getDb(), user.id, parseIdParam(params.id));
	if (!engagement) error(404, pl.errors.notFound);
	return { engagement };
};
