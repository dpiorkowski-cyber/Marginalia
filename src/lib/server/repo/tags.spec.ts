import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../db/client.ts';
import { tags, workTags } from '../db/schema.ts';
import { createTestDb } from '../testing/db.ts';
import { seedBasics } from '../testing/fixtures.ts';
import { addTagsToWork, listWorkTags, removeTagFromWork, suggestTags } from './tags.ts';
import { createWork } from './works.ts';

describe('tags repository', () => {
	let db: Db;
	let ctx: ReturnType<typeof seedBasics>;
	let workId: number;

	beforeEach(() => {
		db = createTestDb();
		ctx = seedBasics(db);
		workId = createWork(db, ctx.user.id, {
			categoryId: ctx.category('films').id,
			title: 'Obcy',
			originalTitle: null,
			creator: null,
			year: 1979,
			description: null
		}).id;
	});

	afterEach(() => {
		db.$client.close();
	});

	it('attaches existing seed tags and creates new ones without a group', () => {
		addTagsToWork(db, workId, ctx.user.id, ['horror', 'klimatyczne']);
		expect(listWorkTags(db, workId)).toEqual([
			{ id: expect.any(Number), name: 'horror', tagGroup: 'genre' },
			{ id: expect.any(Number), name: 'klimatyczne', tagGroup: null }
		]);
		expect(db.select().from(tags).all()).toHaveLength(19);
	});

	it('ignores tags that are already attached and records who added them', () => {
		addTagsToWork(db, workId, ctx.user.id, ['horror']);
		addTagsToWork(db, workId, ctx.admin.id, ['horror']);
		const rows = db.select().from(workTags).all();
		expect(rows).toHaveLength(1);
		expect(rows[0].addedBy).toBe(ctx.user.id);
	});

	it('removes a tag from a work but keeps the tag itself', () => {
		addTagsToWork(db, workId, ctx.user.id, ['horror']);
		const [tag] = listWorkTags(db, workId);
		expect(removeTagFromWork(db, workId, tag.id)).toBe(true);
		expect(removeTagFromWork(db, workId, tag.id)).toBe(false);
		expect(listWorkTags(db, workId)).toEqual([]);
		expect(db.select().from(tags).all()).toHaveLength(18);
	});

	it('suggests tags ignoring diacritics, prefix matches first', () => {
		addTagsToWork(db, workId, ctx.user.id, ['mroczny kryminał']);
		expect(suggestTags(db, 'krymi')).toEqual(['kryminał', 'mroczny kryminał']);
		expect(suggestTags(db, '')).toEqual([]);
	});
});
