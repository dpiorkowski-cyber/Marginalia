import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../db/client.ts';
import { createTestDb } from '../testing/db.ts';
import { seedBasics } from '../testing/fixtures.ts';
import { createEngagement } from './engagements.ts';
import {
	createEntry,
	deleteEntry,
	effectiveVisibility,
	getMyEntry,
	listEntriesForMyEngagement,
	updateEntry,
	type EntryInput
} from './journal.ts';
import { createWork } from './works.ts';

const TODAY = '2026-11-14';
const entry = (overrides: Partial<EntryInput> = {}): EntryInput => ({
	entryDate: TODAY,
	kind: 'note',
	bodyMd: 'Notatka',
	ratingSnapshot: null,
	visibility: 'private',
	...overrides
});

describe('journal repository', () => {
	let db: Db;
	let ctx: ReturnType<typeof seedBasics>;
	let mine: number;
	let theirs: number;

	beforeEach(() => {
		db = createTestDb();
		ctx = seedBasics(db);
		const workId = createWork(db, ctx.user.id, {
			categoryId: ctx.category('films').id,
			title: 'Stalker',
			originalTitle: null,
			creator: null,
			year: 1979,
			description: null
		}).id;
		mine = createEngagement(db, ctx.user.id, { workId, status: 'in_progress' }, TODAY).id;
		theirs = createEngagement(db, ctx.admin.id, { workId, status: 'in_progress' }, TODAY).id;
	});

	afterEach(() => {
		db.$client.close();
	});

	it('adds entries to the viewer’s own engagement and lists them chronologically', () => {
		const later = createEntry(db, ctx.user.id, mine, entry({ entryDate: '2026-11-14' }))!;
		const earlier = createEntry(db, ctx.user.id, mine, entry({ entryDate: '2026-11-02' }))!;
		const sameDay = createEntry(db, ctx.user.id, mine, entry({ entryDate: '2026-11-14' }))!;
		expect(later.userId).toBe(ctx.user.id);
		expect(listEntriesForMyEngagement(db, ctx.user.id, mine).map((e) => e.id)).toEqual([
			earlier.id,
			later.id,
			sameDay.id
		]);
	});

	it('refuses to add an entry to someone else’s engagement', () => {
		expect(createEntry(db, ctx.user.id, theirs, entry())).toBeUndefined();
		expect(listEntriesForMyEngagement(db, ctx.admin.id, theirs)).toEqual([]);
	});

	it('never lists another user’s entries, even household ones', () => {
		createEntry(db, ctx.admin.id, theirs, entry({ visibility: 'household' }));
		expect(listEntriesForMyEngagement(db, ctx.user.id, theirs)).toEqual([]);
	});

	it('lets only the owner read, update and delete an entry', () => {
		const e = createEntry(db, ctx.admin.id, theirs, entry({ bodyMd: 'oryginał' }))!;
		expect(getMyEntry(db, ctx.user.id, e.id)).toBeUndefined();
		expect(updateEntry(db, ctx.user.id, e.id, entry({ bodyMd: 'podmiana' }))).toBe(false);
		expect(deleteEntry(db, ctx.user.id, e.id)).toBeUndefined();
		expect(getMyEntry(db, ctx.admin.id, e.id)?.bodyMd).toBe('oryginał');

		expect(updateEntry(db, ctx.admin.id, e.id, entry({ bodyMd: 'nowe', kind: 'quote' }))).toBe(
			true
		);
		expect(getMyEntry(db, ctx.admin.id, e.id)).toMatchObject({ bodyMd: 'nowe', kind: 'quote' });
		expect(deleteEntry(db, ctx.admin.id, e.id)).toBe(theirs);
		expect(getMyEntry(db, ctx.admin.id, e.id)).toBeUndefined();
	});

	it('reports the engagement visibility with the entry', () => {
		const e = createEntry(db, ctx.user.id, mine, entry({ visibility: 'household' }))!;
		expect(getMyEntry(db, ctx.user.id, e.id)).toMatchObject({
			visibility: 'household',
			engagementVisibility: 'private',
			workTitle: 'Stalker'
		});
	});
});

describe('effectiveVisibility', () => {
	it('is household only when both entry and engagement are household', () => {
		expect(effectiveVisibility('household', 'household')).toBe('household');
		expect(effectiveVisibility('household', 'private')).toBe('private');
		expect(effectiveVisibility('private', 'household')).toBe('private');
		expect(effectiveVisibility('private', 'private')).toBe('private');
	});
});
