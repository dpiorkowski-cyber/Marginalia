import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../db/client.ts';
import { createTestDb } from '../testing/db.ts';
import { seedBasics } from '../testing/fixtures.ts';
import { createEngagement, getMyEngagement, listMyEngagementsForWork } from './engagements.ts';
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
