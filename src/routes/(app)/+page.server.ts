import { error, fail } from '@sveltejs/kit';
import { z } from 'zod';
import { todayIso } from '#lib/dates.ts';
import { messages } from '#lib/i18n/index.ts';
import { renderMarkdown } from '#lib/markdown.ts';
import { requireUser } from '#lib/server/auth/guards.ts';
import { getDb } from '#lib/server/db/index.ts';
import { listMyInProgress } from '#lib/server/repo/engagements.ts';
import { createEntry, listMyRecentEntries } from '#lib/server/repo/journal.ts';
import { firstIssue, formSchemas } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

const RECENT_ENTRIES = 10;

export const load: PageServerLoad = ({ locals }) => {
	const user = requireUser(locals);
	const db = getDb();
	return {
		inProgress: listMyInProgress(db, user.id),
		recentEntries: listMyRecentEntries(db, user.id, RECENT_ENTRIES).map(({ bodyMd, ...entry }) => ({
			...entry,
			html: renderMarkdown(bodyMd)
		}))
	};
};

const engagementIdSchema = z.coerce.number().int().positive();

export const actions: Actions = {
	/** Quick note from the "In progress" list: kind "note", today, private. */
	quickEntry: async ({ locals, request }) => {
		const user = requireUser(locals);
		const t = messages(locals.locale);
		const form = await request.formData();
		const engagementId = engagementIdSchema.safeParse(form.get('engagementId'));
		if (!engagementId.success) return fail(400, { message: t.errors.generic });

		const bodyMd = String(form.get('bodyMd') ?? '').replace(/\r\n/g, '\n');
		const parsed = formSchemas(t).entryForm.safeParse({
			entryDate: todayIso(),
			kind: 'note',
			bodyMd,
			ratingSnapshot: '',
			visibility: 'private'
		});
		if (!parsed.success) {
			return fail(400, {
				engagementId: engagementId.data,
				bodyMd,
				message: firstIssue(parsed.error, t)
			});
		}
		if (!createEntry(getDb(), user.id, engagementId.data, parsed.data)) {
			error(404);
		}
		return { savedFor: engagementId.data };
	}
};
