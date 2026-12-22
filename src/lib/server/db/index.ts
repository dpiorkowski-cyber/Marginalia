import { DATABASE_PATH } from '$app/env/private';
import { openDatabase, type Db } from './client.ts';

let instance: Db | undefined;

/** App-wide database connection, opened lazily so that `vite build` never touches the file. */
export function getDb(): Db {
	instance ??= openDatabase(DATABASE_PATH);
	return instance;
}

export type { Db };
