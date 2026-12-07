import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../db/client.ts';
import { createTestDb } from '../testing/db.ts';
import { seedReportFixture } from '../testing/report-fixture.ts';
import { createEngagement, updateEngagement } from './engagements.ts';
import {
	averageRating,
	byDay,
	byRank,
	getMonthlyReport,
	getYearlyReport,
	TOP_PER_CATEGORY,
	type ReportItem
} from './reports.ts';
import { createWork } from './works.ts';

const titles = (items: ReportItem[]) => items.map((item) => item.work.title);

describe('monthly report', () => {
	let db: Db;
	let f: ReturnType<typeof seedReportFixture>;
	const march = { year: 2026, month: 3 };

	beforeEach(() => {
		db = createTestDb();
		f = seedReportFixture(db);
	});

	afterEach(() => {
		db.$client.close();
	});

	it('lists completed works by category (category order), with the first and last day', () => {
		const report = getMonthlyReport(db, f.me, march);
		expect(report.completedCount).toBe(3);
		expect(report.completed.map((g) => [g.categoryName, titles(g.items)])).toEqual([
			['Filmy', ['Obcy']],
			['Książki', ['Lalka', 'Żółw']]
		]);
		const lalka = report.completed[1].items[0];
		expect(lalka).toMatchObject({ engagementId: f.mine.lalka, day: '2026-03-02', rating: 8 });
	});

	it('lists started and dropped in the month', () => {
		const report = getMonthlyReport(db, f.me, march);
		expect(report.started.map((i) => [i.work.title, i.day])).toEqual([
			['Diuna', '2026-03-01'],
			['Hades', '2026-03-20']
		]);
		expect(report.dropped.map((i) => [i.work.title, i.day])).toEqual([['Diuna', '2026-03-10']]);
	});

	it('counts entries and active engagements, and finds the longest entry', () => {
		const report = getMonthlyReport(db, f.me, march);
		expect(report.entryCount).toBe(3);
		expect(report.activeCount).toBe(2);
		expect(report.longestEntry).toMatchObject({
			id: f.entries.hadesLong,
			engagementId: f.mine.hades,
			entryDate: '2026-03-21',
			work: { title: 'Hades', hidden: false }
		});
		// Plain text excerpt, Markdown marks removed and cut.
		expect(report.longestEntry?.excerpt.startsWith('Długi wpis o grze Hades.')).toBe(true);
		expect(report.longestEntry?.excerpt.endsWith('…')).toBe(true);
	});

	it('averages only rated completions and picks the best rated one', () => {
		const report = getMonthlyReport(db, f.me, march);
		expect(report.ratedCount).toBe(2);
		expect(report.averageRating).toBe(8.5);
		expect(report.topRated?.work.title).toBe('Żółw');
	});

	it('counts the hidden work in its own month', () => {
		const april = getMonthlyReport(db, f.me, { year: 2026, month: 4 });
		expect(april.completed.flatMap((g) => g.items).map((i) => i.work)).toEqual([
			expect.objectContaining({ title: 'Ukryty', hidden: true })
		]);
		expect(april.topRated?.rating).toBe(10);
		expect(april.entryCount).toBe(1);
	});

	it('never counts other users’ data, even shared with the household', () => {
		const report = getMonthlyReport(db, f.me, march);
		expect(report.completed.flatMap((g) => titles(g.items))).not.toContain('Anime');
		expect(report.topRated?.rating).toBe(9);
		expect(report.longestEntry?.id).toBe(f.entries.hadesLong);

		const theirs = getMonthlyReport(db, f.other, march);
		expect(theirs.completed.flatMap((g) => titles(g.items))).toEqual(['Obcy', 'Anime']);
		expect(theirs.entryCount).toBe(1);
		expect(theirs.started).toEqual([]);
	});

	it('is empty for a month without activity', () => {
		const report = getMonthlyReport(db, f.me, { year: 2026, month: 6 });
		expect(report).toMatchObject({
			completed: [],
			completedCount: 0,
			started: [],
			dropped: [],
			activeCount: 0,
			entryCount: 0,
			longestEntry: null,
			averageRating: null,
			ratedCount: 0,
			topRated: null
		});
	});
});

describe('report ranking', () => {
	const item = (title: string, rating: number | null, day: string, id = 1): ReportItem => ({
		engagementId: id,
		day,
		rating,
		work: { id, title, hidden: false, categoryId: 1, categoryName: 'Książki' }
	});

	it('ranks by rating, then the later finish, then the Polish title', () => {
		const items = [
			item('Zamek', 8, '2026-03-01', 1),
			item('Łąka', 8, '2026-03-05', 2),
			item('Lalka', 8, '2026-03-05', 3),
			item('Bez oceny', null, '2026-03-30', 4),
			item('Hit', 10, '2026-03-02', 5)
		];
		expect(titles(items.sort(byRank))).toEqual(['Hit', 'Lalka', 'Łąka', 'Zamek', 'Bez oceny']);
		expect(titles(items.sort(byDay))).toEqual(['Zamek', 'Hit', 'Lalka', 'Łąka', 'Bez oceny']);
	});

	it('averages set ratings only', () => {
		expect(averageRating([item('a', 7, 'x'), item('b', null, 'x'), item('c', 10, 'x')])).toBe(8.5);
		expect(averageRating([item('a', null, 'x')])).toBeNull();
	});
});

