import { messages } from '#lib/i18n/index.ts';
import { requireUser } from '#lib/server/auth/guards.ts';
import { getDb } from '#lib/server/db/index.ts';
import { exportFileName, exportUserData } from '#lib/server/repo/export.ts';
import type { RequestHandler } from './$types';

/** "Export my data": the viewer's engagements, entries and personal tags as a JSON file. */
export const GET: RequestHandler = ({ locals }) => {
	const user = requireUser(locals);
	const now = new Date();
	const body = JSON.stringify(exportUserData(getDb(), user.id, now), null, '\t');
	return new Response(body, {
		headers: {
			'content-type': 'application/json; charset=utf-8',
			'content-disposition': `attachment; filename="${exportFileName(messages(locals.locale), user.username, now)}"`,
			'cache-control': 'private, no-store'
		}
	});
};
