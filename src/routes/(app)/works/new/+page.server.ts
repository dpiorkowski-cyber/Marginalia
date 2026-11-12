import { fail, redirect } from '@sveltejs/kit';
import { requireUser } from '#lib/server/auth/guards.ts';
import { getDb } from '#lib/server/db/index.ts';
import { listCategories } from '#lib/server/repo/categories.ts';
import { createWork, findPossibleDuplicates } from '#lib/server/repo/works.ts';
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
		const form = await request.formData();
		const db = getDb();

		if (isRefreshRequest(form)) return { values: readWorkFormValues(db, form) };

		const submission = parseWorkSubmission(db, form);
		if (!submission.ok) {
			return fail(400, { values: submission.values, message: submission.message });
		}

		if (form.get('confirmDuplicate') !== 'on') {
			const duplicates = findPossibleDuplicates(db, submission.data);
			if (duplicates.length > 0) return fail(409, { values: submission.values, duplicates });
		}

		const work = createWork(db, user.id, submission.data);
		redirect(303, `/works/${work.id}`);
	}
};
