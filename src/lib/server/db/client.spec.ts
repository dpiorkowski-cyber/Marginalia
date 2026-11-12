import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { openDatabase, type Db } from './client.ts';
import { runMigrations } from './migrate.ts';

describe('openDatabase', () => {
	const opened: Db[] = [];
	const dirs: string[] = [];

	afterEach(() => {
		for (const db of opened.splice(0)) db.$client.close();
		for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
	});

	it('enables foreign keys and answers a trivial query in memory', () => {
		const db = openDatabase(':memory:');
		opened.push(db);
		expect(db.$client.pragma('foreign_keys', { simple: true })).toBe(1);
		expect(db.$client.prepare('SELECT 1 AS ok').get()).toEqual({ ok: 1 });
	});

	it('creates the parent directory and uses WAL for file databases', () => {
		const dir = mkdtempSync(join(tmpdir(), 'marginalia-'));
		dirs.push(dir);
		const db = openDatabase(join(dir, 'nested', 'test.db'));
		opened.push(db);
		expect(db.$client.pragma('journal_mode', { simple: true })).toBe('wal');
		expect(db.$client.pragma('foreign_keys', { simple: true })).toBe(1);
	});

	it('skips migrations when the migrations folder has no journal', () => {
		const db = openDatabase(':memory:');
		opened.push(db);
		expect(runMigrations(db, join(tmpdir(), 'marginalia-no-migrations'))).toBe(false);
	});
});
