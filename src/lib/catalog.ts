import type { Messages } from './i18n/types.ts';
// Catalog types shared by server and UI (no server imports here).

export const FIELD_TYPES = ['text', 'number', 'url'] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

/** One category-specific field, stored in `categories.field_schema`. */
export type FieldDefinition = { key: string; label: string; type: FieldType };

/** Values of category-specific fields, stored in `works.extra`. */
export type WorkExtra = Record<string, string | number>;

export const TAG_GROUPS = ['genre', 'mood', 'theme'] as const;
export type TagGroup = (typeof TAG_GROUPS)[number];

/**
 * Category name in the active language. Categories come from the seed, so their slugs are known;
 * the stored (Polish) name is the fallback for any other slug (ADR-027).
 */
export function categoryLabel(t: Messages, category: { slug: string; name: string }): string {
	return (t.catalog.categories as Record<string, string>)[category.slug] ?? category.name;
}
