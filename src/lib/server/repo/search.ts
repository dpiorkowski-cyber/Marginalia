import { and, desc, eq, gte, inArray, isNull, lte, or, sql, type SQL } from 'drizzle-orm';
import type { EngagementStatus, Visibility } from '../../journal.ts';
import type { SearchQuery } from '../../search-query.ts';
import { makeSnippet, type Snippet } from '../../snippet.ts';
import type { Db } from '../db/client.ts';
import { categories, engagements, journalEntries, works } from '../db/schema.ts';
import { toFtsQuery } from '../fts.ts';
import { lastActivity } from './browse.ts';

// Search page (SPEC 4.4, ADR-018). Notes are searched only among the viewer's own entries, in both
// scopes: other people's notes (private or household) never affect or appear in results.

export const SEARCH_LIMIT = 100;
export const NOTES_PER_WORK = 3;

export type SearchEngagement = {
	id: number;
	status: EngagementStatus;
	rating: number | null;
	startedOn: string | null;
	finishedOn: string | null;
	visibility: Visibility;
};

export type SearchNote = { id: number; engagementId: number; entryDate: string; snippet: Snippet };

export type SearchResult = {
	work: {
		id: number;
		title: string;
		originalTitle: string | null;
		creator: string | null;
		year: number | null;
		categoryName: string;
		hidden: boolean;
	};
	/** The viewer's engagements: the matching ones ("mine"), or all of them ("all"). */
	engagements: SearchEngagement[];
	/** The viewer's notes that match the text, newest first, at most NOTES_PER_WORK. */
	notes: SearchNote[];
};

export type SearchOutcome = { results: SearchResult[]; truncated: boolean };

const workColumns = {
	workId: works.id,
	title: works.title,
	originalTitle: works.originalTitle,
	creator: works.creator,
	year: works.year,
	deletedAt: works.deletedAt,
	categoryName: categories.name
};

const engagementColumns = {
	id: engagements.id,
	status: engagements.status,
	rating: engagements.rating,
	startedOn: engagements.startedOn,
	finishedOn: engagements.finishedOn,
	visibility: engagements.visibility
};

/** The work has every one of the given shared tags. */
function hasAllTags(tagNames: string[]): SQL[] {
	return tagNames.map(
		(name) => sql`exists (
			select 1 from work_tags wt join tags t on t.id = wt.tag_id
			where wt.work_id = ${works.id} and t.name = ${name}
		)`
	);
}

const worksMatching = (match: string) =>
	sql`${works.id} in (select rowid from works_fts where works_fts match ${match})`;

const myNoteIdsMatching = (match: string) =>
	sql`select rowid from journal_fts where journal_fts match ${match}`;

function workConditions(query: SearchQuery): (SQL | undefined)[] {
	return [
		query.category !== null ? eq(categories.slug, query.category) : undefined,
		...hasAllTags(query.tags)
	];
}

/** The viewer's engagements that match the "only mine" filters and text. */
function findMine(db: Db, viewerId: number, query: SearchQuery, match: string | null) {
	const conditions: (SQL | undefined)[] = [
		eq(engagements.userId, viewerId),
		...workConditions(query),
		query.status !== null ? eq(engagements.status, query.status) : undefined,
		query.ratingMin !== null ? gte(engagements.rating, query.ratingMin) : undefined,
		query.ratingMax !== null ? lte(engagements.rating, query.ratingMax) : undefined
	];
	if (query.from !== null || query.to !== null) {
		const lo = query.from ?? '0000-01-01';
		const hi = query.to ?? '9999-12-31';
		conditions.push(
			or(
				and(gte(engagements.startedOn, lo), lte(engagements.startedOn, hi)),
				and(gte(engagements.finishedOn, lo), lte(engagements.finishedOn, hi)),
				sql`exists (
					select 1 from journal_entries je
					where je.engagement_id = ${engagements.id} and je.user_id = ${viewerId}
						and je.entry_date between ${lo} and ${hi}
				)`
			)
		);
	}
	if (match !== null) {
		conditions.push(
			or(
				worksMatching(match),
				sql`exists (
					select 1 from journal_entries je
					where je.engagement_id = ${engagements.id} and je.user_id = ${viewerId}
						and je.id in (${myNoteIdsMatching(match)})
				)`
			)
		);
	}
	return db
		.select({ ...workColumns, engagement: engagementColumns, lastActivity })
		.from(engagements)
		.innerJoin(works, eq(works.id, engagements.workId))
		.innerJoin(categories, eq(categories.id, works.categoryId))
		.where(and(...conditions))
		.orderBy(desc(engagements.createdAt), desc(engagements.id))
		.all();
}

/**
 * Visible catalog works matching category, tags, the viewer's status (if given) and text
 * (work fields or the viewer's notes).
 */
