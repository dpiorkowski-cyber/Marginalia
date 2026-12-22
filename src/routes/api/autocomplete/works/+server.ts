import { error, json } from '@sveltejs/kit';
import { getDb } from '#lib/server/db/index.ts';
import { suggestWorks } from '#lib/server/repo/works.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ locals, url }) => {
	// JSON endpoint: answer 401 instead of redirecting to the login page.
	if (!locals.user) error(401);
	const query = (url.searchParams.get('q') ?? '').slice(0, 100);
	return json(suggestWorks(getDb(), query), { headers: { 'cache-control': 'no-store' } });
};
