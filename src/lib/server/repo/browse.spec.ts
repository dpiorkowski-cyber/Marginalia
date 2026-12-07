import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { plural } from '../../i18n/pl.ts';
import type { EngagementStatus } from '../../journal.ts';
import type { Db } from '../db/client.ts';
import { createTestDb } from '../testing/db.ts';
import { seedBasics } from '../testing/fixtures.ts';
import {
	listCatalogWorks,
	listMyEngagements,
	type CatalogFilters,
	type MyFilters
} from './browse.ts';
import {
	countCatalogWorksByCategory,
	countMyEngagementsByCategory,
	getCategoryBySlug
} from './categories.ts';
import { createEngagement, updateEngagement } from './engagements.ts';
import { createEntry } from './journal.ts';
import { addTagsToWork } from './tags.ts';
import { createWork, setWorkHidden } from './works.ts';

const byTitle: CatalogFilters = { tags: [], myStatus: null, sort: 'title' };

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

		const rows = listMyEngagements(db, ctx.user.id, books);
		// The planned engagement has no dates, so its creation day (now) counts as its activity.
		expect(rows.map((r) => r.id)).toEqual([onHidden.id, old.id, recent.id]);
		expect(rows[1]).toMatchObject({ lastActivity: '2026-05-10', work: { title: 'Solaris' } });
		expect(rows[2]).toMatchObject({ lastActivity: '2026-03-01', work: { title: 'Diuna' } });
		expect(rows[0].work.hidden).toBe(true);
		expect(listMyEngagements(db, ctx.user.id, films)).toEqual([]);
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

		const rows = listCatalogWorks(db, ctx.user.id, books, byTitle);
		expect(rows.map((r) => r.title)).toEqual(['Łabędź', 'Zamek', 'Żółw']);
		expect(rows.find((r) => r.id === zamek)?.myStatus).toBe('completed');
		expect(rows.find((r) => r.id === zolw)?.myStatus).toBeNull();
		expect(rows.find((r) => r.id === lalka)?.myStatus).toBeNull();
	});

	it('lists every category on the "all" tab, with category names', () => {
		const solaris = work(books, 'Solaris');
		const alien = work(films, 'Obcy');
		const hidden = work(films, 'Ukryty');
		setWorkHidden(db, hidden, true);
		createEngagement(db, ctx.user.id, { workId: solaris, status: 'planned' }, '2026-01-01');
		createEngagement(db, ctx.user.id, { workId: alien, status: 'planned' }, '2026-01-01');
		createEngagement(db, ctx.admin.id, { workId: alien, status: 'completed' }, '2026-01-01');

		const mine = listMyEngagements(db, ctx.user.id, null);
		expect(mine.map((r) => r.work.categoryName).sort()).toEqual(['Filmy', 'Książki']);
		expect(listMyEngagements(db, ctx.admin.id, null)).toHaveLength(1);

		const catalog = listCatalogWorks(db, ctx.user.id, null, byTitle);
		expect(catalog.map((r) => [r.title, r.categoryName])).toEqual([
			['Obcy', 'Filmy'],
			['Solaris', 'Książki']
		]);
	});

	it('counts visible catalog works per category', () => {
		work(books, 'A');
		work(books, 'B');
		const hidden = work(films, 'C');
		setWorkHidden(db, hidden, true);
		const counts = countCatalogWorksByCategory(db);
		expect(counts.get(books)).toBe(2);
		expect(counts.get(films)).toBeUndefined();
	});

	it('finds categories by slug', () => {
		expect(getCategoryBySlug(db, 'books')?.id).toBe(books);
		expect(getCategoryBySlug(db, 'nope')).toBeUndefined();
	});
});

