import { pl } from '../i18n/pl.ts';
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
export function describeChanges(changes: RevisionChanges, categories: Category[]): RevisionLine[] {
	const categoryName = new Map(categories.map((c) => [c.id, c.name]));
	const fieldLabel = new Map<string, string>(
		categories.flatMap((c) => c.fieldSchema.map((f) => [`extra.${f.key}`, f.label] as const))
	);
	const labels: Record<string, string> = pl.works.fieldLabels;

	const show = (field: string, value: unknown): string => {
		if (value === null || value === undefined || value === '') return pl.works.emptyValue;
		if (field === 'categoryId') return categoryName.get(Number(value)) ?? String(value);
		if (typeof value === 'number') return value.toLocaleString('pl-PL');
		return String(value);
	};

	return Object.entries(changes).map(([field, { from, to }]) => ({
		label: labels[field] ?? fieldLabel.get(field) ?? field,
		from: show(field, from),
		to: show(field, to)
	}));
}

export function toRevisionViews(entries: RevisionEntry[], categories: Category[]): RevisionView[] {
	return entries.map((e) => ({
		id: e.id,
		changedAt: e.changedAt,
		userName: e.userName,
		lines: describeChanges(e.changes, categories)
	}));
}
