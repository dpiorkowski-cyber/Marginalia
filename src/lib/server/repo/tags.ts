import { and, asc, eq } from 'drizzle-orm';
import { foldText } from '../../text.ts';
import type { Db } from '../db/client.ts';
import { tags, workTags, type Tag } from '../db/schema.ts';

// Shared tags (genre, mood, theme). Names must already be normalized (normalizeTagName).

export type WorkTag = Pick<Tag, 'id' | 'name' | 'tagGroup'>;

/** Attaches tags to a work, creating missing tags. Already attached tags are ignored. */
export function addTagsToWork(db: Db, workId: number, userId: number, names: string[]): void {
	if (names.length === 0) return;
	db.transaction((tx) => {
		for (const name of names) {
			tx.insert(tags).values({ name }).onConflictDoNothing({ target: tags.name }).run();
			const tag = tx.select({ id: tags.id }).from(tags).where(eq(tags.name, name)).get();
			if (!tag) throw new Error(`Tag not created: ${name}`);
			tx.insert(workTags)
				.values({ workId, tagId: tag.id, addedBy: userId })
				.onConflictDoNothing()
				.run();
		}
	});
}

export function removeTagFromWork(db: Db, workId: number, tagId: number): boolean {
	const result = db
		.delete(workTags)
		.where(and(eq(workTags.workId, workId), eq(workTags.tagId, tagId)))
		.run();
	return result.changes > 0;
}

export function listWorkTags(db: Db, workId: number): WorkTag[] {
	return db
		.select({ id: tags.id, name: tags.name, tagGroup: tags.tagGroup })
		.from(workTags)
		.innerJoin(tags, eq(tags.id, workTags.tagId))
		.where(eq(workTags.workId, workId))
		.orderBy(asc(tags.name))
		.all();
}

/** Tag names matching the query (ignoring diacritics), prefix matches first. */
export function suggestTags(db: Db, query: string, limit = 10): string[] {
	const q = foldText(query);
	if (q === '') return [];
	const all = db.select({ name: tags.name }).from(tags).all();
	return all
		.map((t) => ({ name: t.name, folded: foldText(t.name) }))
		.filter((t) => t.folded.includes(q))
		.sort(
			(a, b) =>
				Number(!a.folded.startsWith(q)) - Number(!b.folded.startsWith(q)) ||
				a.name.localeCompare(b.name, 'pl')
		)
		.slice(0, limit)
		.map((t) => t.name);
}
