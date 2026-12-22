import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../db/client.ts';
import { works } from '../db/schema.ts';
import { createTestDb } from '../testing/db.ts';
import { seedBasics } from '../testing/fixtures.ts';
import {
	createWork,
	findPossibleDuplicates,
	getWorkDetails,
	setWorkHidden,
	suggestWorks,
	updateWork
} from './works.ts';

const base = { originalTitle: null, creator: null, year: null, description: null };

describe('works repository', () => {
	let db: Db;
	let ctx: ReturnType<typeof seedBasics>;

	beforeEach(() => {
		db = createTestDb();
		ctx = seedBasics(db);
	});

	afterEach(() => {
		db.$client.close();
	});

	it('creates a work and returns details with category and author', () => {
		const books = ctx.category('books');
		const work = createWork(db, ctx.user.id, {
			...base,
			categoryId: books.id,
			title: 'Żółw',
			year: 2001
		});
		const details = getWorkDetails(db, work.id);
		expect(details).toMatchObject({
			title: 'Żółw',
			year: 2001,
			extra: {},
			categoryName: 'Książki',
			categorySlug: 'books',
			createdByName: 'Bob'
		});
	});

	it('hides soft-deleted works unless explicitly included', () => {
		const work = createWork(db, ctx.user.id, {
			...base,
			categoryId: ctx.category('films').id,
			title: 'Obcy'
		});
		db.update(works).set({ deletedAt: '2026-11-13T00:00:00.000Z' }).run();
		expect(getWorkDetails(db, work.id)).toBeUndefined();
		expect(getWorkDetails(db, work.id, { includeHidden: true })?.title).toBe('Obcy');
	});

	it('hides and restores a work', () => {
		const work = createWork(db, ctx.user.id, {
			...base,
			categoryId: ctx.category('films').id,
			title: 'Obcy'
		});
		setWorkHidden(db, work.id, true, new Date('2026-11-13T12:00:00.000Z'));
		expect(getWorkDetails(db, work.id)).toBeUndefined();
		expect(getWorkDetails(db, work.id, { includeHidden: true })?.deletedAt).toBe(
			'2026-11-13T12:00:00.000Z'
		);
		expect(suggestWorks(db, 'obcy')).toEqual([]);

		setWorkHidden(db, work.id, false);
		expect(getWorkDetails(db, work.id)?.deletedAt).toBeNull();
		expect(suggestWorks(db, 'obcy')).toHaveLength(1);
	});

	describe('findPossibleDuplicates', () => {
		it('matches the same title in the same category, ignoring case and diacritics', () => {
			const books = ctx.category('books');
			const existing = createWork(db, ctx.user.id, {
				...base,
				categoryId: books.id,
				title: 'Żółw'
			});
			const found = findPossibleDuplicates(db, { categoryId: books.id, title: '  zolw!' });
			expect(found.map((w) => w.id)).toEqual([existing.id]);
		});

		it('matches across title and original title', () => {
			const films = ctx.category('films');
			const existing = createWork(db, ctx.user.id, {
				...base,
				categoryId: films.id,
				title: 'Władca Pierścieni',
				originalTitle: 'The Lord of the Rings'
			});
			expect(
				findPossibleDuplicates(db, { categoryId: films.id, title: 'the lord of the rings' })
			).toHaveLength(1);
			expect(
				findPossibleDuplicates(db, {
					categoryId: films.id,
					title: 'Inny',
					originalTitle: 'Władca pierścieni'
				}).map((w) => w.id)
			).toEqual([existing.id]);
		});

		it('ignores other categories, hidden works and the work being edited', () => {
			const books = ctx.category('books');
			const films = ctx.category('films');
			const book = createWork(db, ctx.user.id, { ...base, categoryId: books.id, title: 'Diuna' });
			expect(findPossibleDuplicates(db, { categoryId: films.id, title: 'Diuna' })).toEqual([]);
			expect(
				findPossibleDuplicates(db, { categoryId: books.id, title: 'Diuna', excludeId: book.id })
			).toEqual([]);
			db.update(works).set({ deletedAt: '2026-11-13T00:00:00.000Z' }).run();
			expect(findPossibleDuplicates(db, { categoryId: books.id, title: 'Diuna' })).toEqual([]);
		});

		it('treats letters like "ł" and "ø" as their plain forms', () => {
			const books = ctx.category('books');
			const lodz = createWork(db, ctx.user.id, { ...base, categoryId: books.id, title: 'Łódź' });
			const soren = createWork(db, ctx.user.id, {
				...base,
				categoryId: books.id,
				title: 'Inna',
				originalTitle: 'Søren'
			});
			expect(findPossibleDuplicates(db, { categoryId: books.id, title: 'LODZ' })).toHaveLength(1);
			expect(
				findPossibleDuplicates(db, { categoryId: books.id, title: 'lodz' }).map((w) => w.id)
			).toEqual([lodz.id]);
			expect(
				findPossibleDuplicates(db, { categoryId: books.id, title: 'Soren' }).map((w) => w.id)
			).toEqual([soren.id]);
			expect(findPossibleDuplicates(db, { categoryId: books.id, title: '?!' })).toEqual([]);
		});

		it('does not flag merely similar titles', () => {
			const books = ctx.category('books');
			createWork(db, ctx.user.id, { ...base, categoryId: books.id, title: 'Diuna' });
			expect(findPossibleDuplicates(db, { categoryId: books.id, title: 'Diuna Mesjasz' })).toEqual(
				[]
			);
		});
	});

	describe('suggestWorks', () => {
		it('finds titles by words without diacritics, prefix matches first, hidden excluded', () => {
			const books = ctx.category('books');
			const games = ctx.category('games');
			createWork(db, ctx.user.id, { ...base, categoryId: books.id, title: 'Zielony żółw' });
			createWork(db, ctx.user.id, { ...base, categoryId: books.id, title: 'Żółw i zając' });
			const hidden = createWork(db, ctx.user.id, {
				...base,
				categoryId: games.id,
				title: 'Żółwie ninja'
			});
			db.update(works)
				.set({ deletedAt: '2026-11-13T00:00:00.000Z' })
				.where(eq(works.id, hidden.id))
				.run();

			const titles = suggestWorks(db, 'zolw').map((w) => w.title);
			expect(titles).toEqual(['Żółw i zając', 'Zielony żółw']);
			expect(suggestWorks(db, '   ')).toEqual([]);
		});

		it('matches "ł" typed as "l", word prefixes and original titles, but not other fields', () => {
			const films = ctx.category('films');
			createWork(db, ctx.user.id, {
				...base,
				categoryId: films.id,
				title: 'Władca Pierścieni',
				originalTitle: 'The Lord of the Rings',
				creator: 'Peter Jackson'
			});
			expect(suggestWorks(db, 'wladca pier')).toHaveLength(1);
			expect(suggestWorks(db, 'lord ring')).toHaveLength(1);
			expect(suggestWorks(db, 'jackson')).toEqual([]);
			expect(suggestWorks(db, '"NEAR(*')).toEqual([]);
		});

		it('reflects title edits', () => {
			const books = ctx.category('books');
			const work = createWork(db, ctx.user.id, { ...base, categoryId: books.id, title: 'Szkic' });
			updateWork(db, ctx.user.id, work.id, {
				...base,
				categoryId: books.id,
				title: 'Łąka',
				extra: {}
			});
			expect(suggestWorks(db, 'szkic')).toEqual([]);
			expect(suggestWorks(db, 'laka').map((w) => w.id)).toEqual([work.id]);
		});
	});
});
