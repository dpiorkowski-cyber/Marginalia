import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import * as schema from './schema.ts';

export const DEFAULT_DATABASE_PATH = './data/marginalia.db';

export type Db = BetterSQLite3Database<typeof schema> & { $client: Database.Database };

/**
 * Opens a SQLite database with the pragmas the app relies on.
 * Pure function (no env access) so it can be used by the app, CLI scripts and tests.
 */
export function openDatabase(path: string = DEFAULT_DATABASE_PATH): Db {
	const inMemory = path === ':memory:';
	if (!inMemory) {
		mkdirSync(dirname(path), { recursive: true });
	}

	const sqlite = new Database(path);
	sqlite.pragma('foreign_keys = ON');
	if (!inMemory) {
		// WAL is not available for in-memory databases.
		sqlite.pragma('journal_mode = WAL');
		sqlite.pragma('synchronous = NORMAL');
	}
	sqlite.pragma('busy_timeout = 5000');

	return drizzle({ client: sqlite, schema });
}
