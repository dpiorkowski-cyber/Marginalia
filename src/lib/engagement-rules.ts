import { pl } from './i18n/pl.ts';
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
 * only finished engagements may have an end date; the end is not before the start.
 */
export function resolveEngagementFields(
	fields: EngagementFields,
	today: string
): { ok: true; data: EngagementFields } | { ok: false; message: string } {
	const finished = isFinishedStatus(fields.status);
	const finishedOn = finished ? (fields.finishedOn ?? today) : fields.finishedOn;
	if (!finished && finishedOn !== null) {
		return { ok: false, message: pl.validation.finishedOnlyWhenFinished };
	}
	if (fields.startedOn !== null && finishedOn !== null && finishedOn < fields.startedOn) {
		return { ok: false, message: pl.validation.finishedBeforeStarted };
	}
	return { ok: true, data: { ...fields, finishedOn } };
}
