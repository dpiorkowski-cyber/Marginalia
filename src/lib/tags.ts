import { pl } from './i18n/pl.ts';

// Shared tag rules (server and UI).

export const TAG_NAME_MAX = 50;
export const TAGS_PER_SUBMIT_MAX = 20;

export type TagNameResult = { ok: true; name: string } | { ok: false; message: string };

/** Lowercase (Polish rules), trimmed, single spaces, Unicode NFC. Commas separate tags in forms. */
export function normalizeTagName(raw: string): TagNameResult {
	const name = raw.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('pl');
	if (name === '') return { ok: false, message: pl.tags.empty };
	if (name.includes(',')) return { ok: false, message: pl.tags.comma };
	if ([...name].length > TAG_NAME_MAX) return { ok: false, message: pl.tags.tooLong(TAG_NAME_MAX) };
	return { ok: true, name };
}

/** Parses a comma-separated list; empty items are skipped and duplicates removed. */
export function parseTagList(
	raw: string
): { ok: true; names: string[] } | { ok: false; message: string } {
	const names: string[] = [];
	for (const part of raw.split(',')) {
		if (part.trim() === '') continue;
		const result = normalizeTagName(part);
		if (!result.ok) return result;
		if (!names.includes(result.name)) names.push(result.name);
	}
	if (names.length > TAGS_PER_SUBMIT_MAX) {
		return { ok: false, message: pl.tags.tooMany(TAGS_PER_SUBMIT_MAX) };
	}
	return { ok: true, names };
}
