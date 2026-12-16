// CLI: `pnpm backup` (in the container: `node scripts/backup.ts`) - a consistent copy of the
// database in BACKUP_DIR plus retention (14 daily, 12 monthly). Meant for cron or the Windows
// Task Scheduler; exits with code 1 on failure.
import { DEFAULT_BACKUP_DIR, runBackup } from '../src/lib/server/backup.ts';
import { DEFAULT_DATABASE_PATH } from '../src/lib/server/db/client.ts';

try {
	const result = await runBackup({
		databasePath: process.env.DATABASE_PATH || DEFAULT_DATABASE_PATH,
		backupDir: process.env.BACKUP_DIR || DEFAULT_BACKUP_DIR
	});
	console.log(`Backup written: ${result.file}`);
	if (result.deleted.length > 0) {
		console.log(`Old backups removed: ${result.deleted.join(', ')}`);
	}
} catch (err) {
	console.error(`Backup failed: ${err instanceof Error ? err.message : String(err)}`);
	process.exitCode = 1;
}
