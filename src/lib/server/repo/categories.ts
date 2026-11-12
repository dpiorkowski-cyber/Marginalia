import { asc, eq } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { categories, type Category } from '../db/schema.ts';

// Categories are global and visible to every signed-in user.

export function listCategories(db: Db): Category[] {
	return db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.id)).all();
}

export function getCategory(db: Db, id: number): Category | undefined {
	return db.select().from(categories).where(eq(categories.id, id)).get();
}
