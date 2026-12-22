import { error, fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { todayIso } from '#lib/dates.ts';
import { messages } from '#lib/i18n/index.ts';
import { ENGAGEMENT_STATUSES } from '#lib/journal.ts';
import { renderMarkdown } from '#lib/markdown.ts';
import { requireAdmin, requireUser } from '#lib/server/auth/guards.ts';
import { getDb } from '#lib/server/db/index.ts';
import { parseIdParam } from '#lib/server/params.ts';
import { listCategories } from '#lib/server/repo/categories.ts';
import {
	createEngagement,
	listHouseholdEngagementsForWork,
	listMyEngagementsForWork
} from '#lib/server/repo/engagements.ts';
import { listHouseholdEntriesForWork } from '#lib/server/repo/journal.ts';
import { addTagsToWork, listWorkTags, removeTagFromWork } from '#lib/server/repo/tags.ts';
import { getWorkDetails, listRevisions, setWorkHidden } from '#lib/server/repo/works.ts';
import { toRevisionViews } from '#lib/server/revision-display.ts';
import { parseTagList, tagErrorMessage } from '#lib/tags.ts';
import type { Actions, PageServerLoad } from './$types';

/** Visible works for everyone; hidden works only for admins. */
function loadWork(locals: App.Locals, rawId: string) {
	const user = requireUser(locals);
	const work = getWorkDetails(getDb(), parseIdParam(rawId), {
		includeHidden: user.role === 'admin'
	});
	if (!work) error(404);
	return { user, work };
}

export const load: PageServerLoad = ({ locals, params }) => {
	const { user, work } = loadWork(locals, params.id);
	const db = getDb();
	const householdEntries = listHouseholdEntriesForWork(db, user.id, work.id);
	return {
		household: listHouseholdEngagementsForWork(db, user.id, work.id).map((engagement) => ({
			...engagement,
			entries: householdEntries
				.filter((entry) => entry.engagementId === engagement.id)
				.map(({ bodyMd, ...entry }) => ({ ...entry, html: renderMarkdown(bodyMd) }))
		})),
		work,
		myEngagements: listMyEngagementsForWork(db, user.id, work.id),
		isAdmin: locals.user?.role === 'admin',
		tags: listWorkTags(db, work.id),
		revisions: toRevisionViews(
			listRevisions(db, work.id),
			listCategories(db),
			messages(locals.locale)
		)
	};
};

const tagIdSchema = z.coerce.number().int().positive();
const statusSchema = z.enum(ENGAGEMENT_STATUSES).default('in_progress');

export const actions: Actions = {
	startEngagement: async ({ locals, params, request }) => {
		const { user, work } = loadWork(locals, params.id);
		const form = await request.formData();
		const status = statusSchema.safeParse(form.get('status') ?? undefined);
		if (!status.success)
			return fail(400, { engagementError: messages(locals.locale).errors.generic });

		const engagement = createEngagement(
			getDb(),
			user.id,
			{ workId: work.id, status: status.data },
			todayIso()
		);
		redirect(303, `/engagements/${engagement.id}`);
	},

	addTags: async ({ locals, params, request }) => {
		const { user, work } = loadWork(locals, params.id);
		const form = await request.formData();
		const parsed = parseTagList(String(form.get('tags') ?? ''));
		if (!parsed.ok)
			return fail(400, { tagError: tagErrorMessage(messages(locals.locale), parsed.error) });

		addTagsToWork(getDb(), work.id, user.id, parsed.names);
		return;
	},

	removeTag: async ({ locals, params, request }) => {
		const { work } = loadWork(locals, params.id);
		const form = await request.formData();
		const tagId = tagIdSchema.safeParse(form.get('tagId'));
		if (!tagId.success) return fail(400, { tagError: messages(locals.locale).errors.generic });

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
