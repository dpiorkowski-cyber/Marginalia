// Catalog types shared by server and UI (no server imports here).
import { pl } from './i18n/pl.ts';
import type { Messages } from './i18n/types.ts';

export const FIELD_TYPES = ['text', 'number', 'url'] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

/** One category-specific field, stored in `categories.field_schema`. */
export type FieldDefinition = { key: string; label: string; type: FieldType };

/** Values of category-specific fields, stored in `works.extra`. */
export type WorkExtra = Record<string, string | number>;

export const TAG_GROUPS = ['genre', 'mood', 'theme'] as const;
export type TagGroup = (typeof TAG_GROUPS)[number];

// The seed writes the Polish names from `pl.catalog.categories` on every start (ADR-024), so a stored
// name identifies its category; other names (none today) are shown as stored (ADR-027).
const SLUG_BY_STORED_NAME = new Map(
	Object.entries(pl.catalog.categories).map(([slug, name]) => [name as string, slug])
);

/** Category name in the active language, from the name stored in the database. */
export function categoryLabel(t: Messages, storedName: string): string {
	const slug = SLUG_BY_STORED_NAME.get(storedName);
	return slug === undefined
		? storedName
		: ((t.catalog.categories as Record<string, string>)[slug] ?? storedName);
}

/** Field label in the active language; the stored (Polish) label for keys the dictionary lacks. */
export function fieldLabel(t: Messages, field: FieldDefinition): string {
	return (t.catalog.fields as Record<string, string>)[field.key] ?? field.label;
}
