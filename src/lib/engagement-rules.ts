import type { Messages } from './i18n/types.ts';
import { FINISHED_STATUSES, type EngagementStatus, type Visibility } from './journal.ts';

// Engagement rules shared by the server (validation) and the form script (date suggestion).

export function isFinishedStatus(status: EngagementStatus): boolean {
	return (FINISHED_STATUSES as readonly EngagementStatus[]).includes(status);
}

export type EngagementFields = {
	status: EngagementStatus;
	rating: number | null;
	startedOn: string | null;
	finishedOn: string | null;
	visibility: Visibility;
};

/**
 * Applies the cross-field rules: a finished engagement without an end date ends today;
 * an unfinished one has its end date cleared (ADR-015); the end is not before the start.
 */
export function resolveEngagementFields(
	fields: EngagementFields,
	today: string,
	t: Messages
): { ok: true; data: EngagementFields } | { ok: false; message: string } {
	const finishedOn = isFinishedStatus(fields.status) ? (fields.finishedOn ?? today) : null;
	if (fields.startedOn !== null && finishedOn !== null && finishedOn < fields.startedOn) {
		return { ok: false, message: t.validation.finishedBeforeStarted };
	}
	return { ok: true, data: { ...fields, finishedOn } };
}
