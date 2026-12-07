import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { EngagementStatus, Visibility } from '../../journal.ts';
import type { Db } from '../db/client.ts';
import { createTestDb } from '../testing/db.ts';
import { seedBasics } from '../testing/fixtures.ts';
import { createEngagement, updateEngagement } from './engagements.ts';
import { createEntry } from './journal.ts';
import { EXCERPT_LENGTH, getTimelinePage, parseMonth } from './timeline.ts';
import { createWork, setWorkHidden } from './works.ts';

describe('timeline', () => {
	let db: Db;
	let ctx: ReturnType<typeof seedBasics>;
	let me: number;
	let other: number;

	const work = (title: string) =>
		createWork(db, ctx.admin.id, {
			categoryId: ctx.category('books').id,
			title,
			originalTitle: null,
			creator: null,
			year: null,
			description: null
		}).id;

	const engage = (
		userId: number,
		workId: number,
		status: EngagementStatus,
		startedOn: string | null,
		finishedOn: string | null = null,
		visibility: Visibility = 'private'
	) => {
		const id = createEngagement(db, userId, { workId, status }, '2026-01-01').id;
		updateEngagement(
			db,
			userId,
			id,
			{ status, rating: null, startedOn, finishedOn, visibility },
			[]
		);
		return id;
	};

	const note = (userId: number, engagementId: number, entryDate: string, bodyMd = 'Notatka') =>
		createEntry(db, userId, engagementId, {
			entryDate,
			kind: 'thought',
			bodyMd,
			ratingSnapshot: null,
			visibility: 'household'
		})!.id;

	const summary = (viewer: number, before: string | null = null, perPage?: number) =>
		getTimelinePage(db, viewer, before, perPage).months.map(
			(m) => `${m.month}: ${m.events.map((e) => `${e.day} ${e.type} ${e.work.title}`).join('; ')}`
		);

	beforeEach(() => {
		db = createTestDb();
		ctx = seedBasics(db);
		me = ctx.user.id;
		other = ctx.admin.id;
	});

	afterEach(() => {
		db.$client.close();
	});

	it('groups my starts, finishes and entries by month, newest first', () => {
		const lalka = engage(me, work('Lalka'), 'completed', '2026-01-05', '2026-03-02');
		engage(me, work('Diuna'), 'dropped', '2026-02-10', '2026-02-20');
		engage(me, work('Plan'), 'planned', null);
		note(me, lalka, '2026-02-14');

		expect(summary(me)).toEqual([
			'2026-03: 2026-03-02 completed Lalka',
			'2026-02: 2026-02-20 dropped Diuna; 2026-02-14 entry Lalka; 2026-02-10 started Diuna',
			'2026-01: 2026-01-05 started Lalka'
		]);
	});

	it('orders a finish before an entry and a start on the same day', () => {
		const id = engage(me, work('Krótka'), 'completed', '2026-05-01', '2026-05-01');
		note(me, id, '2026-05-01');
		expect(summary(me)).toEqual([
			'2026-05: 2026-05-01 completed Krótka; 2026-05-01 entry Krótka; 2026-05-01 started Krótka'
		]);
	});

	it('pages by months with activity, skipping empty months', () => {
		const id = engage(me, work('Długa'), 'in_progress', '2025-01-15');
		for (const day of ['2025-03-01', '2025-06-01', '2025-07-01', '2025-12-01']) note(me, id, day);

		const first = getTimelinePage(db, me, null, 3);
		expect(first.months.map((m) => m.month)).toEqual(['2025-12', '2025-07', '2025-06']);
		expect(first.olderBefore).toBe('2025-06');

		const second = getTimelinePage(db, me, first.olderBefore, 3);
		expect(second.months.map((m) => m.month)).toEqual(['2025-03', '2025-01']);
		expect(second.olderBefore).toBeNull();

		expect(getTimelinePage(db, me, '2025-01', 3)).toEqual({ months: [], olderBefore: null });
	});

	it('shows only my own activity, never other users’ (even household)', () => {
		const shared = work('Wspólna');
		engage(me, shared, 'in_progress', '2026-04-01');
		const theirs = engage(other, shared, 'completed', '2026-04-02', '2026-04-03', 'household');
		note(other, theirs, '2026-04-04');
		engage(other, work('Tylko ich'), 'in_progress', '2026-06-01');

		expect(summary(me)).toEqual(['2026-04: 2026-04-01 started Wspólna']);
		expect(getTimelinePage(db, ctx.user.id + 100).months).toEqual([]);
	});

	it('includes entries with a plain-text excerpt and marks hidden works', () => {
		const workId = work('Ukryta');
		const id = engage(me, workId, 'in_progress', null);
		note(me, id, '2026-07-01', `**Ważne:** ${'x'.repeat(300)}`);
		setWorkHidden(db, workId, true);

		const [event] = getTimelinePage(db, me).months[0].events;
		expect(event.work.hidden).toBe(true);
		expect(event.entry?.kind).toBe('thought');
		expect(event.entry?.excerpt.startsWith('Ważne: xxx')).toBe(true);
		expect(Array.from(event.entry?.excerpt ?? '')).toHaveLength(EXCERPT_LENGTH + 1);
	});

	it('accepts only valid months in the page parameter', () => {
		expect(parseMonth('2026-12')).toBe('2026-12');
		for (const bad of [null, '', '2026-13', '2026-00', '2026-1', "2026-01' or 1=1", '26-01']) {
			expect(parseMonth(bad)).toBeNull();
		}
	});
});
