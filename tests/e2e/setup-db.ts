// Fresh database for the end-to-end tests: migrations, seed and two accounts.
// Run by the Playwright web server command; DATABASE_PATH must point outside data/.
import { rmSync } from 'node:fs';
import { hashPassword } from '../../src/lib/server/auth/password.ts';
import { openDatabase } from '../../src/lib/server/db/client.ts';
import { runMigrations } from '../../src/lib/server/db/migrate.ts';
import { seedCatalog } from '../../src/lib/server/db/seed.ts';
import { createUser } from '../../src/lib/server/repo/users.ts';
import { E2E_PASSWORD, E2E_USERS } from './constants.ts';

const path = process.env.DATABASE_PATH;
if (!path || !path.includes('marginalia-e2e')) {
	throw new Error('DATABASE_PATH must be the temporary e2e database (contains "marginalia-e2e").');
}

for (const suffix of ['', '-wal', '-shm']) rmSync(`${path}${suffix}`, { force: true });

const db = openDatabase(path);
try {
	runMigrations(db);
	seedCatalog(db);
	const passwordHash = await hashPassword(E2E_PASSWORD);
	for (const user of E2E_USERS) createUser(db, { ...user, passwordHash });
} finally {
	db.$client.close();
}
console.log(`E2E database ready: ${path}`);
