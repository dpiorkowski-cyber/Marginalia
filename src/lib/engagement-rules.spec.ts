import { describe, expect, it } from 'vitest';
import { resolveEngagementFields, type EngagementFields } from './engagement-rules.ts';
import { pl } from './i18n/pl.ts';
import { formSchemas, isDayDate } from './validation.ts';

const { engagementForm: engagementFormSchema, entryForm: entryFormSchema } = formSchemas(pl);

const TODAY = '2026-11-14';
const base: EngagementFields = {
	status: 'in_progress',
	rating: null,
	startedOn: '2026-11-01',
	finishedOn: null,
	visibility: 'private'
};

describe('resolveEngagementFields', () => {
	it('fills today as the end date of a completed or dropped engagement', () => {
		for (const status of ['completed', 'dropped'] as const) {
			const result = resolveEngagementFields({ ...base, status }, TODAY, pl);
			expect(result).toEqual({ ok: true, data: { ...base, status, finishedOn: TODAY } });
		}
	});

	it('keeps an explicit end date', () => {
		const result = resolveEngagementFields(
			{ ...base, status: 'completed', finishedOn: '2026-11-05' },
			TODAY,
			pl
		);
		expect(result.ok && result.data.finishedOn).toBe('2026-11-05');
	});

	it('clears the end date of planned or in-progress engagements', () => {
		for (const status of ['planned', 'in_progress'] as const) {
			expect(resolveEngagementFields({ ...base, status, finishedOn: TODAY }, TODAY, pl)).toEqual({
				ok: true,
				data: { ...base, status, finishedOn: null }
			});
		}
	});

	it('does not reject a stale end date before the start when the date is cleared', () => {
		const result = resolveEngagementFields(
			{ ...base, status: 'in_progress', finishedOn: '2026-10-01' },
			TODAY,
			pl
		);
		expect(result).toEqual({ ok: true, data: { ...base, finishedOn: null } });
	});

	it('rejects an end before the start, also when the end is filled automatically', () => {
		expect(
			resolveEngagementFields({ ...base, status: 'completed', finishedOn: '2026-10-31' }, TODAY, pl)
		).toEqual({ ok: false, message: pl.validation.finishedBeforeStarted });
		expect(
			resolveEngagementFields({ ...base, status: 'completed', startedOn: '2026-12-01' }, TODAY, pl)
				.ok
		).toBe(false);
		expect(
			resolveEngagementFields({ ...base, status: 'completed', finishedOn: '2026-11-01' }, TODAY, pl)
				.ok
		).toBe(true);
	});
});

describe('engagementFormSchema', () => {
	const form = {
		status: 'completed',
		rating: '',
		startedOn: '',
		finishedOn: '',
		visibility: 'household'
	};

	it('turns empty optional fields into null', () => {
		expect(engagementFormSchema.parse(form)).toEqual({
			status: 'completed',
			rating: null,
			startedOn: null,
			finishedOn: null,
			visibility: 'household'
		});
	});

	it('accepts ratings 1-10 and rejects anything else', () => {
		expect(engagementFormSchema.parse({ ...form, rating: '10' }).rating).toBe(10);
		for (const rating of ['0', '11', '7.5', 'abc', '-1']) {
			expect(engagementFormSchema.safeParse({ ...form, rating }).success, rating).toBe(false);
		}
	});

	it('rejects unknown status, visibility and malformed dates', () => {
		expect(engagementFormSchema.safeParse({ ...form, status: 'paused' }).success).toBe(false);
		expect(engagementFormSchema.safeParse({ ...form, visibility: 'public' }).success).toBe(false);
		expect(engagementFormSchema.safeParse({ ...form, startedOn: '2026-02-30' }).success).toBe(
			false
		);
		expect(engagementFormSchema.safeParse({ ...form, startedOn: '14.11.2026' }).success).toBe(
			false
		);
	});
});

describe('isDayDate', () => {
	it('accepts real calendar days only', () => {
		expect(isDayDate('2028-02-29')).toBe(true);
		expect(isDayDate('2026-02-29')).toBe(false);
		expect(isDayDate('2026-13-01')).toBe(false);
		expect(isDayDate('2026-1-01')).toBe(false);
	});
});

describe('entryFormSchema', () => {
	const form = {
		entryDate: '2026-11-14',
		kind: 'liked',
		bodyMd: 'Dobre',
		ratingSnapshot: '',
		visibility: 'private'
	};

	it('accepts a valid entry and keeps the body as written', () => {
		expect(entryFormSchema.parse({ ...form, bodyMd: '  **a**\n' })).toEqual({
			...form,
			bodyMd: '  **a**\n',
			ratingSnapshot: null
		});
	});

	it('requires a date, a known kind and a non-empty body up to 20 000 characters', () => {
		expect(entryFormSchema.safeParse({ ...form, entryDate: '' }).success).toBe(false);
		expect(entryFormSchema.safeParse({ ...form, kind: 'rant' }).success).toBe(false);
		expect(entryFormSchema.safeParse({ ...form, bodyMd: '   ' }).success).toBe(false);
		expect(entryFormSchema.safeParse({ ...form, bodyMd: 'x'.repeat(20_000) }).success).toBe(true);
		expect(entryFormSchema.safeParse({ ...form, bodyMd: 'x'.repeat(20_001) }).success).toBe(false);
		expect(entryFormSchema.safeParse({ ...form, ratingSnapshot: '11' }).success).toBe(false);
	});
});
