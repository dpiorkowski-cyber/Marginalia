import { z } from 'zod';
import { pl } from './i18n/pl.ts';
import {
	ENGAGEMENT_STATUSES,
	ENTRY_BODY_MAX,
	ENTRY_KINDS,
	RATING_MAX,
	RATING_MIN,
	VISIBILITIES
} from './journal.ts';

// Shared validation schemas (server actions and CLI). Messages come from the i18n dictionary.

export const PASSWORD_MIN_LENGTH = 10;
// argon2 accepts long inputs, but there is no reason to hash megabytes of text.
export const PASSWORD_MAX_LENGTH = 256;

export const usernameSchema = z
	.string()
	.trim()
	.toLowerCase()
	.regex(/^[a-z0-9._-]{3,32}$/, pl.validation.username);

export const displayNameSchema = z
	.string()
	.trim()
	.min(1, pl.validation.displayNameRequired)
	.max(64, pl.validation.displayNameTooLong);

export const passwordSchema = z
	.string()
	.min(PASSWORD_MIN_LENGTH, pl.validation.passwordTooShort)
	.max(PASSWORD_MAX_LENGTH, pl.validation.passwordTooLong);

export const profileFormSchema = z.object({ displayName: displayNameSchema });

export const changePasswordFormSchema = z
	.object({
		currentPassword: z
			.string()
			.min(1, pl.validation.passwordRequired)
			.max(PASSWORD_MAX_LENGTH, pl.validation.passwordTooLong),
		newPassword: passwordSchema,
		confirmPassword: z.string()
	})
	.refine((v) => v.newPassword === v.confirmPassword, {
		message: pl.validation.passwordsDiffer,
		path: ['confirmPassword']
	});

// ---- Catalog ----

export const WORK_TITLE_MAX = 300;
export const WORK_DESCRIPTION_MAX = 2000;
export const YEAR_MIN = -3000;
export const YEAR_MAX = 2100;

/** Optional text input: trimmed, empty string becomes null. */
const optionalText = (max: number, message: string) =>
	z
		.string()
		.trim()
		.max(max, message)
		.transform((v) => (v === '' ? null : v));

/** Core work fields as submitted by the work form (all values are strings). */
export const workFormSchema = z.object({
	categoryId: z.coerce
		.number({ message: pl.validation.categoryRequired })
		.int(pl.validation.categoryRequired)
		.positive(pl.validation.categoryRequired),
	title: z
		.string()
		.trim()
		.min(1, pl.validation.titleRequired)
		.max(WORK_TITLE_MAX, pl.validation.titleTooLong),
	originalTitle: optionalText(WORK_TITLE_MAX, pl.validation.titleTooLong),
	creator: optionalText(200, pl.validation.creatorTooLong),
	year: z
		.string()
		.trim()
		.transform((v, ctx) => {
			if (v === '') return null;
			const n = Number(v);
			if (!Number.isInteger(n) || n < YEAR_MIN || n > YEAR_MAX) {
				ctx.addIssue({ code: 'custom', message: pl.validation.yearInvalid });
				return z.NEVER;
			}
			return n;
		}),
	description: optionalText(WORK_DESCRIPTION_MAX, pl.validation.descriptionTooLong)
});

export type WorkFormData = z.infer<typeof workFormSchema>;

/** First validation message, for showing a single error next to a form. */
export function firstIssue(error: z.ZodError): string {
	return error.issues[0]?.message ?? pl.errors.generic;
}

// ---- Journal ----

/** Optional day date (`YYYY-MM-DD`, a real calendar day); empty string becomes null. */
export const optionalDaySchema = z
	.string()
	.trim()
	.transform((v, ctx) => {
		if (v === '') return null;
		if (!isDayDate(v)) {
			ctx.addIssue({ code: 'custom', message: pl.validation.dateInvalid });
			return z.NEVER;
		}
		return v;
	});

/** Optional rating 1-10 as submitted by a form; empty string becomes null. */
export const optionalRatingSchema = z
	.string()
	.trim()
	.transform((v, ctx) => {
		if (v === '') return null;
		const n = Number(v);
		if (!Number.isInteger(n) || n < RATING_MIN || n > RATING_MAX) {
			ctx.addIssue({ code: 'custom', message: pl.validation.ratingInvalid });
			return z.NEVER;
		}
		return n;
	});

export function isDayDate(value: string): boolean {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
	const date = new Date(`${value}T00:00:00Z`);
	return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export const engagementFormSchema = z.object({
	status: z.enum(ENGAGEMENT_STATUSES, { message: pl.validation.statusInvalid }),
	rating: optionalRatingSchema,
	startedOn: optionalDaySchema,
	finishedOn: optionalDaySchema,
	visibility: z.enum(VISIBILITIES, { message: pl.validation.visibilityInvalid })
});

export const entryFormSchema = z.object({
	entryDate: z.string().trim().refine(isDayDate, pl.validation.dateInvalid),
	kind: z.enum(ENTRY_KINDS, { message: pl.validation.kindInvalid }),
	bodyMd: z
		.string()
		.refine((v) => v.trim() !== '', pl.validation.entryBodyRequired)
		.refine((v) => v.length <= ENTRY_BODY_MAX, pl.validation.entryBodyTooLong(ENTRY_BODY_MAX)),
	ratingSnapshot: optionalRatingSchema,
	visibility: z.enum(VISIBILITIES, { message: pl.validation.visibilityInvalid })
});
