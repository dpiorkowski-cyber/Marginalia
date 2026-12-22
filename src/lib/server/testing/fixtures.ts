import type { Db } from '../db/client.ts';
import { categories } from '../db/schema.ts';
import { seedCatalog } from '../db/seed.ts';
import { createUser } from '../repo/users.ts';
import { eq } from 'drizzle-orm';

/** Seeds categories/tags and creates an admin (ala) and a regular user (bob). For tests only. */
export function seedBasics(db: Db) {
	seedCatalog(db);
	const admin = createUser(db, { username: 'ala', displayName: 'Ala', passwordHash: 'h' });
	const user = createUser(db, { username: 'bob', displayName: 'Bob', passwordHash: 'h' });
	const category = (slug: string) => {
		const row = db.select().from(categories).where(eq(categories.slug, slug)).get();
		if (!row) throw new Error(`No category ${slug}`);
		return row;
	};
	return { admin, user, category };
}
