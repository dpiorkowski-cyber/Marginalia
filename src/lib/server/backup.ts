// Database backups: a consistent copy through the SQLite online backup API, then retention.
// Used by `scripts/backup.ts` (`pnpm backup`, or `node scripts/backup.ts` in the container).
import Database from 'better-sqlite3';
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { formatTime, todayIso } from '../dates.ts';

export const DEFAULT_BACKUP_DIR = './data/backups';
export const KEEP_DAILY = 14;
export const KEEP_MONTHLY = 12;

const BACKUP_NAME = /^marginalia-(\d{4})(\d{2})(\d{2})-(\d{4})\.db$/;

/** `marginalia-YYYYMMDD-HHmm.db`, with the date and time in the household's time zone. */
export function backupFileName(now: Date): string {
	return `marginalia-${todayIso(now).replaceAll('-', '')}-${formatTime(now).replace(':', '')}.db`;
}

/**
 * Backups to delete: of the files named like `backupFileName()`, the newest backup of each of
 * the `KEEP_DAILY` most recent days and of each of the `KEEP_MONTHLY` most recent months stay,
 * the rest go. Days and months count only those that have a backup, so a gap (the machine was
 * off) never wipes older copies. Other files are never touched.
 */
export function selectBackupsToDelete(fileNames: readonly string[]): string[] {
	// The name sorts chronologically, so the first file of a day or month is its newest.
	const backups = fileNames
		.filter((name) => BACKUP_NAME.test(name))
		.sort((a, b) => (a < b ? 1 : -1));
	const keep = new Set<string>();
	const keepNewestPer = (periodOf: (name: string) => string, limit: number) => {
		const seen = new Set<string>();
		for (const name of backups) {
			const period = periodOf(name);
			if (seen.has(period)) continue;
			if (seen.size === limit) break;
			seen.add(period);
			keep.add(name);
		}
	};
	const parts = (name: string) => BACKUP_NAME.exec(name) as RegExpExecArray;
	keepNewestPer((name) => parts(name).slice(1, 4).join(''), KEEP_DAILY);
	keepNewestPer((name) => parts(name).slice(1, 3).join(''), KEEP_MONTHLY);
	return backups.filter((name) => !keep.has(name));
}

export interface BackupResult {
	file: string;
	deleted: string[];
}

/**
 * Copies the database at `databasePath` into `backupDir` and applies retention. Safe while the
 * app is running (online backup API). The copy is written under a temporary name and renamed
 * when complete, so an interrupted run never leaves a half-written backup behind.
 */
export async function runBackup(options: {
	databasePath: string;
	backupDir: string;
	now?: Date;
}): Promise<BackupResult> {
	const { databasePath, backupDir, now = new Date() } = options;
	if (!existsSync(databasePath)) {
		throw new Error(`Database not found: ${databasePath}`);
	}
	mkdirSync(backupDir, { recursive: true });

	const file = join(backupDir, backupFileName(now));
	const partial = `${file}.partial`;
	const source = new Database(databasePath, { fileMustExist: true });
	try {
		source.pragma('busy_timeout = 5000');
		await source.backup(partial);
		renameSync(partial, file);
	} catch (err) {
		rmSync(partial, { force: true });
		throw err;
	} finally {
		source.close();
	}

	const deleted = selectBackupsToDelete(readdirSync(backupDir));
	for (const name of deleted) unlinkSync(join(backupDir, name));
	return { file, deleted };
}
