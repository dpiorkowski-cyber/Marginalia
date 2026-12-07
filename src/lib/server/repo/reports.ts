import { sql, type SQL } from 'drizzle-orm';
import { monthPeriod, type Period, type YearMonth } from '../../report-period.ts';
import { makeExcerpt } from '../../snippet.ts';
import type { Db } from '../db/client.ts';

// Reports (SPEC 4.5, DATA_MODEL "Reguły raportów", ADR-022). Computed by queries, never stored.
// Every query reads only rows with user_id = viewer: reports are personal, other users'
// engagements, entries and personal tags never count, whatever their visibility.
// Hidden works (deleted_at) count: they are still the viewer's engagements.

export const LONGEST_ENTRY_EXCERPT = 200;

export type ReportItem = {
	engagementId: number;
	/** Finish day for completed and dropped, start day for started. */
	day: string;
	rating: number | null;
	work: { id: number; title: string; hidden: boolean; categoryId: number; categoryName: string };
};

export type CategoryGroup = { categoryId: number; categoryName: string; items: ReportItem[] };

export type LongestEntry = {
	id: number;
	engagementId: number;
	entryDate: string;
	/** Length of the Markdown source, in characters. */
	length: number;
	excerpt: string;
	work: { id: number; title: string; hidden: boolean };
};

export type MonthlyReport = {
	period: Period;
	completed: CategoryGroup[];
	completedCount: number;
	started: ReportItem[];
	dropped: ReportItem[];
	/** Engagements with at least one entry in the month. */
	activeCount: number;
	entryCount: number;
	longestEntry: LongestEntry | null;
	/** Average rating of completed (unrated ones skipped); null without ratings. */
	averageRating: number | null;
	ratedCount: number;
	/** Best rated completed engagement (rated only). */
	topRated: ReportItem | null;
};

type EngagementRow = {
	engagement_id: number;
	rating: number | null;
	day: string;
	work_id: number;
	title: string;
	deleted_at: string | null;
	category_id: number;
	category_name: string;
	category_sort: number;
};

const inPeriod = (column: SQL, period: Period) =>
	sql`${column} >= ${period.from} and ${column} < ${period.to}`;

const completedIn = (period: Period) =>
	sql`e.status = 'completed' and ${inPeriod(sql`e.finished_on`, period)}`;
const droppedIn = (period: Period) =>
	sql`e.status = 'dropped' and ${inPeriod(sql`e.finished_on`, period)}`;
const startedIn = (period: Period) => inPeriod(sql`e.started_on`, period);

/** The viewer's engagements matching `condition`, with `day` taken from `dayColumn`. */
function myEngagements(db: Db, viewerId: number, dayColumn: SQL, condition: SQL): ReportItemRow[] {
	return db
		.all<EngagementRow>(
			sql`
				select e.id as engagement_id, e.rating, ${dayColumn} as day,
					w.id as work_id, w.title, w.deleted_at,
					c.id as category_id, c.name as category_name, c.sort_order as category_sort
				from engagements e
				join works w on w.id = e.work_id
				join categories c on c.id = w.category_id
				where e.user_id = ${viewerId} and ${condition}
			`
		)
		.map((row) => ({
			categorySort: row.category_sort,
			item: {
				engagementId: row.engagement_id,
				day: row.day,
				rating: row.rating,
				work: {
					id: row.work_id,
					title: row.title,
					hidden: row.deleted_at !== null,
					categoryId: row.category_id,
					categoryName: row.category_name
				}
			}
		}));
}

type ReportItemRow = { categorySort: number; item: ReportItem };

const byTitle = (a: ReportItem, b: ReportItem) =>
	a.work.title.localeCompare(b.work.title, 'pl') || a.engagementId - b.engagementId;

/** Chronological, then by title. */
export const byDay = (a: ReportItem, b: ReportItem) => a.day.localeCompare(b.day) || byTitle(a, b);

