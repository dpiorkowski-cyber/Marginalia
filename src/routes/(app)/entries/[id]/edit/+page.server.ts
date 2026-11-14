import { error, fail, redirect } from '@sveltejs/kit';
import { pl } from '#lib/i18n/pl.ts';
import { renderMarkdown } from '#lib/markdown.ts';
import { requireUser } from '#lib/server/auth/guards.ts';
import { getDb } from '#lib/server/db/index.ts';
import { isPreviewRequest, parseEntrySubmission } from '#lib/server/entry-form.ts';
import { parseIdParam } from '#lib/server/params.ts';
import { deleteEntry, getMyEntry, updateEntry } from '#lib/server/repo/journal.ts';
import type { Actions, PageServerLoad } from './$types';

/** Entries are edited only by their owner; everyone else gets 404. */
function loadMyEntry(locals: App.Locals, rawId: string) {
	const user = requireUser(locals);
	const entry = getMyEntry(getDb(), user.id, parseIdParam(rawId));
	if (!entry) error(404, pl.errors.notFound);
	return { user, entry };
}

export const load: PageServerLoad = ({ locals, params }) => {
	const { entry } = loadMyEntry(locals, params.id);
	return {
		entry: {
			id: entry.id,
			engagementId: entry.engagementId,
			engagementVisibility: entry.engagementVisibility,
			workTitle: entry.workTitle
		},
		values: {
			entryDate: entry.entryDate,
			kind: entry.kind,
			bodyMd: entry.bodyMd,
			ratingSnapshot: entry.ratingSnapshot === null ? '' : String(entry.ratingSnapshot),
			visibility: entry.visibility
		}
	};
};

export const actions: Actions = {
	save: async ({ locals, params, request }) => {
		const { user, entry } = loadMyEntry(locals, params.id);
		const form = await request.formData();
		const submission = parseEntrySubmission(form);
		if (isPreviewRequest(form)) {
			return { values: submission.values, previewHtml: renderMarkdown(submission.values.bodyMd) };
		}
		if (!submission.ok) {
			return fail(400, { values: submission.values, message: submission.message });
		}
		if (!updateEntry(getDb(), user.id, entry.id, submission.data)) error(404, pl.errors.notFound);
		redirect(303, `/engagements/${entry.engagementId}#entry-${entry.id}`);
	},

	delete: ({ locals, params }) => {
		const { user, entry } = loadMyEntry(locals, params.id);
		deleteEntry(getDb(), user.id, entry.id);
		redirect(303, `/engagements/${entry.engagementId}`);
	}
};
