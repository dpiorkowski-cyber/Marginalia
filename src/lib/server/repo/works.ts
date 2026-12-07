import { and, desc, eq, isNull, or, sql } from 'drizzle-orm';
import type { FieldDefinition, WorkExtra } from '../../catalog.ts';
import { foldText } from '../../text.ts';
import type { Db } from '../db/client.ts';
import { toFtsPhrase, toFtsQuery } from '../fts.ts';
import {
	categories,
	users,
	workRevisions,
	works,
	type RevisionChanges,
	type Work
} from '../db/schema.ts';

// Shared catalog of works. Works are visible to every signed-in user unless hidden (deleted_at).
// Title matching goes through works_fts (ADR-017); duplicates are then confirmed with foldText().

export type NewWork = {
	categoryId: number;
	title: string;
	originalTitle: string | null;
	creator: string | null;
	year: number | null;
	description: string | null;
	extra?: WorkExtra;
};

export type WorkDetails = Work & {
	categoryName: string;
	categoryFields: FieldDefinition[];
	categorySlug: string;
	createdByName: string;
};

export type WorkMatch = {
	id: number;
	title: string;
	originalTitle: string | null;
	year: number | null;
	categoryName: string;
};

export function createWork(db: Db, userId: number, input: NewWork): Work {
	return db
		.insert(works)
		.values({ ...input, extra: input.extra ?? {}, createdBy: userId })
		.returning()
		.get();
}

const TRACKED_FIELDS = [
	'categoryId',
	'title',
	'originalTitle',
	'creator',
	'year',
	'description'
] as const;

/**
 * Field-level difference between two versions of a work, as stored in `work_revisions.changes`.
 * Category fields are reported as `extra.<key>`; a removed value has `to: null`.
 */
export function diffWork(before: Required<NewWork>, after: Required<NewWork>): RevisionChanges {
	const changes: RevisionChanges = {};
	for (const field of TRACKED_FIELDS) {
		if (before[field] !== after[field]) changes[field] = { from: before[field], to: after[field] };
	}
	const keys = new Set([...Object.keys(before.extra), ...Object.keys(after.extra)]);
	for (const key of [...keys].sort()) {
		const from = before.extra[key] ?? null;
		const to = after.extra[key] ?? null;
		if (from !== to) changes[`extra.${key}`] = { from, to };
	}
	return changes;
}

/** Updates a work and records a revision. Returns false (and writes nothing) when nothing changed. */
export function updateWork(
	db: Db,
	userId: number,
	workId: number,
	input: Required<NewWork>,
	now: Date = new Date()
): boolean {
	return db.transaction((tx) => {
		const current = tx.select().from(works).where(eq(works.id, workId)).get();
		if (!current) throw new Error(`Work ${workId} not found`);

		const changes = diffWork(current, input);
		if (Object.keys(changes).length === 0) return false;

		const timestamp = now.toISOString();
		tx.update(works)
			.set({ ...input, updatedAt: timestamp })
			.where(eq(works.id, workId))
			.run();
		tx.insert(workRevisions).values({ workId, userId, changedAt: timestamp, changes }).run();
		return true;
	});
}

export type RevisionEntry = {
	id: number;
	changedAt: string;
	userName: string;
	changes: RevisionChanges;
};

export function listRevisions(db: Db, workId: number): RevisionEntry[] {
	return db
		.select({
			id: workRevisions.id,
			changedAt: workRevisions.changedAt,
			userName: users.displayName,
			changes: workRevisions.changes
		})
		.from(workRevisions)
		.innerJoin(users, eq(users.id, workRevisions.userId))
		.where(eq(workRevisions.workId, workId))
		.orderBy(desc(workRevisions.changedAt), desc(workRevisions.id))
		.all();
}

/** A work with its category and author name. Hidden works only when `includeHidden`. */
export function getWorkDetails(
	db: Db,
	id: number,
	options: { includeHidden?: boolean } = {}
): WorkDetails | undefined {
	const row = db
		.select({
			work: works,
			categoryName: categories.name,
			categorySlug: categories.slug,
			categoryFields: categories.fieldSchema,
			createdByName: users.displayName
		})
		.from(works)
		.innerJoin(categories, eq(categories.id, works.categoryId))
		.innerJoin(users, eq(users.id, works.createdBy))
		.where(
			options.includeHidden ? eq(works.id, id) : and(eq(works.id, id), isNull(works.deletedAt))
		)
		.get();
	if (!row) return undefined;
	return {
		...row.work,
		categoryName: row.categoryName,
		categorySlug: row.categorySlug,
		categoryFields: row.categoryFields,
		createdByName: row.createdByName
	};
}

const TITLE_COLUMNS = ['title', 'original_title'];

/** Visible works whose titles match any of the FTS5 expressions (built by fts.ts helpers). */
function visibleTitles(db: Db, matches: string[], categoryId?: number) {
	const conditions = [
		isNull(works.deletedAt),
		or(
			...matches.map(
				(match) => sql`${works.id} IN (SELECT rowid FROM works_fts WHERE works_fts MATCH ${match})`
			)
		)
	];
	if (categoryId !== undefined) conditions.push(eq(works.categoryId, categoryId));
	return db
		.select({
			id: works.id,
			title: works.title,
			originalTitle: works.originalTitle,
			year: works.year,
			categoryName: categories.name
		})
		.from(works)
		.innerJoin(categories, eq(categories.id, works.categoryId))
		.where(and(...conditions))
		.all();
}

/**
 * Works in the same category whose title or original title equals the given title or
 * original title once case, diacritics and punctuation are ignored.
 */
export function findPossibleDuplicates(
	db: Db,
	input: { categoryId: number; title: string; originalTitle?: string | null; excludeId?: number }
): WorkMatch[] {
	const wanted = new Set(
		[input.title, input.originalTitle]
			.filter((t): t is string => !!t)
			.map(foldText)
			.filter(Boolean)
	);
	const phrases = [input.title, input.originalTitle]
		.map((t) => (t ? toFtsPhrase(t, { columns: TITLE_COLUMNS }) : null))
		.filter((p): p is string => p !== null);
	if (wanted.size === 0 || phrases.length === 0) return [];
	// FTS narrows the candidates; equality of folded titles decides.
	return visibleTitles(db, phrases, input.categoryId).filter(
		(w) =>
			w.id !== input.excludeId &&
			(wanted.has(foldText(w.title)) ||
				(!!w.originalTitle && wanted.has(foldText(w.originalTitle))))
	);
}

/** Title suggestions for autocomplete: every query word must appear in the title (prefix-first). */
export function suggestWorks(db: Db, query: string, limit = 8): WorkMatch[] {
	const match = toFtsQuery(query, { columns: TITLE_COLUMNS });
	if (!match) return [];
	const first = foldText(query).split(' ')[0];

	const scored = visibleTitles(db, [match]).map((w) => ({
		match: w,
		score: foldText(w.title).startsWith(first) ? 0 : 1
	}));
	return scored
		.sort((a, b) => a.score - b.score || a.match.title.localeCompare(b.match.title, 'pl'))
		.slice(0, limit)
		.map((s) => s.match);
}

/** Soft-deletes (hides) or restores a work. Admin-only: callers must use requireAdmin. */
export function setWorkHidden(
	db: Db,
	workId: number,
	hidden: boolean,
	now: Date = new Date()
): void {
	db.update(works)
		.set({ deletedAt: hidden ? now.toISOString() : null })
		.where(eq(works.id, workId))
		.run();
}
