import type { Messages } from '../i18n/types.ts';
import { firstIssue, formSchemas } from '../validation.ts';
import type { EntryInput } from './repo/journal.ts';

// Shared parsing of the journal entry form (add and edit).

export type EntryFormValues = {
	entryDate: string;
	kind: string;
	bodyMd: string;
	ratingSnapshot: string;
	visibility: string;
};

export function readEntryFormValues(form: FormData): EntryFormValues {
	const text = (name: string) => String(form.get(name) ?? '');
	return {
		entryDate: text('entryDate'),
		kind: text('kind'),
		// Browsers send CRLF; store LF so the length limit matches what the user sees.
		bodyMd: text('bodyMd').replace(/\r\n/g, '\n'),
		ratingSnapshot: text('ratingSnapshot'),
		visibility: text('visibility')
	};
}

export function parseEntrySubmission(
	form: FormData,
	t: Messages
):
	| { ok: true; values: EntryFormValues; data: EntryInput }
	| { ok: false; values: EntryFormValues; message: string } {
	const values = readEntryFormValues(form);
	const parsed = formSchemas(t).entryForm.safeParse(values);
	if (!parsed.success) return { ok: false, values, message: firstIssue(parsed.error, t) };
	return { ok: true, values, data: parsed.data };
}

/** "Preview" button of the entry form (no-JS path). */
export function isPreviewRequest(form: FormData): boolean {
	return form.get('intent') === 'preview';
}
