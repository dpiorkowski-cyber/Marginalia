import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDatabase } from './client.ts';

// The container start runs these two CLIs before the server (SKRYPTY/container/entrypoint.sh), on every
// start, against the same database file. They must be safe to repeat.

function runCli(script: string, databasePath: string) {
	return spawnSync(process.execPath, [script], {
		env: { ...process.env, DATABASE_PATH: databasePath },
		encoding: 'utf8'
	});
}

describe('container start: migrate and seed CLIs', () => {
	let dir: string;
	let databasePath: string;

	beforeEach(() => {
		dir = mkdtempSync(join(tmpdir(), 'marginalia-start-'));
		databasePath = join(dir, 'data', 'marginalia.db');
	});

	afterEach(() => {
		rmSync(dir, { recursive: true, force: true });
	});

	it('creates the schema and catalog on a new file and is safe to run again', () => {
		for (let start = 0; start < 2; start++) {
			const migrate = runCli('src/lib/server/db/migrate.ts', databasePath);
			expect(migrate.status, migrate.stderr).toBe(0);
			const seed = runCli('src/lib/server/db/seed.ts', databasePath);
			expect(seed.status, seed.stderr).toBe(0);
		}

		const db = openDatabase(databasePath);
		try {
			const count = (query: string) => (db.$client.prepare(query).get() as { n: number }).n;
			expect(count('SELECT count(*) AS n FROM categories')).toBe(6);
			expect(count('SELECT count(*) AS n FROM tags')).toBe(18);
			expect(count('SELECT count(*) AS n FROM __drizzle_migrations')).toBeGreaterThan(0);
		} finally {
			db.$client.close();
		}
	});
});
