import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { plural } from '../../i18n/pl.ts';
import type { Db } from '../db/client.ts';
import { createTestDb } from '../testing/db.ts';
import { seedBasics } from '../testing/fixtures.ts';
import { listCatalogWorks, listMyEngagementsInCategory } from './browse.ts';
import { countMyEngagementsByCategory, getCategoryBySlug } from './categories.ts';
import { createEngagement, updateEngagement } from './engagements.ts';
import { createEntry } from './journal.ts';
import { createWork, setWorkHidden } from './works.ts';

describe('category view', () => {
	let db: Db;
	let ctx: ReturnType<typeof seedBasics>;
	let books: number;
	let films: number;
	const work = (categoryId: number, title: string) =>
		createWork(db, ctx.admin.id, {
			categoryId,
			title,
			originalTitle: null,
			creator: null,
			year: null,
			description: null
		}).id;

	beforeEach(() => {
		db = createTestDb();
		ctx = seedBasics(db);
		books = ctx.category('books').id;
		films = ctx.category('films').id;
	});

	afterEach(() => {
		db.$client.close();
	});

	it('counts only the viewer engagements per category, hidden works included', () => {
		const solaris = work(books, 'Solaris');
		const hidden = work(books, 'Ukryta');
		const alien = work(films, 'Obcy');
		createEngagement(db, ctx.user.id, { workId: solaris, status: 'completed' }, '2026-01-01');
		createEngagement(db, ctx.user.id, { workId: solaris, status: 'in_progress' }, '2026-02-01');
		createEngagement(db, ctx.user.id, { workId: hidden, status: 'planned' }, '2026-02-01');
		createEngagement(db, ctx.admin.id, { workId: alien, status: 'planned' }, '2026-02-01');
		setWorkHidden(db, hidden, true);

		const mine = countMyEngagementsByCategory(db, ctx.user.id);
		expect(mine.get(books)).toBe(3);
		expect(mine.get(films)).toBeUndefined();
		expect(countMyEngagementsByCategory(db, ctx.admin.id).get(films)).toBe(1);
	});

	it('lists only my engagements in the category, most recently active first', () => {
		const solaris = work(books, 'Solaris');
		const dune = work(books, 'Diuna');
		const hidden = work(books, 'Ukryta');
		const old = createEngagement(
			db,
			ctx.user.id,
			{ workId: solaris, status: 'in_progress' },
			'2026-01-05'
		);
		const recent = createEngagement(
			db,
			ctx.user.id,
			{ workId: dune, status: 'in_progress' },
			'2026-03-01'
		);
		const onHidden = createEngagement(
			db,
			ctx.user.id,
			{ workId: hidden, status: 'planned' },
			'2026-02-01'
		);
		setWorkHidden(db, hidden, true);
		createEngagement(db, ctx.admin.id, { workId: solaris, status: 'completed' }, '2026-04-01');
		// A newer entry makes the old engagement the most recent one.
		createEntry(db, ctx.user.id, old.id, {
			entryDate: '2026-05-10',
			kind: 'note',
			bodyMd: 'x',
			ratingSnapshot: null,
			visibility: 'private'
		});

		const rows = listMyEngagementsInCategory(db, ctx.user.id, books);
		// The planned engagement has no dates, so its creation day (now) counts as its activity.
		expect(rows.map((r) => r.id)).toEqual([onHidden.id, old.id, recent.id]);
		expect(rows[1]).toMatchObject({ lastActivity: '2026-05-10', work: { title: 'Solaris' } });
		expect(rows[2]).toMatchObject({ lastActivity: '2026-03-01', work: { title: 'Diuna' } });
		expect(rows[0].work.hidden).toBe(true);
		expect(listMyEngagementsInCategory(db, ctx.user.id, films)).toEqual([]);
	});

	it('lists visible catalog works by Polish title order with only my status', () => {
		const zolw = work(books, 'Żółw');
		const zamek = work(books, 'Zamek');
		const lalka = work(books, 'Łabędź');
		const hidden = work(books, 'Ukryta');
		setWorkHidden(db, hidden, true);
		const mine = createEngagement(
			db,
			ctx.user.id,
			{ workId: zamek, status: 'planned' },
			'2026-01-01'
		);
		updateEngagement(
			db,
			ctx.user.id,
			mine.id,
			{
				status: 'completed',
				rating: 8,
				startedOn: null,
				finishedOn: '2026-02-01',
				visibility: 'private'
			},
			[]
		);
		createEngagement(db, ctx.admin.id, { workId: zolw, status: 'dropped' }, '2026-01-01');

		const rows = listCatalogWorks(db, ctx.user.id, books);
		expect(rows.map((r) => r.title)).toEqual(['Łabędź', 'Zamek', 'Żółw']);
		expect(rows.find((r) => r.id === zamek)?.myStatus).toBe('completed');
		expect(rows.find((r) => r.id === zolw)?.myStatus).toBeNull();
		expect(rows.find((r) => r.id === lalka)?.myStatus).toBeNull();
	});

	it('finds categories by slug', () => {
		expect(getCategoryBySlug(db, 'books')?.id).toBe(books);
		expect(getCategoryBySlug(db, 'nope')).toBeUndefined();
	});
});

describe('plural', () => {
	it('picks the Polish plural form', () => {
		const form = (n: number) => plural(n, 'one', 'few', 'many');
		expect([0, 1, 2, 4, 5, 12, 14, 21, 22, 25, 112, 122].map(form)).toEqual([
			'many',
			'one',
			'few',
			'few',
			'many',
			'many',
			'many',
			'many',
			'few',
			'many',
			'many',
			'few'
		]);
	});
});
