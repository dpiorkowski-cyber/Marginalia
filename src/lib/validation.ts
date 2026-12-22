import { z } from 'zod';
import type { Messages } from './i18n/types.ts';
import {
	ENGAGEMENT_STATUSES,
	ENTRY_BODY_MAX,
	ENTRY_KINDS,
	RATING_MAX,
	RATING_MIN,
	VISIBILITIES
} from './journal.ts';

// Shared validation schemas (server actions and CLI). Messages come from the dictionary of the
// active language: `formSchemas(t)` builds them once per dictionary.

export const PASSWORD_MIN_LENGTH = 10;
// argon2 accepts long inputs, but there is no reason to hash megabytes of text.
export const PASSWORD_MAX_LENGTH = 256;

export const WORK_TITLE_MAX = 300;
export const WORK_DESCRIPTION_MAX = 2000;
export const YEAR_MIN = -3000;
export const YEAR_MAX = 2100;

export function isDayDate(value: string): boolean {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
	const date = new Date(`${value}T00:00:00Z`);
	return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** Optional text input: trimmed, empty string becomes null. */
const optionalText = (max: number, message: string) =>
	z
		.string()
		.trim()
		.max(max, message)
		.transform((v) => (v === '' ? null : v));

function buildSchemas(t: Messages) {
	const msg = t.validation;

	const usernameSchema = z
		.string()
		.trim()
		.toLowerCase()
		.regex(/^[a-z0-9._-]{3,32}$/, msg.username);

	const displayNameSchema = z
		.string()
		.trim()
		.min(1, msg.displayNameRequired)
		.max(64, msg.displayNameTooLong);

	const passwordSchema = z
		.string()
		.min(PASSWORD_MIN_LENGTH, msg.passwordTooShort)
		.max(PASSWORD_MAX_LENGTH, msg.passwordTooLong);

	const profileFormSchema = z.object({ displayName: displayNameSchema });

	const changePasswordFormSchema = z
		.object({
			currentPassword: z
				.string()
				.min(1, msg.passwordRequired)
				.max(PASSWORD_MAX_LENGTH, msg.passwordTooLong),
			newPassword: passwordSchema,
			confirmPassword: z.string()
		})
		.refine((v) => v.newPassword === v.confirmPassword, {
			message: msg.passwordsDiffer,
			path: ['confirmPassword']
		});

	// Catalog

	/** Core work fields as submitted by the work form (all values are strings). */
	const workFormSchema = z.object({
		categoryId: z.coerce
			.number({ message: msg.categoryRequired })
			.int(msg.categoryRequired)
			.positive(msg.categoryRequired),
		title: z.string().trim().min(1, msg.titleRequired).max(WORK_TITLE_MAX, msg.titleTooLong),
		originalTitle: optionalText(WORK_TITLE_MAX, msg.titleTooLong),
		creator: optionalText(200, msg.creatorTooLong),
		year: z
			.string()
			.trim()
			.transform((v, ctx) => {
				if (v === '') return null;
				const n = Number(v);
				if (!Number.isInteger(n) || n < YEAR_MIN || n > YEAR_MAX) {
					ctx.addIssue({ code: 'custom', message: msg.yearInvalid });
					return z.NEVER;
				}
				return n;
			}),
		description: optionalText(WORK_DESCRIPTION_MAX, msg.descriptionTooLong)
	});

	// Journal
	/** Optional day date (`YYYY-MM-DD`, a real calendar day); empty string becomes null. */
	const optionalDaySchema = z
		.string()
		.trim()
		.transform((v, ctx) => {
			if (v === '') return null;
			if (!isDayDate(v)) {
				ctx.addIssue({ code: 'custom', message: msg.dateInvalid });
				return z.NEVER;
			}
			return v;
		});

	/** Optional rating 1-10 as submitted by a form; empty string becomes null. */
	const optionalRatingSchema = z
		.string()
		.trim()
		.transform((v, ctx) => {
			if (v === '') return null;
			const n = Number(v);
			if (!Number.isInteger(n) || n < RATING_MIN || n > RATING_MAX) {
				ctx.addIssue({ code: 'custom', message: msg.ratingInvalid });
				return z.NEVER;
			}
			return n;
		});

	const engagementFormSchema = z.object({
		status: z.enum(ENGAGEMENT_STATUSES, { message: msg.statusInvalid }),
		rating: optionalRatingSchema,
		startedOn: optionalDaySchema,
		finishedOn: optionalDaySchema,
		visibility: z.enum(VISIBILITIES, { message: msg.visibilityInvalid })
	});

	const entryFormSchema = z.object({
		entryDate: z.string().trim().refine(isDayDate, msg.dateInvalid),
		kind: z.enum(ENTRY_KINDS, { message: msg.kindInvalid }),
		bodyMd: z
			.string()
			.refine((v) => v.trim() !== '', msg.entryBodyRequired)
			.refine((v) => v.length <= ENTRY_BODY_MAX, msg.entryBodyTooLong(ENTRY_BODY_MAX)),
		ratingSnapshot: optionalRatingSchema,
		visibility: z.enum(VISIBILITIES, { message: msg.visibilityInvalid })
	});

	return {
		username: usernameSchema,
		displayName: displayNameSchema,
		password: passwordSchema,
		profileForm: profileFormSchema,
		changePasswordForm: changePasswordFormSchema,
		workForm: workFormSchema,
		optionalDay: optionalDaySchema,
		optionalRating: optionalRatingSchema,
		engagementForm: engagementFormSchema,
		entryForm: entryFormSchema
	};
}

export type FormSchemas = ReturnType<typeof buildSchemas>;
export type WorkFormData = z.infer<FormSchemas['workForm']>;

const cache = new Map<Messages, FormSchemas>();

/** Validation schemas with messages in the language of `t`. */
export function formSchemas(t: Messages): FormSchemas {
	let schemas = cache.get(t);
	if (!schemas) {
		schemas = buildSchemas(t);
		cache.set(t, schemas);
	}
	return schemas;
}

/** First validation message, for showing a single error next to a form. */
export function firstIssue(error: z.ZodError, t: Messages): string {
	return error.issues[0]?.message ?? t.errors.generic;
}
