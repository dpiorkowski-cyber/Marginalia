// Catalog types shared by server and UI (no server imports here).

export const FIELD_TYPES = ['text', 'number', 'url'] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

/** One category-specific field, stored in `categories.field_schema`. */
export type FieldDefinition = { key: string; label: string; type: FieldType };

/** Values of category-specific fields, stored in `works.extra`. */
export type WorkExtra = Record<string, string | number>;

export const TAG_GROUPS = ['genre', 'mood', 'theme'] as const;
export type TagGroup = (typeof TAG_GROUPS)[number];
