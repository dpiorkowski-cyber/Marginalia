import { and, asc, desc, eq, ne } from 'drizzle-orm';
import type { EntryKind, Visibility } from '../../journal.ts';
import type { Db } from '../db/client.ts';
import { engagements, journalEntries, works, type JournalEntry } from '../db/schema.ts';

// Journal entries of the viewer. Every function takes `viewerId` and touches only the viewer's
// own entries; household entries of others are read by dedicated functions.

export type EntryInput = {
	entryDate: string;
	kind: EntryKind;
	bodyMd: string;
	ratingSnapshot: number | null;
	visibility: Visibility;
};

/** Adds an entry to the viewer's own engagement; undefined when the engagement is someone else's. */
export function createEntry(
	db: Db,
	viewerId: number,
	engagementId: number,
	input: EntryInput
): JournalEntry | undefined {
	return db.transaction((tx) => {
		const owned = tx
			.select({ id: engagements.id })
			.from(engagements)
			.where(and(eq(engagements.id, engagementId), eq(engagements.userId, viewerId)))
			.get();
		if (!owned) return undefined;
		return tx
			.insert(journalEntries)
			.values({ ...input, engagementId, userId: viewerId })
			.returning()
			.get();
	});
}

/** Entries of the viewer's own engagement in chronological order. */
export function listEntriesForMyEngagement(
	db: Db,
	viewerId: number,
	engagementId: number
): JournalEntry[] {
	return db
		.select()
		.from(journalEntries)
		.where(and(eq(journalEntries.engagementId, engagementId), eq(journalEntries.userId, viewerId)))
		.orderBy(asc(journalEntries.entryDate), asc(journalEntries.id))
		.all();
}

export type MyEntry = JournalEntry & {
	engagementVisibility: Visibility;
	workTitle: string;
};

/** One of the viewer's own entries, with its engagement's visibility and work title. */
export function getMyEntry(db: Db, viewerId: number, id: number): MyEntry | undefined {
	const row = db
		.select({
			entry: journalEntries,
			engagementVisibility: engagements.visibility,
			workTitle: works.title
		})
		.from(journalEntries)
		.innerJoin(engagements, eq(engagements.id, journalEntries.engagementId))
		.innerJoin(works, eq(works.id, engagements.workId))
		.where(and(eq(journalEntries.id, id), eq(journalEntries.userId, viewerId)))
		.get();
	if (!row) return undefined;
	return { ...row.entry, engagementVisibility: row.engagementVisibility, workTitle: row.workTitle };
}

/** Updates the viewer's own entry; false for anyone else's. */
export function updateEntry(
	db: Db,
	viewerId: number,
	id: number,
	input: EntryInput,
	now: Date = new Date()
): boolean {
	const updated = db
		.update(journalEntries)
		.set({ ...input, updatedAt: now.toISOString() })
		.where(and(eq(journalEntries.id, id), eq(journalEntries.userId, viewerId)))
		.returning({ id: journalEntries.id })
		.get();
	return updated !== undefined;
}

/** Deletes the viewer's own entry; returns its engagement id, undefined for anyone else's. */
export function deleteEntry(db: Db, viewerId: number, id: number): number | undefined {
	return db
		.delete(journalEntries)
		.where(and(eq(journalEntries.id, id), eq(journalEntries.userId, viewerId)))
		.returning({ engagementId: journalEntries.engagementId })
		.get()?.engagementId;
}

/** Effective visibility of an entry: the stricter of the entry's and its engagement's. */
export function effectiveVisibility(entry: Visibility, engagement: Visibility): Visibility {
	return entry === 'household' && engagement === 'household' ? 'household' : 'private';
}

export type HouseholdEntry = Pick<
	JournalEntry,
	'id' | 'engagementId' | 'entryDate' | 'kind' | 'ratingSnapshot' | 'visibility' | 'bodyMd'
>;

/**
 * Other users' entries about a work whose effective visibility is household: both the entry
 * and its engagement must be shared.
 */
export function listHouseholdEntriesForWork(
	db: Db,
	viewerId: number,
	workId: number
): HouseholdEntry[] {
	return db
		.select({
			id: journalEntries.id,
			engagementId: journalEntries.engagementId,
			entryDate: journalEntries.entryDate,
			kind: journalEntries.kind,
			ratingSnapshot: journalEntries.ratingSnapshot,
			visibility: journalEntries.visibility,
			bodyMd: journalEntries.bodyMd
		})
		.from(journalEntries)
		.innerJoin(engagements, eq(engagements.id, journalEntries.engagementId))
		.where(
			and(
				eq(engagements.workId, workId),
				ne(journalEntries.userId, viewerId),
				eq(engagements.userId, journalEntries.userId),
				eq(engagements.visibility, 'household'),
				eq(journalEntries.visibility, 'household')
			)
		)
		.orderBy(asc(journalEntries.entryDate), asc(journalEntries.id))
		.all();
}

export type RecentEntry = JournalEntry & { workTitle: string };

/** The viewer's latest entries (by entry date, then creation), newest first. */
export function listMyRecentEntries(db: Db, viewerId: number, limit = 10): RecentEntry[] {
	return db
		.select({ entry: journalEntries, workTitle: works.title })
		.from(journalEntries)
		.innerJoin(engagements, eq(engagements.id, journalEntries.engagementId))
		.innerJoin(works, eq(works.id, engagements.workId))
		.where(eq(journalEntries.userId, viewerId))
		.orderBy(desc(journalEntries.entryDate), desc(journalEntries.id))
		.limit(limit)
		.all()
		.map((row) => ({ ...row.entry, workTitle: row.workTitle }));
}
