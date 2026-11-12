import { openDatabase, type Db } from '../db/client.ts';
import { runMigrations } from '../db/migrate.ts';

/** Fresh in-memory database with all migrations applied. For tests only. */
export function createTestDb(): Db {
	const db = openDatabase(':memory:');
	if (!runMigrations(db)) {
		throw new Error('No migrations found; run `npm run db:generate` first.');
	}
	return db;
}
