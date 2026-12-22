import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../db/client.ts';
import { journalEntries, personalTags } from '../db/schema.ts';
import { createTestDb } from '../testing/db.ts';
import { seedBasics } from '../testing/fixtures.ts';
import {
	createEngagement,
	deleteEngagement,
	getMyEngagement,
	listMyEngagementsForWork,
	shareEngagement,
	updateEngagement
} from './engagements.ts';
import {
	linkPersonalTag,
	listEngagementTags,
	NotOwnerError,
	setEngagementTags
} from './personal-tags.ts';
import { createWork, setWorkHidden } from './works.ts';

const TODAY = '2026-11-14';

describe('engagements repository', () => {
	let db: Db;
	let ctx: ReturnType<typeof seedBasics>;
	let workId: number;

	beforeEach(() => {
		db = createTestDb();
		ctx = seedBasics(db);
		workId = createWork(db, ctx.user.id, {
			categoryId: ctx.category('books').id,
			title: 'Solaris',
			originalTitle: null,
			creator: 'Stanisław Lem',
			year: 1961,
			description: null
		}).id;
	});

	afterEach(() => {
		db.$client.close();
	});

	it('starts an in-progress engagement today, privately', () => {
		const engagement = createEngagement(db, ctx.user.id, { workId, status: 'in_progress' }, TODAY);
		expect(engagement).toMatchObject({
			userId: ctx.user.id,
			status: 'in_progress',
			startedOn: TODAY,
			finishedOn: null,
			visibility: 'private',
			rating: null
		});
	});

	it('sets only the finish date for completed or dropped and no dates for planned', () => {
		const done = createEngagement(db, ctx.user.id, { workId, status: 'completed' }, TODAY);
		expect(done).toMatchObject({ startedOn: null, finishedOn: TODAY });
		const planned = createEngagement(db, ctx.user.id, { workId, status: 'planned' }, TODAY);
		expect(planned).toMatchObject({ startedOn: null, finishedOn: null });
	});

	it('allows many engagements with one work and lists only the viewer’s own', () => {
		const first = createEngagement(db, ctx.user.id, { workId, status: 'completed' }, TODAY);
		const second = createEngagement(db, ctx.user.id, { workId, status: 'in_progress' }, TODAY);
		createEngagement(db, ctx.admin.id, { workId, status: 'planned' }, TODAY);

		const mine = listMyEngagementsForWork(db, ctx.user.id, workId);
		expect(mine.map((e) => e.id)).toEqual([second.id, first.id]);
		expect(listMyEngagementsForWork(db, ctx.admin.id, workId)).toHaveLength(1);
	});

	it('returns an engagement only to its owner', () => {
		const engagement = createEngagement(db, ctx.admin.id, { workId, status: 'planned' }, TODAY);
		expect(getMyEngagement(db, ctx.admin.id, engagement.id)?.work.title).toBe('Solaris');
		expect(getMyEngagement(db, ctx.user.id, engagement.id)).toBeUndefined();
	});

	it('still returns the owner’s engagement when the work is hidden', () => {
		const engagement = createEngagement(db, ctx.user.id, { workId, status: 'planned' }, TODAY);
		setWorkHidden(db, workId, true);
		expect(getMyEngagement(db, ctx.user.id, engagement.id)?.work.hidden).toBe(true);
	});
});

