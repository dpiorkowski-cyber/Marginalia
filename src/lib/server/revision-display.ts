import { categoryLabel } from '../catalog.ts';
import { fieldLabel } from '../catalog-fields.ts';
import type { Messages } from '../i18n/types.ts';
import type { Category, RevisionChanges } from './db/schema.ts';
import type { RevisionEntry } from './repo/works.ts';

export type RevisionLine = { label: string; from: string; to: string };
export type RevisionView = {
	id: number;
	changedAt: string;
	userName: string;
	lines: RevisionLine[];
};

/** Turns stored revision changes into labelled, human-readable lines for the work page. */
export function describeChanges(
	changes: RevisionChanges,
	categories: Category[],
	t: Messages
): RevisionLine[] {
	const categoryName = new Map(categories.map((c) => [c.id, categoryLabel(t, c)]));
	const extraLabels = new Map<string, string>(
		categories.flatMap((c) =>
			c.fieldSchema.map((f) => [`extra.${f.key}`, fieldLabel(t, f)] as const)
		)
	);
	const labels: Record<string, string> = t.works.fieldLabels;

	const show = (field: string, value: unknown): string => {
		if (value === null || value === undefined || value === '') return t.works.emptyValue;
		if (field === 'categoryId') return categoryName.get(Number(value)) ?? String(value);
		if (typeof value === 'number') return value.toLocaleString(t.locale.intl);
		return String(value);
	};

	return Object.entries(changes).map(([field, { from, to }]) => ({
		label: labels[field] ?? extraLabels.get(field) ?? field,
		from: show(field, from),
		to: show(field, to)
	}));
}

export function toRevisionViews(
	entries: RevisionEntry[],
	categories: Category[],
	t: Messages
): RevisionView[] {
	return entries.map((e) => ({
		id: e.id,
		changedAt: e.changedAt,
		userName: e.userName,
		lines: describeChanges(e.changes, categories, t)
	}));
}
