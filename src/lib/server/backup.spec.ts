import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { backupFileName, runBackup, selectBackupsToDelete } from './backup.ts';
import { openDatabase } from './db/client.ts';
import { runMigrations } from './db/migrate.ts';
import { seedCatalog } from './db/seed.ts';
import { createUser, getUserByUsername } from './repo/users.ts';

describe('backupFileName', () => {
	it('uses the date and time in the household time zone', () => {
		// 02:30 UTC in winter is 03:30 in Warsaw; 23:15 UTC on 31 Dec is already the next year.
		expect(backupFileName(new Date('2026-12-08T02:30:00Z'))).toBe('marginalia-20261208-0330.db');
		expect(backupFileName(new Date('2026-12-31T23:15:00Z'))).toBe('marginalia-20270101-0015.db');
	});
});

describe('selectBackupsToDelete', () => {
	const name = (day: string, time = '0330') => `marginalia-${day.replaceAll('-', '')}-${time}.db`;
	/** Daily backups at 03:30 for `count` days ending on `last` (inclusive). */
	const daily = (last: string, count: number) => {
		const end = new Date(`${last}T12:00:00Z`);
		return Array.from({ length: count }, (_, i) => {
			const day = new Date(end.getTime() - i * 86_400_000);
			return name(day.toISOString().slice(0, 10));
		});
	};

	it('keeps everything while there are at most 14 days', () => {
		expect(selectBackupsToDelete(daily('2026-12-08', 14))).toEqual([]);
	});

	it('keeps the 14 newest days and the newest backup of each of 12 months', () => {
		const files = daily('2026-12-08', 400);
		const deleted = new Set(selectBackupsToDelete(files));
		const kept = files.filter((f) => !deleted.has(f)).sort();

		const days = daily('2026-12-08', 14);
		// Month ends: the newest backup of each of the 12 months (Dec 2026 back to Jan 2026);
		// December (8 Dec) and November (30 Nov) are already among the 14 days.
		const monthEnds = [
			'2026-10-31',
			'2026-09-30',
			'2026-08-31',
			'2026-07-31',
			'2026-06-30',
			'2026-05-31',
			'2026-04-30',
			'2026-03-31',
			'2026-02-28',
			'2026-01-31'
		].map((day) => name(day));
		expect(kept).toEqual([...days, ...monthEnds].sort());
		expect(deleted.size).toBe(400 - 24);
	});

	it('keeps only the newest backup of a day', () => {
		const files = [name('2026-12-08', '0330'), name('2026-12-08', '1505'), name('2026-12-07')];
		expect(selectBackupsToDelete(files)).toEqual([name('2026-12-08', '0330')]);
	});

	it('counts only days that have a backup, so a long gap keeps older copies', () => {
		const files = [...daily('2026-12-08', 3), ...daily('2026-06-10', 11)];
		expect(selectBackupsToDelete(files)).toEqual([]);
	});

	it('never touches files with other names', () => {
		const files = [
			...daily('2026-12-08', 30),
			'notes.txt',
			'marginalia.db',
			'marginalia-20261208-0330.db.partial',
			'marginalia-2026128-330.db'
		];
		const deleted = selectBackupsToDelete(files);
		// 30 days from 9 Nov: the 14 newest days stay, and they already hold the newest backup of
		// both months.
		expect(deleted).toHaveLength(30 - 14);
		expect(deleted.every((f) => /^marginalia-\d{8}-\d{4}\.db$/.test(f))).toBe(true);
	});
});

describe('runBackup', () => {
	let dir: string;
	let databasePath: string;
	let backupDir: string;

	beforeEach(() => {
		dir = mkdtempSync(join(tmpdir(), 'marginalia-backup-'));
		databasePath = join(dir, 'data', 'marginalia.db');
		backupDir = join(dir, 'data', 'backups');
	});

	afterEach(() => {
		rmSync(dir, { recursive: true, force: true });
	});

	it('copies a live database so that the copy restores the data', async () => {
		const db = openDatabase(databasePath);
		try {
			runMigrations(db);
			seedCatalog(db);
			createUser(db, { username: 'ala', displayName: 'Ala', passwordHash: 'x' });

			// The app keeps its connection open (WAL) while the backup runs.
			const result = await runBackup({
				databasePath,
				backupDir,
				now: new Date('2026-12-08T02:30:00Z')
			});
			expect(result.file).toBe(join(backupDir, 'marginalia-20261208-0330.db'));
			expect(readdirSync(backupDir)).toEqual(['marginalia-20261208-0330.db']);
		} finally {
			db.$client.close();
		}

		// Restore = the backup file used as the database.
		const restored = openDatabase(join(backupDir, 'marginalia-20261208-0330.db'));
		try {
			expect(getUserByUsername(restored, 'ala')?.displayName).toBe('Ala');
			expect(restored.$client.pragma('integrity_check', { simple: true })).toBe('ok');
		} finally {
			restored.$client.close();
		}
	});

	it('applies retention after the copy', async () => {
		const db = openDatabase(databasePath);
		db.$client.close();
		const old = 'marginalia-20240101-0330.db';
		const sameDay = 'marginalia-20261208-0100.db';
		mkdirSync(backupDir, { recursive: true });
		for (const name of [old, sameDay]) writeFileSync(join(backupDir, name), '');

		const result = await runBackup({
			databasePath,
			backupDir,
			now: new Date('2026-12-08T02:30:00Z')
		});
		// January 2024 is still one of the 12 newest months with a backup; the earlier copy of
		// the same day is not.
		expect(result.deleted).toEqual([sameDay]);
		expect(readdirSync(backupDir).sort()).toEqual([old, 'marginalia-20261208-0330.db']);
	});

	it('fails without creating anything when the database does not exist', async () => {
		await expect(runBackup({ databasePath, backupDir })).rejects.toThrow(/not found/);
		expect(() => readdirSync(backupDir)).toThrow();
	});
});
