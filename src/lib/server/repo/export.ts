import { and, asc, eq, inArray } from 'drizzle-orm';
import type { WorkExtra } from '../../catalog.ts';
import { todayIso } from '../../dates.ts';
import type { Messages } from '../../i18n/types.ts';
import type { EngagementStatus, EntryKind, Visibility } from '../../journal.ts';
import type { Db } from '../db/client.ts';
import {
	categories,
	engagementPersonalTags,
	engagements,
	journalEntries,
	personalTags,
	tags,
	users,
	workTags,
	works
} from '../db/schema.ts';

// "Export my data" (SPEC 4.7): the viewer's engagements with the work data, journal entries and
// personal tags. Only rows of `viewerId`, whatever their visibility; other users' data never.

export const EXPORT_FORMAT = 'marginalia-export';
export const EXPORT_VERSION = 1;

export type ExportedEntry = {
	id: number;
	entryDate: string;
	kind: EntryKind;
	bodyMd: string;
	ratingSnapshot: number | null;
	visibility: Visibility;
	createdAt: string;
	updatedAt: string;
};

export type ExportedEngagement = {
	id: number;
	status: EngagementStatus;
	rating: number | null;
	startedOn: string | null;
	finishedOn: string | null;
	visibility: Visibility;
	createdAt: string;
	updatedAt: string;
	work: {
		id: number;
		title: string;
		originalTitle: string | null;
		creator: string | null;
		year: number | null;
		description: string | null;
		category: { slug: string; name: string };
		extra: WorkExtra;
		/** Shared (household) tags of the work. */
		tags: string[];
		/** Hidden by an admin; the engagement is still mine. */
		hidden: boolean;
	};
	personalTags: string[];
	entries: ExportedEntry[];
};

export type UserExport = {
	format: typeof EXPORT_FORMAT;
	version: typeof EXPORT_VERSION;
	generatedAt: string;
	user: { username: string; displayName: string };
	/** All of the viewer's personal tags, also those no engagement uses any more. */
	personalTags: string[];
	engagements: ExportedEngagement[];
};

/** Everything the viewer has written, as one JSON-ready object. */
export function exportUserData(db: Db, viewerId: number, now: Date = new Date()): UserExport {
	const user = db
		.select({ username: users.username, displayName: users.displayName })
		.from(users)
		.where(eq(users.id, viewerId))
		.get();
	if (!user) throw new Error(`No user ${viewerId}`);

	const rows = db
		.select({
			engagement: engagements,
			work: works,
			categorySlug: categories.slug,
			categoryName: categories.name
		})
		.from(engagements)
		.innerJoin(works, eq(works.id, engagements.workId))
		.innerJoin(categories, eq(categories.id, works.categoryId))
		.where(eq(engagements.userId, viewerId))
		.orderBy(asc(engagements.createdAt), asc(engagements.id))
		.all();

	const entries = db
		.select({ entry: journalEntries })
		.from(journalEntries)
		.innerJoin(engagements, eq(engagements.id, journalEntries.engagementId))
		.where(and(eq(journalEntries.userId, viewerId), eq(engagements.userId, viewerId)))
		.orderBy(asc(journalEntries.entryDate), asc(journalEntries.createdAt), asc(journalEntries.id))
		.all();

	const personalLinks = db
		.select({ engagementId: engagementPersonalTags.engagementId, name: personalTags.name })
		.from(engagementPersonalTags)
		.innerJoin(personalTags, eq(personalTags.id, engagementPersonalTags.personalTagId))
		.innerJoin(engagements, eq(engagements.id, engagementPersonalTags.engagementId))
		.where(and(eq(personalTags.userId, viewerId), eq(engagements.userId, viewerId)))
		.orderBy(asc(personalTags.name))
		.all();

	const workIds = [...new Set(rows.map((r) => r.work.id))];
	const sharedLinks =
		workIds.length === 0
			? []
			: db
					.select({ workId: workTags.workId, name: tags.name })
					.from(workTags)
					.innerJoin(tags, eq(tags.id, workTags.tagId))
					.where(inArray(workTags.workId, workIds))
					.orderBy(asc(tags.name))
					.all();

	const allPersonalTags = db
		.select({ name: personalTags.name })
		.from(personalTags)
		.where(eq(personalTags.userId, viewerId))
		.orderBy(asc(personalTags.name))
		.all()
		.map((t) => t.name);

	const groupBy = <T, V>(items: T[], key: (item: T) => number, value: (item: T) => V) => {
		const map = new Map<number, V[]>();
		for (const item of items) {
			const list = map.get(key(item)) ?? [];
			list.push(value(item));
			map.set(key(item), list);
		}
		return map;
	};
	const entriesBy = groupBy(
		entries,
		(r) => r.entry.engagementId,
		({ entry }): ExportedEntry => ({
			id: entry.id,
			entryDate: entry.entryDate,
			kind: entry.kind,
			bodyMd: entry.bodyMd,
			ratingSnapshot: entry.ratingSnapshot,
			visibility: entry.visibility,
			createdAt: entry.createdAt,
			updatedAt: entry.updatedAt
		})
	);
	const personalBy = groupBy(
		personalLinks,
		(r) => r.engagementId,
		(r) => r.name
	);
	const sharedBy = groupBy(
		sharedLinks,
		(r) => r.workId,
		(r) => r.name
	);

	return {
		format: EXPORT_FORMAT,
		version: EXPORT_VERSION,
		generatedAt: now.toISOString(),
		user,
		personalTags: allPersonalTags,
		engagements: rows.map(({ engagement: e, work: w, categorySlug, categoryName }) => ({
			id: e.id,
			status: e.status,
			rating: e.rating,
			startedOn: e.startedOn,
			finishedOn: e.finishedOn,
			visibility: e.visibility,
			createdAt: e.createdAt,
			updatedAt: e.updatedAt,
			work: {
				id: w.id,
				title: w.title,
				originalTitle: w.originalTitle,
				creator: w.creator,
				year: w.year,
				description: w.description,
				category: { slug: categorySlug, name: categoryName },
				extra: w.extra,
				tags: sharedBy.get(w.id) ?? [],
				hidden: w.deletedAt !== null
			},
			personalTags: personalBy.get(e.id) ?? [],
			entries: entriesBy.get(e.id) ?? []
		}))
	};
}

/** `marginalia-eksport-ala-20261208.json`; the date in the household's time zone. */
export function exportFileName(t: Messages, username: string, now: Date = new Date()): string {
	return `marginalia-${t.files.export}-${username}-${todayIso(now).replaceAll('-', '')}.json`;
}
