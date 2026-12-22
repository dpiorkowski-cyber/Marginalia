import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { en } from '../i18n/en.ts';
import { pl } from '../i18n/pl.ts';
import type { Db } from './db/client.ts';
import {
	escapeMarkdown,
	markdownDownloadHeaders,
	monthlyReportMarkdown,
	reportFileName,
	yearlyReportMarkdown
} from './report-markdown.ts';
import { getMonthlyReport, getYearlyReport } from './repo/reports.ts';
import { createTestDb } from './testing/db.ts';
import { seedReportFixture } from './testing/report-fixture.ts';
import { createEngagement, updateEngagement } from './repo/engagements.ts';
import { createWork } from './repo/works.ts';

// 09:05 UTC = 10:05 in Warsaw (winter time).
const GENERATED = new Date('2026-12-08T09:05:00Z');

describe('report Markdown', () => {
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

	it('writes the monthly report', () => {
		const md = monthlyReportMarkdown(march, getMonthlyReport(db, f.me, march), pl, GENERATED);
		expect(
			md.startsWith(
				'# Raport miesięczny: Marzec 2026\n\nWygenerowano: 08.12.2026, 10:05\n\n## Podsumowanie\n\n'
			)
		).toBe(true);
		expect(md).toContain('- Ukończone: 3\n- Rozpoczęte: 2\n- Porzucone: 1\n- Wpisy: 3');
		expect(md).toContain('- Średnia ocena: 8,5 (ukończonych, 2 ocenione)');
		expect(md).toContain('## Najwyżej oceniona\n\n- Żółw (Książki), 31.03.2026, 9/10');
		expect(md).toContain('## Najdłuższy wpis\n\nHades, 21.03.2026, ');
		expect(md).toContain('> Długi wpis o grze Hades.');
		expect(md).toContain('### Filmy\n\n- Obcy, 15.03.2026, bez oceny');
		expect(md).toContain('### Książki\n\n- Lalka, 02.03.2026, 8/10\n- Żółw, 31.03.2026, 9/10');
		expect(md).toContain('## Porzucone (1)\n\n- Diuna (Książki), 10.03.2026');
		expect(md.endsWith('\n')).toBe(true);
	});

	it('marks hidden works and writes empty sections', () => {
		const april = monthlyReportMarkdown(
			{ year: 2026, month: 4 },
			getMonthlyReport(db, f.me, { year: 2026, month: 4 }),
			pl
		);
		expect(april).toContain('### Filmy\n\n- Ukryty (dzieło ukryte), 01.04.2026, 10/10');
		expect(april).toContain('- Ukryty (Filmy, dzieło ukryte), 01.04.2026, 10/10');
		expect(april).toContain('## Rozpoczęte (0)\n\nNic nie rozpoczęto.');
	});

	it('writes the yearly report in English', () => {
		const md = yearlyReportMarkdown(getYearlyReport(db, f.me, 2026), en, GENERATED);
		expect(
			md.startsWith('# Yearly report: 2026\n\nGenerated: 8 Dec 2026, 10:05\n\n## Summary')
		).toBe(true);
		expect(md).toContain('| Category | Completed | Started | Dropped |');
		expect(md).toContain('| Games | 0 | 1 | 0 |');
		expect(md).toContain('| March | 3 | 3 |');
		expect(md).toContain('### Books\n\n1. Żółw, 31 Mar 2026, 9/10');
		// Tags are shared data and stay as they were written.
		expect(md).toContain('- horror (1)');
	});

	it('writes the yearly report with tables', () => {
		const md = yearlyReportMarkdown(getYearlyReport(db, f.me, 2026), pl, GENERATED);
		expect(
			md.startsWith('# Raport roczny: 2026\n\nWygenerowano: 08.12.2026, 10:05\n\n## Podsumowanie')
		).toBe(true);
		expect(md).toContain(
			'| Kategoria | Ukończone | Rozpoczęte | Porzucone |\n| --- | ---: | ---: | ---: |\n| Gry | 0 | 1 | 0 |'
		);
		expect(md).toContain('| **Razem** | 4 | 3 | 1 |');
		expect(md).toContain('| marzec | 3 | 3 |');
		expect(md).toContain('### Książki\n\n1. Żółw, 31.03.2026, 9/10\n2. Lalka, 02.03.2026, 8/10');
		expect(md).toContain('| 10 | 1 |');
		expect(md).toContain('## Najczęstsze tagi\n\n- klasyka (2)\n- horror (1)');
		expect(md).toContain('## Moje tagi osobiste\n\n- do powtórki (1)');
		expect(md).not.toContain('tajny tag');
	});

	it('escapes user text so it cannot add links, HTML or formatting', () => {
		expect(escapeMarkdown('<script>alert(1)</script> [x](javascript:1) **b** #h |t|')).toBe(
			'\\<script\\>alert\\(1\\)\\</script\\> \\[x\\]\\(javascript:1\\) \\*\\*b\\*\\* \\#h \\|t\\|'
		);
		expect(escapeMarkdown('dwie\nlinie')).toBe('dwie linie');

		const workId = createWork(db, f.other, {
			categoryId: f.ctx.category('books').id,
			title: '[klik](http://zły.example) <img src=x>',
			originalTitle: null,
			creator: null,
			year: null,
			description: null
		}).id;
		const id = createEngagement(db, f.me, { workId, status: 'completed' }, '2026-03-01').id;
		updateEngagement(
			db,
			f.me,
			id,
			{
				status: 'completed',
				rating: 5,
				startedOn: null,
				finishedOn: '2026-03-03',
				visibility: 'private'
			},
			[]
		);
		const md = monthlyReportMarkdown(march, getMonthlyReport(db, f.me, march), pl);
		expect(md).toContain('- \\[klik\\]\\(http://zły.example\\) \\<img src=x\\>, 03.03.2026, 5/10');
		// Every "<" and "[" from the title is escaped.
		expect(md).not.toMatch(/(?<!\\)[<[]/);
	});

	it('names the files and sends them as downloads', () => {
		expect(reportFileName(pl, 2026, 3)).toBe('marginalia-raport-2026-03.md');
		expect(reportFileName(pl, 2026)).toBe('marginalia-raport-2026.md');
		expect(reportFileName(en, 2026, 3)).toBe('marginalia-report-2026-03.md');
		expect(markdownDownloadHeaders('a.md')).toMatchObject({
			'content-type': 'text/markdown; charset=utf-8',
			'content-disposition': 'attachment; filename="a.md"'
		});
	});
});