describe('editing engagements', () => {
	let db: Db;
	let ctx: ReturnType<typeof seedBasics>;
	let workId: number;

	const fields = {
		status: 'completed' as const,
		rating: 8,
		startedOn: '2026-11-01',
		finishedOn: '2026-11-10',
		visibility: 'household' as const
	};

	beforeEach(() => {
		db = createTestDb();
		ctx = seedBasics(db);
		workId = createWork(db, ctx.user.id, {
			categoryId: ctx.category('games').id,
			title: 'Hades',
			originalTitle: null,
			creator: null,
			year: 2020,
			description: null
		}).id;
	});

	afterEach(() => {
		db.$client.close();
	});

	it('updates fields and personal tags of the owner’s engagement', () => {
		const e = createEngagement(db, ctx.user.id, { workId, status: 'in_progress' }, TODAY);
		expect(updateEngagement(db, ctx.user.id, e.id, fields, ['do powtórki', 'z rodziną'])).toBe(
			true
		);
		expect(getMyEngagement(db, ctx.user.id, e.id)).toMatchObject(fields);
		expect(listEngagementTags(db, ctx.user.id, e.id).map((t) => t.name)).toEqual([
			'do powtórki',
			'z rodziną'
		]);

		updateEngagement(db, ctx.user.id, e.id, fields, ['z rodziną']);
		expect(listEngagementTags(db, ctx.user.id, e.id).map((t) => t.name)).toEqual(['z rodziną']);
		// Tags are reused, not duplicated.
		expect(db.select().from(personalTags).all()).toHaveLength(2);
	});

	it('does not let another user update, tag or delete the engagement', () => {
		const e = createEngagement(db, ctx.admin.id, { workId, status: 'in_progress' }, TODAY);
		expect(updateEngagement(db, ctx.user.id, e.id, fields, ['moje'])).toBe(false);
		expect(getMyEngagement(db, ctx.admin.id, e.id)?.status).toBe('in_progress');
		expect(() => setEngagementTags(db, ctx.user.id, e.id, ['moje'])).toThrow(NotOwnerError);
		expect(deleteEngagement(db, ctx.user.id, e.id)).toBe(false);
		expect(getMyEngagement(db, ctx.admin.id, e.id)).toBeDefined();
		expect(listEngagementTags(db, ctx.user.id, e.id)).toEqual([]);
	});

	it('shares only the owner’s engagement and leaves its other fields alone', () => {
		const e = createEngagement(db, ctx.user.id, { workId, status: 'in_progress' }, TODAY);
		const others = createEngagement(db, ctx.admin.id, { workId, status: 'planned' }, TODAY);

		expect(shareEngagement(db, ctx.user.id, e.id)).toBe(true);
		expect(getMyEngagement(db, ctx.user.id, e.id)).toMatchObject({
			visibility: 'household',
			status: 'in_progress',
			startedOn: TODAY
		});

		expect(shareEngagement(db, ctx.user.id, others.id)).toBe(false);
		expect(getMyEngagement(db, ctx.admin.id, others.id)?.visibility).toBe('private');
	});

	it('refuses to link a personal tag of another user', () => {
		const mine = createEngagement(db, ctx.admin.id, { workId, status: 'planned' }, TODAY);
		const theirs = createEngagement(db, ctx.user.id, { workId, status: 'planned' }, TODAY);
		setEngagementTags(db, ctx.user.id, theirs.id, ['cudzy']);
		const foreignTag = listEngagementTags(db, ctx.user.id, theirs.id)[0]!;

		expect(() => linkPersonalTag(db, ctx.admin.id, mine.id, foreignTag.id)).toThrow(NotOwnerError);
		expect(() => linkPersonalTag(db, ctx.user.id, mine.id, foreignTag.id)).toThrow(NotOwnerError);
		expect(listEngagementTags(db, ctx.admin.id, mine.id)).toEqual([]);
	});

	it('never lists personal tags to anyone but their owner', () => {
		const e = createEngagement(db, ctx.user.id, { workId, status: 'planned' }, TODAY);
		setEngagementTags(db, ctx.user.id, e.id, ['sekret']);
		expect(listEngagementTags(db, ctx.admin.id, e.id)).toEqual([]);
	});

	it('keeps personal tag names separate per user', () => {
		const a = createEngagement(db, ctx.admin.id, { workId, status: 'planned' }, TODAY);
		const b = createEngagement(db, ctx.user.id, { workId, status: 'planned' }, TODAY);
		setEngagementTags(db, ctx.admin.id, a.id, ['ulubione']);
		setEngagementTags(db, ctx.user.id, b.id, ['ulubione']);
		const tagA = listEngagementTags(db, ctx.admin.id, a.id)[0]!;
		const tagB = listEngagementTags(db, ctx.user.id, b.id)[0]!;
		expect(tagA.id).not.toBe(tagB.id);
	});

	it('deletes the owner’s engagement with its entries', () => {
		const e = createEngagement(db, ctx.user.id, { workId, status: 'in_progress' }, TODAY);
		db.insert(journalEntries)
			.values({
				engagementId: e.id,
				userId: ctx.user.id,
				entryDate: TODAY,
				kind: 'note',
				bodyMd: 'x'
			})
			.run();
		expect(deleteEngagement(db, ctx.user.id, e.id)).toBe(true);
		expect(getMyEngagement(db, ctx.user.id, e.id)).toBeUndefined();
		expect(db.select().from(journalEntries).all()).toEqual([]);
	});
});
