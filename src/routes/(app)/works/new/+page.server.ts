import { fail, redirect } from '@sveltejs/kit';
import { requireUser } from '#lib/server/auth/guards.ts';
import { getDb } from '#lib/server/db/index.ts';
import { listCategories } from '#lib/server/repo/categories.ts';
import { addTagsToWork } from '#lib/server/repo/tags.ts';
import { createWork, findPossibleDuplicates } from '#lib/server/repo/works.ts';
import { messages } from '#lib/i18n/index.ts';
import { parseTagList, tagErrorMessage } from '#lib/tags.ts';
import {
	isRefreshRequest,
	parseWorkSubmission,
	readWorkFormValues
} from '#lib/server/work-form.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	requireUser(locals);
	return { categories: listCategories(getDb()) };
};

export const actions: Actions = {
	default: async ({ locals, request }) => {
		const user = requireUser(locals);
		const t = messages(locals.locale);
		const form = await request.formData();
		const db = getDb();

		const tagsInput = String(form.get('tags') ?? '');
		if (isRefreshRequest(form)) {
			return { values: { ...readWorkFormValues(db, form), tags: tagsInput } };
		}

		const submission = parseWorkSubmission(db, form, t);
		const values = { ...submission.values, tags: tagsInput };
		if (!submission.ok) return fail(400, { values, message: submission.message });

		const tagList = parseTagList(tagsInput);
		if (!tagList.ok) return fail(400, { values, message: tagErrorMessage(t, tagList.error) });

		if (form.get('confirmDuplicate') !== 'on') {
			const duplicates = findPossibleDuplicates(db, submission.data);
			if (duplicates.length > 0) return fail(409, { values, duplicates });
		}

		const work = db.transaction(() => {
			const created = createWork(db, user.id, submission.data);
			addTagsToWork(db, created.id, user.id, tagList.names);
			return created;
		});
		redirect(303, `/works/${work.id}`);
	}
};
