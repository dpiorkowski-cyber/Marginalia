import { and, asc, eq } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import {
	engagementPersonalTags,
	engagements,
	personalTags,
	type PersonalTag
} from '../db/schema.ts';

// Personal tags are visible to their owner only; every function takes `viewerId`.

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

export class NotOwnerError extends Error {
	constructor() {
		super('Engagement or personal tag belongs to another user');
		this.name = 'NotOwnerError';
	}
}

function ownsEngagement(tx: Db | Tx, viewerId: number, engagementId: number): boolean {
	return (
		tx
			.select({ id: engagements.id })
			.from(engagements)
			.where(and(eq(engagements.id, engagementId), eq(engagements.userId, viewerId)))
			.get() !== undefined
	);
}

/** Personal tags of the viewer's own engagement, alphabetically. */
export function listEngagementTags(db: Db, viewerId: number, engagementId: number): PersonalTag[] {
	return db
		.select({ id: personalTags.id, userId: personalTags.userId, name: personalTags.name })
		.from(engagementPersonalTags)
		.innerJoin(personalTags, eq(personalTags.id, engagementPersonalTags.personalTagId))
		.innerJoin(engagements, eq(engagements.id, engagementPersonalTags.engagementId))
		.where(
			and(
				eq(engagementPersonalTags.engagementId, engagementId),
				eq(engagements.userId, viewerId),
				eq(personalTags.userId, viewerId)
			)
		)
		.orderBy(asc(personalTags.name))
		.all();
}

/** Links one personal tag to an engagement; both must belong to the viewer. */
export function linkPersonalTag(
	db: Db | Tx,
	viewerId: number,
	engagementId: number,
	personalTagId: number
): void {
	const tag = db
		.select({ id: personalTags.id })
		.from(personalTags)
		.where(and(eq(personalTags.id, personalTagId), eq(personalTags.userId, viewerId)))
		.get();
	if (!tag || !ownsEngagement(db, viewerId, engagementId)) throw new NotOwnerError();
	db.insert(engagementPersonalTags)
		.values({ engagementId, personalTagId })
		.onConflictDoNothing()
		.run();
}

/**
 * Replaces the personal tags of the viewer's engagement with the given normalized names,
 * creating the viewer's missing tags. Use inside a transaction or on its own.
 */
export function setEngagementTags(
	db: Db | Tx,
	viewerId: number,
	engagementId: number,
	names: string[]
): void {
	if (!ownsEngagement(db, viewerId, engagementId)) throw new NotOwnerError();
	const ids: number[] = [];
	for (const name of names) {
		db.insert(personalTags)
			.values({ userId: viewerId, name })
			.onConflictDoNothing({ target: [personalTags.userId, personalTags.name] })
			.run();
		const tag = db
			.select({ id: personalTags.id })
			.from(personalTags)
			.where(and(eq(personalTags.userId, viewerId), eq(personalTags.name, name)))
			.get();
		if (!tag) throw new Error(`Personal tag not created: ${name}`);
		ids.push(tag.id);
	}
	db.delete(engagementPersonalTags)
		.where(eq(engagementPersonalTags.engagementId, engagementId))
		.run();
	for (const id of ids) linkPersonalTag(db, viewerId, engagementId, id);
}
