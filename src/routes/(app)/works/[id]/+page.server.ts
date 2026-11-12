import { error, fail } from '@sveltejs/kit';
import { z } from 'zod';
import { pl } from '#lib/i18n/pl.ts';
import { requireAdmin, requireUser } from '#lib/server/auth/guards.ts';
import { getDb } from '#lib/server/db/index.ts';
import { parseIdParam } from '#lib/server/params.ts';
import { listCategories } from '#lib/server/repo/categories.ts';
import { addTagsToWork, listWorkTags, removeTagFromWork } from '#lib/server/repo/tags.ts';
import { getWorkDetails, listRevisions, setWorkHidden } from '#lib/server/repo/works.ts';
import { toRevisionViews } from '#lib/server/revision-display.ts';
import { parseTagList } from '#lib/tags.ts';
import type { Actions, PageServerLoad } from './$types';

/** Visible works for everyone; hidden works only for admins. */
function loadWork(locals: App.Locals, rawId: string) {
	const user = requireUser(locals);
	const work = getWorkDetails(getDb(), parseIdParam(rawId), {
		includeHidden: user.role === 'admin'
	});
	if (!work) error(404, pl.errors.notFound);
	return { user, work };
}

export const load: PageServerLoad = ({ locals, params }) => {
	const { work } = loadWork(locals, params.id);
	const db = getDb();
	return {
		work,
		isAdmin: locals.user?.role === 'admin',
		tags: listWorkTags(db, work.id),
		revisions: toRevisionViews(listRevisions(db, work.id), listCategories(db))
	};
};

const tagIdSchema = z.coerce.number().int().positive();

export const actions: Actions = {
	addTags: async ({ locals, params, request }) => {
		const { user, work } = loadWork(locals, params.id);
		const form = await request.formData();
		const parsed = parseTagList(String(form.get('tags') ?? ''));
		if (!parsed.ok) return fail(400, { tagError: parsed.message });

		addTagsToWork(getDb(), work.id, user.id, parsed.names);
		return;
	},

	removeTag: async ({ locals, params, request }) => {
		const { work } = loadWork(locals, params.id);
		const form = await request.formData();
		const tagId = tagIdSchema.safeParse(form.get('tagId'));
		if (!tagId.success) return fail(400, { tagError: pl.errors.generic });

		removeTagFromWork(getDb(), work.id, tagId.data);
		return;
	},

	hide: ({ locals, params }) => {
		requireAdmin(locals);
		const { work } = loadWork(locals, params.id);
		setWorkHidden(getDb(), work.id, true);
		return;
	},

	restore: ({ locals, params }) => {
		requireAdmin(locals);
		const { work } = loadWork(locals, params.id);
		setWorkHidden(getDb(), work.id, false);
		return;
	}
};
