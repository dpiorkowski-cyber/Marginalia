import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../db/client.ts';
import { workRevisions } from '../db/schema.ts';
import { createTestDb } from '../testing/db.ts';
import { seedBasics } from '../testing/fixtures.ts';
import {
	createWork,
	diffWork,
	getWorkDetails,
	listRevisions,
	updateWork,
	type NewWork
} from './works.ts';

const version = (overrides: Partial<NewWork> = {}): Required<NewWork> => ({
	categoryId: 1,
	title: 'Diuna',
	originalTitle: 'Dune',
	creator: 'Frank Herbert',
	year: 1965,
	description: null,
	extra: { pages: 600 },
	...overrides
});

describe('diffWork', () => {
	it('returns nothing for identical versions', () => {
		expect(diffWork(version(), version())).toEqual({});
	});

	it('reports changed core fields with from/to', () => {
		expect(diffWork(version(), version({ title: 'Diuna (wyd. 2)', year: null }))).toEqual({
			title: { from: 'Diuna', to: 'Diuna (wyd. 2)' },
			year: { from: 1965, to: null }
		});
	});

	it('reports category fields as extra.<key>, including added and removed values', () => {
		const before = version({ extra: { pages: 600, publisher: 'Rebis' } });
		const after = version({ extra: { pages: 612, platform: 'Kindle' } });
		expect(diffWork(before, after)).toEqual({
			'extra.pages': { from: 600, to: 612 },
			'extra.platform': { from: null, to: 'Kindle' },
			'extra.publisher': { from: 'Rebis', to: null }
		});
	});
});

describe('updateWork', () => {
	let db: Db;
	let ctx: ReturnType<typeof seedBasics>;

	beforeEach(() => {
		db = createTestDb();
		ctx = seedBasics(db);
	});

	afterEach(() => {
		db.$client.close();
	});

	function createBook() {
		const books = ctx.category('books');
		return createWork(db, ctx.admin.id, version({ categoryId: books.id }));
	}

	it('saves the change and records who changed what and when', () => {
		const work = createBook();
		const now = new Date('2026-11-13T10:00:00.000Z');
		const changed = updateWork(
			db,
			ctx.user.id,
			work.id,
			version({ categoryId: work.categoryId, creator: 'F. Herbert' }),
			now
		);

		expect(changed).toBe(true);
		expect(getWorkDetails(db, work.id)).toMatchObject({
			creator: 'F. Herbert',
			updatedAt: '2026-11-13T10:00:00.000Z'
		});
		expect(listRevisions(db, work.id)).toEqual([
			{
				id: expect.any(Number),
				changedAt: '2026-11-13T10:00:00.000Z',
				userName: 'Bob',
				changes: { creator: { from: 'Frank Herbert', to: 'F. Herbert' } }
			}
		]);
	});

	it('does not create a revision when nothing changed', () => {
		const work = createBook();
		expect(updateWork(db, ctx.user.id, work.id, version({ categoryId: work.categoryId }))).toBe(
			false
		);
		expect(db.select().from(workRevisions).all()).toHaveLength(0);
	});

	it('records a category change together with dropped category fields', () => {
		const work = createBook();
		const films = ctx.category('films');
		updateWork(
			db,
			ctx.user.id,
			work.id,
			version({ categoryId: films.id, extra: { director: 'Denis Villeneuve' } })
		);
		const [revision] = listRevisions(db, work.id);
		expect(revision.changes).toEqual({
			categoryId: { from: work.categoryId, to: films.id },
			'extra.director': { from: null, to: 'Denis Villeneuve' },
			'extra.pages': { from: 600, to: null }
		});
		expect(getWorkDetails(db, work.id)?.extra).toEqual({ director: 'Denis Villeneuve' });
	});

	it('lists revisions newest first', () => {
		const work = createBook();
		updateWork(
			db,
			ctx.user.id,
			work.id,
			version({ categoryId: work.categoryId, year: 1966 }),
			new Date('2026-01-01T00:00:00Z')
		);
		updateWork(
			db,
			ctx.admin.id,
			work.id,
			version({ categoryId: work.categoryId, year: 1967 }),
			new Date('2026-02-01T00:00:00Z')
		);
		expect(listRevisions(db, work.id).map((r) => r.userName)).toEqual(['Ala', 'Bob']);
	});
});
