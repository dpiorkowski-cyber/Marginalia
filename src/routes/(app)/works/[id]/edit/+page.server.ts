import { error, fail, redirect } from '@sveltejs/kit';
import { messages } from '#lib/i18n/index.ts';
import { requireUser } from '#lib/server/auth/guards.ts';
import { getDb } from '#lib/server/db/index.ts';
import { parseIdParam } from '#lib/server/params.ts';
import { listCategories } from '#lib/server/repo/categories.ts';
import { findPossibleDuplicates, getWorkDetails, updateWork } from '#lib/server/repo/works.ts';
import {
	isRefreshRequest,
	parseWorkSubmission,
	readWorkFormValues
} from '#lib/server/work-form.ts';
import type { Actions, PageServerLoad } from './$types';

/** Any signed-in user may edit a visible work; hidden works only by admins. */
function loadEditableWork(locals: App.Locals, rawId: string) {
	const user = requireUser(locals);
	const work = getWorkDetails(getDb(), parseIdParam(rawId), {
		includeHidden: user.role === 'admin'
	});
	if (!work) error(404);
	return { user, work };
}

export const load: PageServerLoad = ({ locals, params }) => {
	const { work } = loadEditableWork(locals, params.id);
	const asText = (v: string | number | null) => (v === null ? '' : String(v));
	return {
		work: { id: work.id, title: work.title },
		categories: listCategories(getDb()),
		values: {
			categoryId: String(work.categoryId),
			title: work.title,
			originalTitle: asText(work.originalTitle),
			creator: asText(work.creator),
			year: asText(work.year),
			description: asText(work.description),
			extra: Object.fromEntries(
				Object.entries(work.extra).map(([k, v]) => [
					k,
					typeof v === 'number' ? String(v).replace('.', ',') : v
				])
			)
		}
	};
};

export const actions: Actions = {
	default: async ({ locals, params, request }) => {
		const { user, work } = loadEditableWork(locals, params.id);
		const form = await request.formData();
		const db = getDb();

		if (isRefreshRequest(form)) return { values: readWorkFormValues(db, form) };

		const submission = parseWorkSubmission(db, form, messages(locals.locale));
		if (!submission.ok) {
			return fail(400, { values: submission.values, message: submission.message });
		}

		if (form.get('confirmDuplicate') !== 'on') {
			const duplicates = findPossibleDuplicates(db, { ...submission.data, excludeId: work.id });
			if (duplicates.length > 0) return fail(409, { values: submission.values, duplicates });
		}

		updateWork(db, user.id, work.id, submission.data);
		redirect(303, `/works/${work.id}`);
	}
};
