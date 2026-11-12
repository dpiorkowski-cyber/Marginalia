import { error } from '@sveltejs/kit';
import { pl } from '#lib/i18n/pl.ts';
import { requireUser } from '#lib/server/auth/guards.ts';
import { getDb } from '#lib/server/db/index.ts';
import { parseIdParam } from '#lib/server/params.ts';
import { getWorkDetails } from '#lib/server/repo/works.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, params }) => {
	const user = requireUser(locals);
	const work = getWorkDetails(getDb(), parseIdParam(params.id), {
		includeHidden: user.role === 'admin'
	});
	if (!work) error(404, pl.errors.notFound);
	return { work };
};