/** Ranking for "top" lists: rating desc, finish day desc, then title (ADR-022). */
export const byRank = (a: ReportItem, b: ReportItem) =>
	(b.rating ?? 0) - (a.rating ?? 0) || b.day.localeCompare(a.day) || byTitle(a, b);

/** Items grouped by category in the category order, each group sorted with `compare`. */
function groupByCategory(
	rows: ReportItemRow[],
	compare: (a: ReportItem, b: ReportItem) => number
): CategoryGroup[] {
	const groups = new Map<number, CategoryGroup & { sort: number }>();
	for (const { categorySort, item } of rows) {
		let group = groups.get(item.work.categoryId);
		if (!group) {
			group = {
				categoryId: item.work.categoryId,
				categoryName: item.work.categoryName,
				sort: categorySort,
				items: []
			};
			groups.set(item.work.categoryId, group);
		}
		group.items.push(item);
	}
	return [...groups.values()]
		.sort((a, b) => a.sort - b.sort || a.categoryId - b.categoryId)
		.map(({ categoryId, categoryName, items }) => ({
			categoryId,
			categoryName,
			items: items.sort(compare)
		}));
}

/** Average of the ratings that are set, or null when none is. */
export function averageRating(items: ReportItem[]): number | null {
	const ratings = items.map((item) => item.rating).filter((r): r is number => r !== null);
	return ratings.length === 0 ? null : ratings.reduce((sum, r) => sum + r, 0) / ratings.length;
}

function countEntries(db: Db, viewerId: number, period: Period) {
	return (
		db.get<{ entries: number; active: number }>(sql`
			select count(*) as entries, count(distinct je.engagement_id) as active
			from journal_entries je
			where je.user_id = ${viewerId} and ${inPeriod(sql`je.entry_date`, period)}
		`) ?? { entries: 0, active: 0 }
	);
}

function longestEntry(db: Db, viewerId: number, period: Period): LongestEntry | null {
	const row = db.get<{
		id: number;
		engagement_id: number;
		entry_date: string;
		body_md: string;
		length: number;
		work_id: number;
		title: string;
		deleted_at: string | null;
	}>(sql`
		select je.id, je.engagement_id, je.entry_date, je.body_md, length(je.body_md) as length,
			w.id as work_id, w.title, w.deleted_at
		from journal_entries je
		join engagements e on e.id = je.engagement_id and e.user_id = ${viewerId}
		join works w on w.id = e.work_id
		where je.user_id = ${viewerId} and ${inPeriod(sql`je.entry_date`, period)}
		order by length desc, je.entry_date desc, je.id desc
		limit 1
	`);
	if (!row) return null;
	return {
		id: row.id,
		engagementId: row.engagement_id,
		entryDate: row.entry_date,
		length: row.length,
		excerpt: makeExcerpt(row.body_md, LONGEST_ENTRY_EXCERPT),
		work: { id: row.work_id, title: row.title, hidden: row.deleted_at !== null }
	};
}

/** The viewer's report for one calendar month. */
export function getMonthlyReport(db: Db, viewerId: number, ym: YearMonth): MonthlyReport {
	const period = monthPeriod(ym);
	const completedRows = myEngagements(db, viewerId, sql`e.finished_on`, completedIn(period));
	const completedItems = completedRows.map((row) => row.item);
	const rated = completedItems.filter((item) => item.rating !== null);
	const { entries, active } = countEntries(db, viewerId, period);
	return {
		period,
		completed: groupByCategory(completedRows, byDay),
		completedCount: completedItems.length,
		started: myEngagements(db, viewerId, sql`e.started_on`, startedIn(period))
			.map((row) => row.item)
			.sort(byDay),
		dropped: myEngagements(db, viewerId, sql`e.finished_on`, droppedIn(period))
			.map((row) => row.item)
			.sort(byDay),
		activeCount: active,
		entryCount: entries,
		longestEntry: longestEntry(db, viewerId, period),
		averageRating: averageRating(rated),
		ratedCount: rated.length,
		topRated: rated.sort(byRank)[0] ?? null
	};
}
