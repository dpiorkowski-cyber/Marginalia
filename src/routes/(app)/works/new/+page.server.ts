import { fail, redirect } from '@sveltejs/kit';
import { pl } from '#lib/i18n/pl.ts';
import { requireUser } from '#lib/server/auth/guards.ts';
import { getDb } from '#lib/server/db/index.ts';
import { getCategory, listCategories } from '#lib/server/repo/categories.ts';
import { createWork, findPossibleDuplicates } from '#lib/server/repo/works.ts';
import { firstIssue, workFormSchema } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	requireUser(locals);
	return { categories: listCategories(getDb()) };
};

function readWorkForm(form: FormData) {
	const text = (name: string) => String(form.get(name) ?? '');
	return {
		categoryId: text('categoryId'),
		title: text('title'),
		originalTitle: text('originalTitle'),
		creator: text('creator'),
		year: text('year'),
		description: text('description')
	};
}

export const actions: Actions = {
	default: async ({ locals, request }) => {
		const user = requireUser(locals);
		const form = await request.formData();
		const values = readWorkForm(form);

		const parsed = workFormSchema.safeParse(values);
		if (!parsed.success) return fail(400, { values, message: firstIssue(parsed.error) });

		const db = getDb();
		if (!getCategory(db, parsed.data.categoryId)) {
			return fail(400, { values, message: pl.works.unknownCategory });
		}

		if (form.get('confirmDuplicate') !== 'on') {
			const duplicates = findPossibleDuplicates(db, parsed.data);
			if (duplicates.length > 0) return fail(409, { values, duplicates });
		}

		const work = createWork(db, user.id, parsed.data);
		redirect(303, `/works/${work.id}`);
	}
};
