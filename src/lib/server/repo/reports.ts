import { sql, type SQL } from 'drizzle-orm';
import { RATING_MAX, RATING_MIN } from '../../journal.ts';
import {
	monthKey,
	monthPeriod,
	yearPeriod,
	type Period,
	type YearMonth
} from '../../report-period.ts';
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

// Yearly report.

export const TOP_PER_CATEGORY = 5;
export const TOP_TAGS = 10;

export type CategoryCounts = {
	categoryId: number;
	categoryName: string;
	completed: number;
	started: number;
	dropped: number;
};

export type MonthActivity = { month: string; completed: number; entries: number };
export type TagCount = { name: string; count: number };
export type RatingCount = { rating: number; count: number };

export type YearlyReport = {
	year: number;
	period: Period;
	totals: {
		completed: number;
		started: number;
		dropped: number;
		entries: number;
		averageRating: number | null;
		ratedCount: number;
	};
	/** Categories with any completed, started or dropped engagement, in category order. */
	byCategory: CategoryCounts[];
	/** Best rated completions per category (rated only), at most TOP_PER_CATEGORY each. */
	topByCategory: CategoryGroup[];
	/** January to December, months without activity included. */
	activity: MonthActivity[];
	sharedTags: TagCount[];
	personalTags: TagCount[];
	/** Completed in the year with a rating, for every rating RATING_MIN..RATING_MAX. */
	ratings: RatingCount[];
};

/** The viewer's engagements completed in the period or with an entry in it (each once). */
const countedIn = (viewerId: number, period: Period) => sql`
	(${completedIn(period)}) or exists (
		select 1 from journal_entries je
		where je.engagement_id = e.id and je.user_id = ${viewerId}
			and ${inPeriod(sql`je.entry_date`, period)}
	)
`;

/** Most frequent first, ties by the Polish name. */
function topTags(rows: TagCount[]): TagCount[] {
	return rows
		.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'pl'))
		.slice(0, TOP_TAGS);
}

function sharedTagCounts(db: Db, viewerId: number, period: Period): TagCount[] {
	return topTags(
		db.all<TagCount>(sql`
			select t.name, count(distinct e.id) as count
			from engagements e
			join work_tags wt on wt.work_id = e.work_id
			join tags t on t.id = wt.tag_id
			where e.user_id = ${viewerId} and (${countedIn(viewerId, period)})
			group by t.name
		`)
	);
}

function personalTagCounts(db: Db, viewerId: number, period: Period): TagCount[] {
	return topTags(
		db.all<TagCount>(sql`
			select pt.name, count(distinct e.id) as count
			from engagements e
			join engagement_personal_tags ept on ept.engagement_id = e.id
			join personal_tags pt on pt.id = ept.personal_tag_id and pt.user_id = ${viewerId}
			where e.user_id = ${viewerId} and (${countedIn(viewerId, period)})
			group by pt.name
		`)
	);
}

function monthlyActivity(db: Db, viewerId: number, year: number): MonthActivity[] {
	const period = yearPeriod(year);
	const completed = db.all<{ month: string; count: number }>(sql`
		select substr(e.finished_on, 1, 7) as month, count(*) as count
		from engagements e
		where e.user_id = ${viewerId} and ${completedIn(period)}
		group by month
	`);
	const entries = db.all<{ month: string; count: number }>(sql`
		select substr(je.entry_date, 1, 7) as month, count(*) as count
		from journal_entries je
		where je.user_id = ${viewerId} and ${inPeriod(sql`je.entry_date`, period)}
		group by month
	`);
	const lookup = (rows: { month: string; count: number }[], month: string) =>
		rows.find((row) => row.month === month)?.count ?? 0;
	return Array.from({ length: 12 }, (_, index) => {
		const month = monthKey({ year, month: index + 1 });
		return { month, completed: lookup(completed, month), entries: lookup(entries, month) };
	});
}

/** The viewer's report for one calendar year. */
export function getYearlyReport(db: Db, viewerId: number, year: number): YearlyReport {
	const period = yearPeriod(year);
	const completed = myEngagements(db, viewerId, sql`e.finished_on`, completedIn(period));
	const started = myEngagements(db, viewerId, sql`e.started_on`, startedIn(period));
	const dropped = myEngagements(db, viewerId, sql`e.finished_on`, droppedIn(period));

	const counts = new Map<number, CategoryCounts & { sort: number }>();
	const tally = (rows: ReportItemRow[], key: 'completed' | 'started' | 'dropped') => {
		for (const { categorySort, item } of rows) {
			const { categoryId, categoryName } = item.work;
			let entry = counts.get(categoryId);
			if (!entry) {
				entry = {
					categoryId,
					categoryName,
					sort: categorySort,
					completed: 0,
					started: 0,
					dropped: 0
				};
				counts.set(categoryId, entry);
			}
			entry[key] += 1;
		}
	};
	tally(completed, 'completed');
	tally(started, 'started');
	tally(dropped, 'dropped');

	const rated = completed.filter((row) => row.item.rating !== null);
	const ratedItems = rated.map((row) => row.item);
	const { entries } = countEntries(db, viewerId, period);

	return {
		year,
		period,
		totals: {
			completed: completed.length,
			started: started.length,
			dropped: dropped.length,
			entries,
			averageRating: averageRating(ratedItems),
			ratedCount: ratedItems.length
		},
		byCategory: [...counts.values()]
			.sort((a, b) => a.sort - b.sort || a.categoryId - b.categoryId)
			.map(({ categoryId, categoryName, completed, started, dropped }) => ({
				categoryId,
				categoryName,
				completed,
				started,
				dropped
			})),
		topByCategory: groupByCategory(rated, byRank).map((group) => ({
			...group,
			items: group.items.slice(0, TOP_PER_CATEGORY)
		})),
		activity: monthlyActivity(db, viewerId, year),
		sharedTags: sharedTagCounts(db, viewerId, period),
		personalTags: personalTagCounts(db, viewerId, period),
		ratings: Array.from({ length: RATING_MAX - RATING_MIN + 1 }, (_, index) => {
			const rating = RATING_MIN + index;
			return { rating, count: ratedItems.filter((item) => item.rating === rating).length };
		})
	};
}
