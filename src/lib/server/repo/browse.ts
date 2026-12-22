import { and, asc, desc, eq, gte, inArray, isNull, lte, sql, type SQL } from 'drizzle-orm';
import type { BrowseQuery, CatalogSort, MySort } from '../../browse-query.ts';
import type { EngagementStatus, Visibility } from '../../journal.ts';
import type { Db } from '../db/client.ts';
import { categories, engagements, works } from '../db/schema.ts';

// "My works" and "All works" pages (tabs per category). Personal data is always filtered by
// `viewerId`.

export type MyEngagementRow = {
	id: number;
	status: EngagementStatus;
	rating: number | null;
	startedOn: string | null;
	finishedOn: string | null;
	visibility: Visibility;
	/** Latest of start, finish and newest entry; the creation day when there is none. */
	lastActivity: string;
	work: {
		id: number;
		title: string;
		creator: string | null;
		year: number | null;
		hidden: boolean;
		categoryName: string;
	};
};

export type CatalogRow = {
	id: number;
	title: string;
	creator: string | null;
	year: number | null;
	categoryName: string;
	/** Status of the viewer's newest engagement with the work, if any. */
	myStatus: EngagementStatus | null;
};

export type MyFilters = Pick<
	BrowseQuery,
	'statuses' | 'tags' | 'ratingMin' | 'ratingMax' | 'year'
> & { sort: MySort };
export type CatalogFilters = Pick<BrowseQuery, 'tags' | 'myStatus'> & { sort: CatalogSort };

const NO_CATALOG_FILTERS: CatalogFilters = { tags: [], myStatus: null, sort: 'added' };

const NO_FILTERS: MyFilters = {
	statuses: [],
	tags: [],
	ratingMin: null,
	ratingMax: null,
	year: null,
	sort: 'activity'
};

// Raw SQL below names tables explicitly: in a single-table query Drizzle renders columns
// unqualified, which inside a subquery would point at the subquery's own table.

/** The work has every one of the given shared tags. */
function hasAllTags(tagNames: string[]): SQL[] {
	return tagNames.map(
		(name) => sql`exists (
			select 1 from work_tags wt join tags t on t.id = wt.tag_id
			where wt.work_id = "works"."id" and t.name = ${name}
		)`
	);
}

const lastEntryDate = sql<string | null>`(
	select max(je.entry_date) from journal_entries je where je.engagement_id = "engagements"."id"
)`;

/** Latest of start, finish and newest entry of an engagement; its creation day without them. */
export const lastActivity = sql<string>`coalesce(
	nullif(max(
		coalesce(${lastEntryDate}, ''),
		coalesce(${engagements.startedOn}, ''),
		coalesce(${engagements.finishedOn}, '')
	), ''),
	substr(${engagements.createdAt}, 1, 10)
)`;

const byPolishTitle = <T extends { title: string; id: number }>(a: T, b: T) =>
	a.title.localeCompare(b.title, 'pl') || a.id - b.id;

/** Newest release year first, unknown year last. */
const byYear = (a: { year: number | null }, b: { year: number | null }) =>
	a.year === b.year ? 0 : a.year === null ? 1 : b.year === null ? -1 : b.year - a.year;

/**
 * The viewer's engagements (also with hidden works), filtered and sorted. `categoryId` null
 * means every category ("Wszystkie" tab).
 */
export function listMyEngagements(
	db: Db,
	viewerId: number,
	categoryId: number | null,
	filters: MyFilters = NO_FILTERS
): MyEngagementRow[] {
	const conditions: (SQL | undefined)[] = [
		eq(engagements.userId, viewerId),
		categoryId !== null ? eq(works.categoryId, categoryId) : undefined,
		filters.statuses.length > 0 ? inArray(engagements.status, filters.statuses) : undefined,
		filters.ratingMin !== null ? gte(engagements.rating, filters.ratingMin) : undefined,
		filters.ratingMax !== null ? lte(engagements.rating, filters.ratingMax) : undefined,
		filters.year !== null
			? and(
					gte(engagements.finishedOn, `${filters.year}-01-01`),
					lte(engagements.finishedOn, `${filters.year}-12-31`)
				)
			: undefined,
		...hasAllTags(filters.tags)
	];
	const order: SQL[] = {
		activity: [desc(lastActivity)],
		rating: [sql`${engagements.rating} is null`, desc(engagements.rating), desc(lastActivity)],
		finished: [
			sql`${engagements.finishedOn} is null`,
			desc(engagements.finishedOn),
			desc(lastActivity)
		],
		title: [asc(works.title)]
	}[filters.sort];

	const rows = db
		.select({
			id: engagements.id,
			status: engagements.status,
			rating: engagements.rating,
			startedOn: engagements.startedOn,
			finishedOn: engagements.finishedOn,
			visibility: engagements.visibility,
			lastActivity,
			workId: works.id,
			title: works.title,
			creator: works.creator,
			year: works.year,
			deletedAt: works.deletedAt,
			categoryName: categories.name
		})
		.from(engagements)
		.innerJoin(works, eq(works.id, engagements.workId))
		.innerJoin(categories, eq(categories.id, works.categoryId))
		.where(and(...conditions))
		.orderBy(...order, desc(engagements.id))
		.all()
		.map(({ workId, title, creator, year, deletedAt, categoryName, ...engagement }) => ({
			...engagement,
			work: { id: workId, title, creator, year, hidden: deletedAt !== null, categoryName }
		}));
	// SQLite cannot sort Polish letters (Ł after Z), so the title order is done here.
	return filters.sort === 'title'
		? rows.sort((a, b) => byPolishTitle({ ...a.work, id: a.id }, { ...b.work, id: b.id }))
		: rows;
}

/**
 * Visible works (of a category, or all when `categoryId` is null) with the viewer's latest
 * status. Sorted by date added (newest first), title (Polish collation) or release year (newest
 * first, unknown last). The status filter matches the viewer's newest engagement, the one shown.
 */
export function listCatalogWorks(
	db: Db,
	viewerId: number,
	categoryId: number | null,
	filters: CatalogFilters = NO_CATALOG_FILTERS
): CatalogRow[] {
	const myStatus = sql<EngagementStatus | null>`(
		select e.status from engagements e
		where e.work_id = "works"."id" and e.user_id = ${viewerId}
		order by e.created_at desc, e.id desc
		limit 1
	)`;
	const statusCondition =
		filters.myStatus === null
			? undefined
			: filters.myStatus === 'none'
				? sql`${myStatus} is null`
				: sql`${myStatus} = ${filters.myStatus}`;
	const rows = db
		.select({
			id: works.id,
			title: works.title,
			creator: works.creator,
			year: works.year,
			categoryName: categories.name,
			myStatus
		})
		.from(works)
		.innerJoin(categories, eq(categories.id, works.categoryId))
		.where(
			and(
				categoryId !== null ? eq(works.categoryId, categoryId) : undefined,
				isNull(works.deletedAt),
				statusCondition,
				...hasAllTags(filters.tags)
			)
		)
		.orderBy(desc(works.createdAt), desc(works.id))
		.all();
	// SQLite cannot sort Polish letters, so title orders (also ties within a year) are done here.
	if (filters.sort === 'title') return rows.sort(byPolishTitle);
	if (filters.sort === 'year') return rows.sort((a, b) => byYear(a, b) || byPolishTitle(a, b));
	return rows;
}