describe('yearly report', () => {
	let db: Db;
	let f: ReturnType<typeof seedReportFixture>;

	beforeEach(() => {
		db = createTestDb();
		f = seedReportFixture(db);
	});

	afterEach(() => {
		db.$client.close();
	});

	it('totals the year and averages rated completions', () => {
		const report = getYearlyReport(db, f.me, 2026);
		expect(report.totals).toEqual({
			completed: 4,
			started: 3,
			dropped: 1,
			entries: 5,
			averageRating: 9,
			ratedCount: 3
		});
		// The completion on 2025-12-31 belongs to the previous year.
		expect(getYearlyReport(db, f.me, 2025).totals).toMatchObject({ completed: 1, entries: 0 });
	});

	it('counts per category in the category order', () => {
		const report = getYearlyReport(db, f.me, 2026);
		expect(report.byCategory).toEqual([
			{
				categoryId: f.ctx.category('games').id,
				categoryName: 'Gry',
				completed: 0,
				started: 1,
				dropped: 0
			},
			{
				categoryId: f.ctx.category('films').id,
				categoryName: 'Filmy',
				completed: 2,
				started: 0,
				dropped: 0
			},
			{
				categoryId: f.ctx.category('books').id,
				categoryName: 'Książki',
				completed: 2,
				started: 2,
				dropped: 1
			}
		]);
	});

	it('lists the top rated completions per category, rated only', () => {
		const report = getYearlyReport(db, f.me, 2026);
		expect(report.topByCategory.map((g) => [g.categoryName, titles(g.items)])).toEqual([
			['Filmy', ['Ukryty']],
			['Książki', ['Żółw', 'Lalka']]
		]);
	});

	it('limits the top list to five per category', () => {
		const books = f.ctx.category('books').id;
		for (let i = 1; i <= 7; i++) {
			const workId = createWork(db, f.other, {
				categoryId: books,
				title: `Tom ${i}`,
				originalTitle: null,
				creator: null,
				year: null,
				description: null
			}).id;
			const id = createEngagement(db, f.me, { workId, status: 'completed' }, '2026-05-01').id;
			updateEngagement(
				db,
				f.me,
				id,
				{
					status: 'completed',
					rating: 3,
					startedOn: null,
					finishedOn: `2026-05-0${i}`,
					visibility: 'private'
				},
				[]
			);
		}
		const group = getYearlyReport(db, f.me, 2026).topByCategory.find((g) => g.categoryId === books);
		expect(group?.items).toHaveLength(TOP_PER_CATEGORY);
		expect(titles(group?.items ?? [])).toEqual(['Żółw', 'Lalka', 'Tom 7', 'Tom 6', 'Tom 5']);
	});

	it('shows twelve months of completions and entries', () => {
		const { activity } = getYearlyReport(db, f.me, 2026);
		expect(activity).toHaveLength(12);
		expect(activity[0]).toEqual({ month: '2026-01', completed: 0, entries: 0 });
		expect(activity.slice(1, 4)).toEqual([
			{ month: '2026-02', completed: 0, entries: 1 },
			{ month: '2026-03', completed: 3, entries: 3 },
			{ month: '2026-04', completed: 1, entries: 1 }
		]);
		expect(activity[11].month).toBe('2026-12');
	});

	it('counts tags of engagements completed or active in the year, once each', () => {
		const report = getYearlyReport(db, f.me, 2026);
		expect(report.sharedTags).toEqual([
			{ name: 'klasyka', count: 2 },
			{ name: 'horror', count: 1 }
		]);
		// Diuna (dropped, no entries) does not count; Lalka does.
		expect(report.personalTags).toEqual([{ name: 'do powtórki', count: 1 }]);
	});

	it('distributes ratings of completions over 1-10', () => {
		const { ratings } = getYearlyReport(db, f.me, 2026);
		expect(ratings.map((r) => r.rating)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
		expect(ratings.filter((r) => r.count > 0)).toEqual([
			{ rating: 8, count: 1 },
			{ rating: 9, count: 1 },
			{ rating: 10, count: 1 }
		]);
	});

	it('never counts other users’ data, and never shows their personal tags', () => {
		const mine = getYearlyReport(db, f.me, 2026);
		expect(mine.sharedTags.map((t) => t.name)).not.toContain('anime');
		expect(mine.personalTags.map((t) => t.name)).not.toContain('tajny tag');
		expect(mine.ratings.find((r) => r.rating === 6)?.count).toBe(0);

		const theirs = getYearlyReport(db, f.other, 2026);
		expect(theirs.totals).toMatchObject({ completed: 2, started: 0, entries: 1, averageRating: 8 });
		expect(theirs.personalTags).toEqual([{ name: 'tajny tag', count: 1 }]);
		expect(theirs.sharedTags.map((t) => t.name).sort()).toEqual(['anime', 'horror']);
	});

	it('is empty for a year without activity', () => {
		const report = getYearlyReport(db, f.me, 2020);
		expect(report.byCategory).toEqual([]);
		expect(report.topByCategory).toEqual([]);
		expect(report.sharedTags).toEqual([]);
		expect(report.activity.every((m) => m.completed === 0 && m.entries === 0)).toBe(true);
		expect(report.totals.averageRating).toBeNull();
	});
});
