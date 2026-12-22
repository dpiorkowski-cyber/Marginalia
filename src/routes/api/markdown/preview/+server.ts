import { error, json } from '@sveltejs/kit';
import { ENTRY_BODY_MAX } from '#lib/journal.ts';
import { renderMarkdown } from '#lib/markdown.ts';
import type { RequestHandler } from './$types';

/** Server-side Markdown preview for the entry form (JS path); the no-JS path is a form action. */
export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) error(401);
	const body: unknown = await request.json().catch(() => null);
	const markdown =
		body !== null && typeof body === 'object' && 'markdown' in body ? body.markdown : undefined;
	if (typeof markdown !== 'string' || markdown.length > ENTRY_BODY_MAX) error(400);
	return json({ html: renderMarkdown(markdown) }, { headers: { 'cache-control': 'no-store' } });
};