function findAll(db: Db, viewerId: number, query: SearchQuery, match: string | null) {
	const conditions: (SQL | undefined)[] = [
		isNull(works.deletedAt),
		...workConditions(query),
		query.status !== null
			? sql`exists (
				select 1 from engagements e
				where e.work_id = ${works.id} and e.user_id = ${viewerId} and e.status = ${query.status}
			)`
			: undefined
	];
	if (match !== null) {
		conditions.push(
			or(
				worksMatching(match),
				sql`${works.id} in (
					select e.work_id from engagements e
					join journal_entries je on je.engagement_id = e.id
					where e.user_id = ${viewerId} and je.user_id = ${viewerId}
						and je.id in (${myNoteIdsMatching(match)})
				)`
			)
		);
	}
	return db
		.select({ ...workColumns, createdAt: works.createdAt })
		.from(works)
		.innerJoin(categories, eq(categories.id, works.categoryId))
		.where(and(...conditions))
		.all();
}

function toWork(row: WorkRow): SearchResult['work'] {
	return {
		id: row.workId,
		title: row.title,
		originalTitle: row.originalTitle,
		creator: row.creator,
		year: row.year,
		categoryName: row.categoryName,
		hidden: row.deletedAt !== null
	};
}

type WorkRow = {
	workId: number;
	title: string;
	originalTitle: string | null;
	creator: string | null;
	year: number | null;
	deletedAt: string | null;
	categoryName: string;
};

/**
 * Runs a search for the viewer. An empty query (see hasCriteria) should not reach here.
 * Newest first: "mine" by the latest activity of the matching engagements, "all" by the date
 * the work was added; ties by Polish title.
 */
export function search(db: Db, viewerId: number, query: SearchQuery): SearchOutcome {
	const match = query.text ? toFtsQuery(query.text) : null;
	// Text without searchable words (e.g. only punctuation) matches nothing.
	if (query.text && match === null) return { results: [], truncated: false };

	const byWork = new Map<number, SearchResult>();
	const newest = new Map<number, string>();
	if (query.scope === 'mine') {
		for (const row of findMine(db, viewerId, query, match)) {
			const result = byWork.get(row.workId) ?? { work: toWork(row), engagements: [], notes: [] };
			result.engagements.push(row.engagement);
			byWork.set(row.workId, result);
			const current = newest.get(row.workId);
			if (current === undefined || row.lastActivity > current) {
				newest.set(row.workId, row.lastActivity);
			}
		}
	} else {
		for (const row of findAll(db, viewerId, query, match)) {
			byWork.set(row.workId, { work: toWork(row), engagements: [], notes: [] });
			newest.set(row.workId, row.createdAt);
		}
	}

	const key = (r: SearchResult) => newest.get(r.work.id) ?? '';
	const sorted = [...byWork.values()].sort(
		(a, b) =>
			key(b).localeCompare(key(a)) ||
			a.work.title.localeCompare(b.work.title, 'pl') ||
			a.work.id - b.work.id
	);
	const results = sorted.slice(0, SEARCH_LIMIT);
	if (results.length === 0) return { results, truncated: false };

	if (query.scope === 'all') {
		const mine = db
			.select({ ...engagementColumns, workId: engagements.workId })
			.from(engagements)
			.where(
				and(
					eq(engagements.userId, viewerId),
					inArray(
						engagements.workId,
						results.map((r) => r.work.id)
					)
				)
			)
			.orderBy(desc(engagements.createdAt), desc(engagements.id))
			.all();
		for (const { workId, ...engagement } of mine) byWork.get(workId)?.engagements.push(engagement);
	}

	if (match !== null) attachNotes(db, viewerId, results, match, query.text);
	return { results, truncated: sorted.length > results.length };
}

function attachNotes(
	db: Db,
	viewerId: number,
	results: SearchResult[],
	match: string,
	text: string
): void {
	const workOf = new Map<number, SearchResult>();
	for (const result of results) {
		for (const engagement of result.engagements) workOf.set(engagement.id, result);
	}
	if (workOf.size === 0) return;
	const notes = db
		.select({
			id: journalEntries.id,
			engagementId: journalEntries.engagementId,
			entryDate: journalEntries.entryDate,
			bodyMd: journalEntries.bodyMd
		})
		.from(journalEntries)
		.where(
			and(
				eq(journalEntries.userId, viewerId),
				inArray(journalEntries.engagementId, [...workOf.keys()]),
				sql`${journalEntries.id} in (${myNoteIdsMatching(match)})`
			)
		)
		.orderBy(desc(journalEntries.entryDate), desc(journalEntries.id))
		.all();
	for (const note of notes) {
		const result = workOf.get(note.engagementId);
		if (!result || result.notes.length >= NOTES_PER_WORK) continue;
		result.notes.push({
			id: note.id,
			engagementId: note.engagementId,
			entryDate: note.entryDate,
			snippet: makeSnippet(note.bodyMd, text)
		});
	}
}
