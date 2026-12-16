import { parseExtra, readExtraInputs } from '../catalog-fields.ts';
import type { Messages } from '../i18n/types.ts';
import { firstIssue, formSchemas } from '../validation.ts';
import type { Db } from './db/client.ts';
import { getCategory } from './repo/categories.ts';
import type { NewWork } from './repo/works.ts';

// Shared parsing of the work form (create and edit).

export type WorkFormValues = {
	categoryId: string;
	title: string;
	originalTitle: string;
	creator: string;
	year: string;
	description: string;
	extra: Record<string, string>;
};

export type WorkSubmission =
	| { ok: true; values: WorkFormValues; data: Required<NewWork> }
	| { ok: false; values: WorkFormValues; message: string };

export function readWorkFormValues(db: Db, form: FormData): WorkFormValues {
	const text = (name: string) => String(form.get(name) ?? '');
	const categoryId = text('categoryId');
	const category = /^\d+$/.test(categoryId) ? getCategory(db, Number(categoryId)) : undefined;
	return {
		categoryId,
		title: text('title'),
		originalTitle: text('originalTitle'),
		creator: text('creator'),
		year: text('year'),
		description: text('description'),
		extra: category ? readExtraInputs(category.fieldSchema, form) : {}
	};
}

export function parseWorkSubmission(db: Db, form: FormData, t: Messages): WorkSubmission {
	const values = readWorkFormValues(db, form);
	const parsed = formSchemas(t).workForm.safeParse(values);
	if (!parsed.success) return { ok: false, values, message: firstIssue(parsed.error, t) };

	const category = getCategory(db, parsed.data.categoryId);
	if (!category) return { ok: false, values, message: t.works.unknownCategory };

	const extra = parseExtra(category.fieldSchema, values.extra, t);
	if (!extra.success) return { ok: false, values, message: extra.message };

	return { ok: true, values, data: { ...parsed.data, extra: extra.data } };
}

/** "Show fields of the selected category" button (no-JS category switch). */
export function isRefreshRequest(form: FormData): boolean {
	return form.get('intent') === 'refresh';
}
