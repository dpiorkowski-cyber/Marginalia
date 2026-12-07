import { and, asc, desc, eq, ne } from 'drizzle-orm';
import { isFinishedStatus } from '../../engagement-rules.ts';
import type { EngagementStatus } from '../../journal.ts';
import type { EngagementFields } from '../../engagement-rules.ts';
import type { Db } from '../db/client.ts';
import { setEngagementTags } from './personal-tags.ts';
import { categories, engagements, users, works, type Engagement } from '../db/schema.ts';

// Every function takes `viewerId`; personal data of other users is never returned here
// (household visibility is handled by dedicated functions).

export type NewEngagement = { workId: number; status: EngagementStatus };

/**
 * Starts a new engagement of the viewer with a work. Starting "in progress" sets `started_on`
 * to today; starting as completed or dropped sets `finished_on` to today.
 */
export function createEngagement(
	db: Db,
	viewerId: number,
	input: NewEngagement,
	today: string
): Engagement {
	return db
		.insert(engagements)
		.values({
			userId: viewerId,
			workId: input.workId,
			status: input.status,
			startedOn: input.status === 'in_progress' ? today : null,
			finishedOn: isFinishedStatus(input.status) ? today : null
		})
		.returning()
		.get();
}

/** The viewer's own engagements with a work, newest first. */
export function listMyEngagementsForWork(db: Db, viewerId: number, workId: number): Engagement[] {
	return db
		.select()
		.from(engagements)
		.where(and(eq(engagements.userId, viewerId), eq(engagements.workId, workId)))
		.orderBy(desc(engagements.createdAt), desc(engagements.id))
		.all();
}

export type EngagementDetails = Engagement & {
	work: { id: number; title: string; year: number | null; categoryName: string; hidden: boolean };
};

/** One of the viewer's own engagements with its work; undefined for anyone else's. */
export function getMyEngagement(
	db: Db,
	viewerId: number,
	id: number
): EngagementDetails | undefined {
	const row = db
		.select({
			engagement: engagements,
			workTitle: works.title,
			workYear: works.year,
			workDeletedAt: works.deletedAt,
			categoryName: categories.name
		})
		.from(engagements)
		.innerJoin(works, eq(works.id, engagements.workId))
		.innerJoin(categories, eq(categories.id, works.categoryId))
		.where(and(eq(engagements.id, id), eq(engagements.userId, viewerId)))
		.get();
	if (!row) return undefined;
	return {
		...row.engagement,
		work: {
			id: row.engagement.workId,
			title: row.workTitle,
			year: row.workYear,
			categoryName: row.categoryName,
			hidden: row.workDeletedAt !== null
		}
	};
}

/**
 * Updates the viewer's own engagement and replaces its personal tags, atomically.
 * Fields must already be resolved by `resolveEngagementFields`. Returns false for anyone else's.
 */
export function updateEngagement(
	db: Db,
	viewerId: number,
	id: number,
	fields: EngagementFields,
	tagNames: string[],
	now: Date = new Date()
): boolean {
	return db.transaction((tx) => {
		const updated = tx
			.update(engagements)
			.set({ ...fields, updatedAt: now.toISOString() })
			.where(and(eq(engagements.id, id), eq(engagements.userId, viewerId)))
			.returning({ id: engagements.id })
			.get();
		if (!updated) return false;
		setEngagementTags(tx, viewerId, id, tagNames);
		return true;
	});
}

/**
 * Shares the viewer's own engagement with the household (visibility only; entries keep their
 * own visibility, so private entries stay private). Returns false for anyone else's.
 */
export function shareEngagement(
	db: Db,
	viewerId: number,
	id: number,
	now: Date = new Date()
): boolean {
	const updated = db
		.update(engagements)
		.set({ visibility: 'household', updatedAt: now.toISOString() })
		.where(and(eq(engagements.id, id), eq(engagements.userId, viewerId)))
		.returning({ id: engagements.id })
		.get();
	return updated !== undefined;
}

/** Deletes the viewer's own engagement with all its entries. Returns false for anyone else's. */
export function deleteEngagement(db: Db, viewerId: number, id: number): boolean {
	const deleted = db
		.delete(engagements)
		.where(and(eq(engagements.id, id), eq(engagements.userId, viewerId)))
		.returning({ id: engagements.id })
		.get();
	return deleted !== undefined;
}

export type HouseholdEngagement = Pick<
	Engagement,
	'id' | 'status' | 'rating' | 'startedOn' | 'finishedOn' | 'visibility'
> & { userName: string };

/**
 * Other users' engagements with a work that they share with the household. Personal tags are
 * never included.
 */
export function listHouseholdEngagementsForWork(
	db: Db,
	viewerId: number,
	workId: number
): HouseholdEngagement[] {
	return db
		.select({
			id: engagements.id,
			status: engagements.status,
			rating: engagements.rating,
			startedOn: engagements.startedOn,
			finishedOn: engagements.finishedOn,
			visibility: engagements.visibility,
			userName: users.displayName
		})
		.from(engagements)
		.innerJoin(users, eq(users.id, engagements.userId))
		.where(
			and(
				eq(engagements.workId, workId),
				ne(engagements.userId, viewerId),
				eq(engagements.visibility, 'household')
			)
		)
		.orderBy(asc(users.displayName), desc(engagements.createdAt), desc(engagements.id))
		.all();
}

export type InProgressItem = {
	id: number;
	startedOn: string | null;
	work: { id: number; title: string; categoryName: string; hidden: boolean };
};

/** The viewer's in-progress engagements, most recently updated first. */
export function listMyInProgress(db: Db, viewerId: number): InProgressItem[] {
	return db
		.select({
			id: engagements.id,
			startedOn: engagements.startedOn,
			workId: works.id,
			title: works.title,
			deletedAt: works.deletedAt,
			categoryName: categories.name
		})
		.from(engagements)
		.innerJoin(works, eq(works.id, engagements.workId))
		.innerJoin(categories, eq(categories.id, works.categoryId))
		.where(and(eq(engagements.userId, viewerId), eq(engagements.status, 'in_progress')))
		.orderBy(desc(engagements.updatedAt), desc(engagements.id))
		.all()
		.map((row) => ({
			id: row.id,
			startedOn: row.startedOn,
			work: {
				id: row.workId,
				title: row.title,
				categoryName: row.categoryName,
				hidden: row.deletedAt !== null
			}
		}));
}
