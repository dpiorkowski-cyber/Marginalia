import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../db/client.ts';
import { createTestDb } from '../testing/db.ts';
import { seedReportFixture } from '../testing/report-fixture.ts';
import { averageRating, byDay, byRank, getMonthlyReport, type ReportItem } from './reports.ts';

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
