import { asc, count, eq, isNull } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { categories, engagements, works, type Category } from '../db/schema.ts';

// Categories are global and visible to every signed-in user.

export function listCategories(db: Db): Category[] {
	return db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.id)).all();
}

export function getCategory(db: Db, id: number): Category | undefined {
	return db.select().from(categories).where(eq(categories.id, id)).get();
}

export function getCategoryBySlug(db: Db, slug: string): Category | undefined {
	return db.select().from(categories).where(eq(categories.slug, slug)).get();
}

/** Number of the viewer's engagements per category id (all statuses, hidden works included). */
export function countMyEngagementsByCategory(db: Db, viewerId: number): Map<number, number> {
	const rows = db
		.select({ categoryId: works.categoryId, total: count() })
		.from(engagements)
		.innerJoin(works, eq(works.id, engagements.workId))
		.where(eq(engagements.userId, viewerId))
		.groupBy(works.categoryId)
		.all();
	return new Map(rows.map((row) => [row.categoryId, row.total]));
}

/** Number of visible (not hidden) works per category id. */
export function countCatalogWorksByCategory(db: Db): Map<number, number> {
	const rows = db
		.select({ categoryId: works.categoryId, total: count() })
		.from(works)
		.where(isNull(works.deletedAt))
		.groupBy(works.categoryId)
		.all();
	return new Map(rows.map((row) => [row.categoryId, row.total]));
}
