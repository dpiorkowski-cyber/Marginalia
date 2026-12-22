import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../db/client.ts';
import { createTestDb } from '../testing/db.ts';
import { seedBasics } from '../testing/fixtures.ts';
import { createEngagement, listMyInProgress, updateEngagement } from './engagements.ts';
import { createEntry, listMyRecentEntries, type EntryInput } from './journal.ts';
import { createWork, setWorkHidden } from './works.ts';

const TODAY = '2026-11-14';
const entry = (entryDate: string, bodyMd: string): EntryInput => ({
	entryDate,
	kind: 'note',
	bodyMd,
	ratingSnapshot: null,
	visibility: 'household'
});

describe('home page data', () => {
	let db: Db;
	let a: number;
	let b: number;
	let workId: number;

	beforeEach(() => {
		db = createTestDb();
		const ctx = seedBasics(db);
		a = ctx.admin.id;
		b = ctx.user.id;
		workId = createWork(db, a, {
			categoryId: ctx.category('books').id,
			title: 'Lalka',
			originalTitle: null,
			creator: null,
			year: 1890,
			description: null
		}).id;
	});

	afterEach(() => {
		db.$client.close();
	});

	it('lists only my in-progress engagements, most recently updated first', () => {
		const older = createEngagement(db, b, { workId, status: 'in_progress' }, TODAY);
		const newer = createEngagement(db, b, { workId, status: 'in_progress' }, TODAY);
		createEngagement(db, b, { workId, status: 'planned' }, TODAY);
		const done = createEngagement(db, b, { workId, status: 'in_progress' }, TODAY);
		updateEngagement(
			db,
			b,
			done.id,
			{
				status: 'completed',
				rating: null,
				startedOn: TODAY,
				finishedOn: TODAY,
				visibility: 'household'
			},
			[]
		);
		const shared = createEngagement(db, a, { workId, status: 'in_progress' }, TODAY);
		updateEngagement(
			db,
			a,
			shared.id,
			{
				status: 'in_progress',
				rating: null,
				startedOn: TODAY,
				finishedOn: null,
				visibility: 'household'
			},
			[]
		);
		updateEngagement(
			db,
			b,
			older.id,
			{
				status: 'in_progress',
				rating: null,
				startedOn: TODAY,
				finishedOn: null,
				visibility: 'private'
			},
			[],
			new Date('2099-01-01T00:00:00Z')
		);

		expect(listMyInProgress(db, b).map((e) => e.id)).toEqual([older.id, newer.id]);
		expect(listMyInProgress(db, a).map((e) => e.id)).toEqual([shared.id]);
	});

	it('marks hidden works in the in-progress list', () => {
		createEngagement(db, b, { workId, status: 'in_progress' }, TODAY);
		setWorkHidden(db, workId, true);
		expect(listMyInProgress(db, b)[0]?.work).toMatchObject({ title: 'Lalka', hidden: true });
	});

	it('lists my 10 latest entries, newest first, never household entries of others', () => {
		const mine = createEngagement(db, b, { workId, status: 'in_progress' }, TODAY).id;
		const theirs = createEngagement(db, a, { workId, status: 'in_progress' }, TODAY).id;
		for (let day = 1; day <= 12; day++) {
			createEntry(db, b, mine, entry(`2026-11-${String(day).padStart(2, '0')}`, `moje ${day}`));
		}
		createEntry(db, a, theirs, entry('2026-11-30', 'cudze'));

		const recent = listMyRecentEntries(db, b);
		expect(recent).toHaveLength(10);
		expect(recent[0]).toMatchObject({ bodyMd: 'moje 12', workTitle: 'Lalka', engagementId: mine });
		expect(recent.at(-1)?.bodyMd).toBe('moje 3');
		expect(recent.map((e) => e.bodyMd)).not.toContain('cudze');
		expect(listMyRecentEntries(db, a).map((e) => e.bodyMd)).toEqual(['cudze']);
	});
});
