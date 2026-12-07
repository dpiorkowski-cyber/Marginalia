import { error, fail, redirect } from '@sveltejs/kit';
import { todayIso } from '#lib/dates.ts';
import { resolveEngagementFields } from '#lib/engagement-rules.ts';
import { pl } from '#lib/i18n/pl.ts';
import { renderMarkdown } from '#lib/markdown.ts';
import { requireUser } from '#lib/server/auth/guards.ts';
import { getDb } from '#lib/server/db/index.ts';
import { parseIdParam } from '#lib/server/params.ts';
import {
	deleteEngagement,
	getMyEngagement,
	shareEngagement,
	updateEngagement
} from '#lib/server/repo/engagements.ts';
import { isPreviewRequest, parseEntrySubmission } from '#lib/server/entry-form.ts';
import { createEntry, listEntriesForMyEngagement } from '#lib/server/repo/journal.ts';
import { listEngagementTags } from '#lib/server/repo/personal-tags.ts';
import { parseTagList } from '#lib/tags.ts';
import { engagementFormSchema, firstIssue } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

/** Engagement pages exist only for their owner; everyone else gets 404. */
function loadMyEngagement(locals: App.Locals, rawId: string) {
	const user = requireUser(locals);
	const engagement = getMyEngagement(getDb(), user.id, parseIdParam(rawId));
	if (!engagement) error(404, pl.errors.notFound);
	return { user, engagement };
}

export const load: PageServerLoad = ({ locals, params }) => {
	const { user, engagement } = loadMyEngagement(locals, params.id);
	const db = getDb();
	return {
		engagement,
		personalTags: listEngagementTags(db, user.id, engagement.id).map((t) => t.name),
		entries: listEntriesForMyEngagement(db, user.id, engagement.id).map((entry) => ({
			...entry,
			html: renderMarkdown(entry.bodyMd)
		})),
		today: todayIso()
	};
};

export type EngagementFormValues = {
	status: string;
	rating: string;
	startedOn: string;
	finishedOn: string;
	visibility: string;
	tags: string;
};

export const actions: Actions = {
	update: async ({ locals, params, request }) => {
		const { user, engagement } = loadMyEngagement(locals, params.id);
		const form = await request.formData();
		const text = (name: string) => String(form.get(name) ?? '');
		const values: EngagementFormValues = {
			status: text('status'),
			rating: text('rating'),
			startedOn: text('startedOn'),
			finishedOn: text('finishedOn'),
			visibility: text('visibility'),
			tags: text('tags')
		};

		const parsed = engagementFormSchema.safeParse(values);
		if (!parsed.success) return fail(400, { values, message: firstIssue(parsed.error) });
		const resolved = resolveEngagementFields(parsed.data, todayIso());
		if (!resolved.ok) return fail(400, { values, message: resolved.message });
		const tags = parseTagList(values.tags);
		if (!tags.ok) return fail(400, { values, message: tags.message });

		if (!updateEngagement(getDb(), user.id, engagement.id, resolved.data, tags.names)) {
			error(404, pl.errors.notFound);
		}
		return { saved: true };
	},

	addEntry: async ({ locals, params, request }) => {
		const { user, engagement } = loadMyEngagement(locals, params.id);
		const form = await request.formData();
		const submission = parseEntrySubmission(form);
		if (isPreviewRequest(form)) {
			return {
				entryValues: submission.values,
				previewHtml: renderMarkdown(submission.values.bodyMd)
			};
		}
		if (!submission.ok) {
			return fail(400, { entryValues: submission.values, entryMessage: submission.message });
		}
		if (!createEntry(getDb(), user.id, engagement.id, submission.data)) {
			error(404, pl.errors.notFound);
		}
		return { entrySaved: true };
	},

	share: ({ locals, params }) => {
		const { user, engagement } = loadMyEngagement(locals, params.id);
		if (!shareEngagement(getDb(), user.id, engagement.id)) error(404, pl.errors.notFound);
		return { shared: true };
	},

	delete: async ({ locals, params, request }) => {
		const { user, engagement } = loadMyEngagement(locals, params.id);
		const form = await request.formData();
		if (form.get('confirm') !== 'on') {
			return fail(400, { deleteError: pl.journal.deleteConfirmRequired });
		}
		deleteEngagement(getDb(), user.id, engagement.id);
		redirect(303, engagement.work.hidden ? '/' : `/works/${engagement.work.id}`);
	}
};
