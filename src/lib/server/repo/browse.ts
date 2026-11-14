import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import type { EngagementStatus, Visibility } from '../../journal.ts';
import type { Db } from '../db/client.ts';
import { engagements, journalEntries, works } from '../db/schema.ts';

// Category view. Personal data is always filtered by `viewerId`.

export type MyEngagementRow = {
	id: number;
	status: EngagementStatus;
	rating: number | null;
	startedOn: string | null;
	finishedOn: string | null;
	visibility: Visibility;
	/** Latest of start, finish and newest entry; the creation day when there is none. */
	lastActivity: string;
	work: { id: number; title: string; creator: string | null; year: number | null; hidden: boolean };
};

export type CatalogRow = {
	id: number;
	title: string;
	creator: string | null;
	year: number | null;
	/** Status of the viewer's newest engagement with the work, if any. */
	myStatus: EngagementStatus | null;
};

const lastEntryDate = sql<string | null>`(
	select max(${journalEntries.entryDate}) from ${journalEntries}
	where ${journalEntries.engagementId} = ${engagements.id}
)`;

/** The viewer's engagements in a category (also with hidden works), most recently active first. */
export function listMyEngagementsInCategory(
	db: Db,
	viewerId: number,
	categoryId: number
): MyEngagementRow[] {
	const lastActivity = sql<string>`coalesce(
		nullif(max(
			coalesce(${lastEntryDate}, ''),
			coalesce(${engagements.startedOn}, ''),
			coalesce(${engagements.finishedOn}, '')
		), ''),
		substr(${engagements.createdAt}, 1, 10)
	)`;
	return db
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
			deletedAt: works.deletedAt
		})
		.from(engagements)
		.innerJoin(works, eq(works.id, engagements.workId))
		.where(and(eq(engagements.userId, viewerId), eq(works.categoryId, categoryId)))
		.orderBy(desc(lastActivity), desc(engagements.id))
		.all()
		.map(({ workId, title, creator, year, deletedAt, ...engagement }) => ({
			...engagement,
			work: { id: workId, title, creator, year, hidden: deletedAt !== null }
		}));
}

/** Visible works of a category, by title (Polish collation), with the viewer's latest status. */
export function listCatalogWorks(db: Db, viewerId: number, categoryId: number): CatalogRow[] {
	// Written out with explicit table names: in a single-table query Drizzle renders `works.id`
	// unqualified, which inside this subquery would mean `engagements.id`.
	const myStatus = sql<EngagementStatus | null>`(
		select e.status from engagements e
		where e.work_id = "works"."id" and e.user_id = ${viewerId}
		order by e.created_at desc, e.id desc
		limit 1
	)`;
	return db
		.select({
			id: works.id,
			title: works.title,
			creator: works.creator,
			year: works.year,
			myStatus
		})
		.from(works)
		.where(and(eq(works.categoryId, categoryId), isNull(works.deletedAt)))
		.all()
		.sort((a, b) => a.title.localeCompare(b.title, 'pl') || a.id - b.id);
}