describe('category view filters', () => {
	let db: Db;
	let ctx: ReturnType<typeof seedBasics>;
	let books: number;
	const ids: Record<string, number> = {};

	/** Creates a book with tags and a finished-or-not engagement of bob. */
	function book(
		title: string,
		tags: string[],
		fields: { status: EngagementStatus; rating: number | null; finishedOn: string | null }
	) {
		const workId = createWork(db, ctx.admin.id, {
			categoryId: books,
			title,
			originalTitle: null,
			creator: null,
			year: null,
			description: null
		}).id;
		addTagsToWork(db, workId, ctx.admin.id, tags);
		const engagement = createEngagement(
			db,
			ctx.user.id,
			{ workId, status: 'planned' },
			'2020-01-01'
		);
		updateEngagement(
			db,
			ctx.user.id,
			engagement.id,
			{ ...fields, startedOn: '2020-01-01', visibility: 'private' },
			[]
		);
		ids[title] = engagement.id;
		return workId;
	}

	const titles = (filters: Partial<MyFilters>) =>
		listMyEngagements(db, ctx.user.id, books, {
			statuses: [],
			tags: [],
			ratingMin: null,
			ratingMax: null,
			year: null,
			sort: 'title',
			...filters
		}).map((row) => row.work.title);

	beforeEach(() => {
		db = createTestDb();
		ctx = seedBasics(db);
		books = ctx.category('books').id;
		book('Lśnienie', ['horror', 'klasyka'], {
			status: 'completed',
			rating: 9,
			finishedOn: '2025-03-01'
		});
		book('To', ['horror'], { status: 'dropped', rating: 4, finishedOn: '2024-07-01' });
		book('Diuna', ['sci-fi', 'klasyka'], {
			status: 'completed',
			rating: 10,
			finishedOn: '2025-12-31'
		});
		book('Łowca', ['sci-fi'], { status: 'in_progress', rating: null, finishedOn: null });
	});

	afterEach(() => {
		db.$client.close();
	});

	it('filters by status, rating range and finish year', () => {
		expect(titles({ statuses: ['completed'] })).toEqual(['Diuna', 'Lśnienie']);
		expect(titles({ statuses: ['completed', 'in_progress'] })).toEqual([
			'Diuna',
			'Lśnienie',
			'Łowca'
		]);
		expect(titles({ ratingMin: 5 })).toEqual(['Diuna', 'Lśnienie']);
		expect(titles({ ratingMin: 4, ratingMax: 9 })).toEqual(['Lśnienie', 'To']);
		expect(titles({ year: 2025 })).toEqual(['Diuna', 'Lśnienie']);
		expect(titles({ year: 2023 })).toEqual([]);
	});

	it('requires every selected tag (AND)', () => {
		expect(titles({ tags: ['horror'] })).toEqual(['Lśnienie', 'To']);
		expect(titles({ tags: ['horror', 'klasyka'] })).toEqual(['Lśnienie']);
		expect(titles({ tags: ['horror', 'sci-fi'] })).toEqual([]);
		expect(titles({ tags: ['nieznany'] })).toEqual([]);
	});

	it('sorts by title (Polish), rating, finish date and activity', () => {
		expect(titles({})).toEqual(['Diuna', 'Lśnienie', 'Łowca', 'To']);
		expect(titles({ sort: 'rating' })).toEqual(['Diuna', 'Lśnienie', 'To', 'Łowca']);
		expect(titles({ sort: 'finished' })).toEqual(['Diuna', 'Lśnienie', 'To', 'Łowca']);
		expect(titles({ sort: 'activity' })).toEqual(['Diuna', 'Lśnienie', 'To', 'Łowca']);
	});

	it('never lists other users engagements, whatever the filters', () => {
		const alien = createWork(db, ctx.admin.id, {
			categoryId: books,
			title: 'Cudza',
			originalTitle: null,
			creator: null,
			year: null,
			description: null
		}).id;
		addTagsToWork(db, alien, ctx.admin.id, ['horror']);
		createEngagement(db, ctx.admin.id, { workId: alien, status: 'completed' }, '2025-05-05');
		expect(titles({ tags: ['horror'], statuses: ['completed'], year: 2025 })).toEqual(['Lśnienie']);
	});

	it('filters the catalog by tags', () => {
		const rows = listCatalogWorks(db, ctx.admin.id, books, { ...byTitle, tags: ['klasyka'] });
		expect(rows.map((row) => row.title)).toEqual(['Diuna', 'Lśnienie']);
		expect(rows.every((row) => row.myStatus === null)).toBe(true);
	});

	it('filters the catalog by my latest status only', () => {
		const catalog = (viewerId: number, myStatus: CatalogFilters['myStatus']) =>
			listCatalogWorks(db, viewerId, books, { ...byTitle, myStatus }).map((row) => row.title);
		expect(catalog(ctx.user.id, 'completed')).toEqual(['Diuna', 'Lśnienie']);
		expect(catalog(ctx.user.id, 'none')).toEqual([]);
		// Bob's statuses mean nothing to the admin, who has no engagements here.
		expect(catalog(ctx.admin.id, 'completed')).toEqual([]);
		expect(catalog(ctx.admin.id, 'none')).toHaveLength(4);
	});

	it('sorts the catalog by date added (newest first) and by release year', () => {
		const added = listCatalogWorks(db, ctx.user.id, books).map((row) => row.title);
		expect(added).toEqual(['Łowca', 'Diuna', 'To', 'Lśnienie']);

		createWork(db, ctx.admin.id, {
			categoryId: books,
			title: 'Solaris',
			originalTitle: null,
			creator: null,
			year: 1961,
			description: null
		});
		const byYear = listCatalogWorks(db, ctx.user.id, books, { ...byTitle, sort: 'year' });
		expect(byYear.map((row) => row.title)).toEqual(['Solaris', 'Diuna', 'Lśnienie', 'Łowca', 'To']);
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
