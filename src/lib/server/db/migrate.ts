import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { DEFAULT_DATABASE_PATH, openDatabase, type Db } from './client.ts';

export const MIGRATIONS_FOLDER = './drizzle';

/**
 * Applies pending Drizzle migrations. Returns false when there are no migrations yet
 * (the journal is created by `pnpm db:generate`).
 */
export function runMigrations(db: Db, migrationsFolder: string = MIGRATIONS_FOLDER): boolean {
	if (!existsSync(join(migrationsFolder, 'meta', '_journal.json'))) {
		return false;
	}
	migrate(db, { migrationsFolder });
	return true;
}

// CLI: `pnpm db:migrate`, and the first step of the container start (SKRYPTY/container/entrypoint.sh).
// A missing migrations folder is an error, so the server never starts on an empty schema.
if (import.meta.main) {
	const path = process.env.DATABASE_PATH || DEFAULT_DATABASE_PATH;
	const db = openDatabase(path);
	try {
		if (!runMigrations(db)) {
			console.error(`No migrations found in ${MIGRATIONS_FOLDER}.`);
			process.exitCode = 1;
		} else {
			console.log(`Migrations applied to ${path}`);
		}
	} finally {
		db.$client.close();
	}
}
