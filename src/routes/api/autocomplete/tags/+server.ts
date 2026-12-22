import { error, json } from '@sveltejs/kit';
import { getDb } from '#lib/server/db/index.ts';
import { suggestTags } from '#lib/server/repo/tags.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ locals, url }) => {
	if (!locals.user) error(401);
	const query = (url.searchParams.get('q') ?? '').slice(0, 50);
	return json(suggestTags(getDb(), query), { headers: { 'cache-control': 'no-store' } });
};
