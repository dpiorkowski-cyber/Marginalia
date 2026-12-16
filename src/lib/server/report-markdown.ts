import { categoryLabel } from '../catalog.ts';
import { formatDateTime, formatDay } from '../dates.ts';
import type { Messages } from '../i18n/types.ts';
import type { YearMonth } from '../report-period.ts';
import type { MonthlyReport, ReportItem, TagCount, YearlyReport } from './repo/reports.ts';

// Reports exported as Markdown files (SPEC 4.5). User text (titles, tags, entry excerpts) is
// escaped, so it cannot add formatting, links or HTML to the document.

/** Escapes Markdown control characters in user text; newlines become spaces. */
export function escapeMarkdown(text: string): string {
	return text.replace(/\s+/g, ' ').replace(/[\\`*_[\]<>|~#!()]/g, '\\$&');
}

const monthTitle = (t: Messages, ym: YearMonth) => {
	const name = t.timeline.monthNames[ym.month - 1];
	return t.reports.monthTitle(name.charAt(0).toUpperCase() + name.slice(1), ym.year);
};

const rating = (t: Messages, value: number | null) =>
	value === null ? t.reports.unrated : t.journal.ratingValue(String(value));

function itemLine(
	t: Messages,
	item: ReportItem,
	options: { category?: boolean; rating?: boolean; prefix?: string } = {}
): string {
	const parts = [escapeMarkdown(item.work.title)];
	const notes = [
		options.category ? escapeMarkdown(categoryLabel(t, item.work.categoryName)) : null,
		item.work.hidden ? t.reports.hiddenWork : null
	].filter((part): part is string => part !== null);
	if (notes.length > 0) parts[0] += ` (${notes.join(', ')})`;
	parts.push(formatDay(item.day, t));
	if (options.rating !== false) parts.push(rating(t, item.rating));
	return `${options.prefix ?? '-'} ${parts.join(', ')}`;
}

const averageLine = (t: Messages, average: number | null, rated: number) => {
	const r = t.reports;
	return `- ${r.averageRating}: ${average === null ? r.noRatings : `${r.formatAverage(average)} (${r.averageHint(rated)})`}`;
};

const table = (headers: string[], rows: (string | number)[][], numeric: boolean[]) =>
	[
		`| ${headers.join(' | ')} |`,
		`| ${numeric.map((n) => (n ? '---:' : '---')).join(' | ')} |`,
		...rows.map((row) => `| ${row.join(' | ')} |`)
	].join('\n');

const tagLines = (t: Messages, tags: TagCount[]) =>
	tags.length === 0
		? [t.reports.noTags]
		: tags.map((tag) => `- ${escapeMarkdown(tag.name)} (${tag.count})`);

/** Joins sections with blank lines; the file ends with a newline. */
const document = (blocks: (string | string[])[]) =>
	blocks.map((block) => (Array.isArray(block) ? block.join('\n') : block)).join('\n\n') + '\n';

export function monthlyReportMarkdown(
	ym: YearMonth,
	report: MonthlyReport,
	t: Messages,
	generatedAt: Date = new Date()
): string {
	const r = t.reports;
	const blocks: (string | string[])[] = [
		`# ${r.monthly}: ${monthTitle(t, ym)}`,
		r.generatedAt(formatDateTime(generatedAt, t)),
		`## ${r.summary}`,
		[
			`- ${r.completed}: ${report.completedCount}`,
			`- ${r.started}: ${report.started.length}`,
			`- ${r.dropped}: ${report.dropped.length}`,
			`- ${r.entries}: ${report.entryCount}`,
			`- ${r.active}: ${report.activeCount}`,
			averageLine(t, report.averageRating, report.ratedCount)
		]
	];
	if (report.topRated) {
		blocks.push(`## ${r.topRated}`, itemLine(t, report.topRated, { category: true }));
	}
	if (report.longestEntry) {
		const entry = report.longestEntry;
		blocks.push(
			`## ${r.longestEntry}`,
			`${escapeMarkdown(entry.work.title)}, ${formatDay(entry.entryDate, t)}, ${r.entryLength(entry.length)}`,
			`> ${escapeMarkdown(entry.excerpt)}`
		);
	}
	blocks.push(`## ${r.completed} (${report.completedCount})`);
	if (report.completed.length === 0) blocks.push(r.noneCompleted);
	for (const group of report.completed) {
		blocks.push(
			`### ${escapeMarkdown(categoryLabel(t, group.categoryName))}`,
			group.items.map((i) => itemLine(t, i))
		);
	}
	blocks.push(
		`## ${r.started} (${report.started.length})`,
		report.started.length === 0
			? r.noneStarted
			: report.started.map((i) => itemLine(t, i, { category: true, rating: false })),
		`## ${r.dropped} (${report.dropped.length})`,
		report.dropped.length === 0
			? r.noneDropped
			: report.dropped.map((i) => itemLine(t, i, { category: true, rating: false }))
	);
	return document(blocks);
}

export function yearlyReportMarkdown(
	report: YearlyReport,
	t: Messages,
	generatedAt: Date = new Date()
): string {
	const r = t.reports;
	const { totals } = report;
	const blocks: (string | string[])[] = [
		`# ${r.yearly}: ${report.year}`,
		r.generatedAt(formatDateTime(generatedAt, t)),
		`## ${r.summary}`,
		[
			`- ${r.completed}: ${totals.completed}`,
			`- ${r.started}: ${totals.started}`,
			`- ${r.dropped}: ${totals.dropped}`,
			`- ${r.entries}: ${totals.entries}`,
			averageLine(t, totals.averageRating, totals.ratedCount)
		],
		`## ${r.byCategory}`,
		report.byCategory.length === 0
			? r.emptyYear
			: table(
					[r.category, r.completed, r.started, r.dropped],
					[
						...report.byCategory.map((c) => [
							escapeMarkdown(categoryLabel(t, c.categoryName)),
							c.completed,
							c.started,
							c.dropped
						]),
						[`**${r.total}**`, totals.completed, totals.started, totals.dropped]
					],
					[false, true, true, true]
				),
		`## ${r.activity}`,
		table(
			[r.month, r.completedPerMonth, r.entriesPerMonth],
			report.activity.map((m, index) => [t.timeline.monthNames[index], m.completed, m.entries]),
			[false, true, true]
		),
		`## ${r.top}`
	];
	if (report.topByCategory.length === 0) blocks.push(r.noTop);
	for (const group of report.topByCategory) {
		blocks.push(
			`### ${escapeMarkdown(categoryLabel(t, group.categoryName))}`,
			group.items.map((item, index) => itemLine(t, item, { prefix: `${index + 1}.` }))
		);
	}
	blocks.push(
		`## ${r.ratings}`,
		table(
			[r.rating, r.count],
			report.ratings.map((x) => [x.rating, x.count]),
			[true, true]
		),
		`## ${r.sharedTags}`,
		tagLines(t, report.sharedTags),
		`## ${r.personalTags}`,
		tagLines(t, report.personalTags)
	);
	return document(blocks);
}

/** `marginalia-raport-2026-03.md` / `marginalia-report-2026.md`, in the language of `t`. */
export function reportFileName(t: Messages, year: number, month?: number): string {
	const base = `marginalia-${t.files.report}-${year}`;
	return month === undefined ? `${base}.md` : `${base}-${String(month).padStart(2, '0')}.md`;
}

/** Response headers of a Markdown download. */
export function markdownDownloadHeaders(fileName: string): Record<string, string> {
	return {
		'content-type': 'text/markdown; charset=utf-8',
		'content-disposition': `attachment; filename="${fileName}"`,
		'cache-control': 'private, no-store'
	};
}
