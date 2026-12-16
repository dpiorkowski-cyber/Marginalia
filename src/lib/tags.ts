import type { Messages } from './i18n/types.ts';

// Shared tag rules (server and UI). Errors are codes; `tagErrorMessage` turns them into text.

export const TAG_NAME_MAX = 50;
export const TAGS_PER_SUBMIT_MAX = 20;

export type TagError = 'empty' | 'comma' | 'tooLong' | 'tooMany';
export type TagNameResult = { ok: true; name: string } | { ok: false; error: TagError };

export function tagErrorMessage(t: Messages, error: TagError): string {
	switch (error) {
		case 'tooLong':
			return t.tags.tooLong(TAG_NAME_MAX);
		case 'tooMany':
			return t.tags.tooMany(TAGS_PER_SUBMIT_MAX);
		default:
			return t.tags[error];
	}
}

/** Lowercase (Polish rules), trimmed, single spaces, Unicode NFC. Commas separate tags in forms. */
export function normalizeTagName(raw: string): TagNameResult {
	const name = raw.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('pl');
	if (name === '') return { ok: false, error: 'empty' };
	if (name.includes(',')) return { ok: false, error: 'comma' };
	if ([...name].length > TAG_NAME_MAX) return { ok: false, error: 'tooLong' };
	return { ok: true, name };
}

/** Parses a comma-separated list; empty items are skipped and duplicates removed. */
export function parseTagList(
	raw: string
): { ok: true; names: string[] } | { ok: false; error: TagError } {
	const names: string[] = [];
	for (const part of raw.split(',')) {
		if (part.trim() === '') continue;
		const result = normalizeTagName(part);
		if (!result.ok) return result;
		if (!names.includes(result.name)) names.push(result.name);
	}
	if (names.length > TAGS_PER_SUBMIT_MAX) {
		return { ok: false, error: 'tooMany' };
	}
	return { ok: true, names };
}
