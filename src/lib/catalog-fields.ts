import { z } from 'zod';
import type { FieldDefinition, WorkExtra } from './catalog.ts';
import type { Messages } from './i18n/types.ts';

// Validation of category-specific fields (works.extra), driven by categories.field_schema.

export const EXTRA_TEXT_MAX = 200;
export const EXTRA_URL_MAX = 2000;
export const EXTRA_NUMBER_MAX = 1_000_000;

/** Form input name for a category field. */
export const extraInputName = (key: string) => `extra.${key}`;

/** Field label in the active language; the stored (Polish) label for keys the dictionary lacks. */
export function fieldLabel(t: Messages, field: FieldDefinition): string {
	return (t.catalog.fields as Record<string, string>)[field.key] ?? field.label;
}

function fieldValueSchema(field: FieldDefinition, t: Messages) {
	const v = t.validation;
	const label = fieldLabel(t, field);
	const text = z.string().trim();
	switch (field.type) {
		case 'text':
			return text.max(EXTRA_TEXT_MAX, v.fieldTooLong(label, EXTRA_TEXT_MAX));
		case 'number':
			return text.transform((value, ctx) => {
				const n = Number(value.replace(',', '.'));
				if (!/^\d+([.,]\d+)?$/.test(value) || !Number.isFinite(n) || n > EXTRA_NUMBER_MAX) {
					ctx.addIssue({ code: 'custom', message: v.fieldNumber(label) });
					return z.NEVER;
				}
				return n;
			});
		case 'url':
			// Only http(s): blocks javascript:, data: and similar schemes rendered as links.
			return text
				.max(EXTRA_URL_MAX, v.fieldTooLong(label, EXTRA_URL_MAX))
				.pipe(z.url({ protocol: /^https?$/, message: v.fieldUrl(label) }));
	}
}

/**
 * Validates raw form values against a category's field schema. Keys that are not in the schema
 * are ignored; empty values are left out of the result.
 */
export function parseExtra(
	fields: FieldDefinition[],
	raw: Record<string, string | undefined>,
	t: Messages
): { success: true; data: WorkExtra } | { success: false; message: string } {
	const data: WorkExtra = {};
	for (const field of fields) {
		const value = (raw[field.key] ?? '').trim();
		if (value === '') continue;
		const result = fieldValueSchema(field, t).safeParse(value);
		if (!result.success) {
			return { success: false, message: result.error.issues[0]?.message ?? t.errors.generic };
		}
		data[field.key] = result.data;
	}
	return { success: true, data };
}

/** Collects `extra.<key>` inputs from a submitted form. */
export function readExtraInputs(fields: FieldDefinition[], form: FormData): Record<string, string> {
	return Object.fromEntries(
		fields.map((f) => [f.key, String(form.get(extraInputName(f.key)) ?? '')])
	);
}
