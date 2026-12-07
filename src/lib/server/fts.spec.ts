import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDatabase, type Db } from './db/client.ts';
import { MIGRATIONS_FOLDER, runMigrations } from './db/migrate.ts';
import { works } from './db/schema.ts';
import { foldForFts, FTS_FOLDS, ftsTerms, toFtsPhrase, toFtsQuery } from './fts.ts';
import { createEngagement, deleteEngagement } from './repo/engagements.ts';
import { createEntry, deleteEntry, updateEntry, type EntryInput } from './repo/journal.ts';
import { createWork, updateWork, type NewWork } from './repo/works.ts';
import { createTestDb } from './testing/db.ts';
import { seedBasics } from './testing/fixtures.ts';
import { eq } from 'drizzle-orm';

const TODAY = '2026-12-07';
const work = (categoryId: number, overrides: Partial<NewWork> = {}): Required<NewWork> => ({
	categoryId,
	title: 'Tytuł',
	originalTitle: null,
	creator: null,
	year: null,
	description: null,
	extra: {},
	...overrides
});
const entry = (overrides: Partial<EntryInput> = {}): EntryInput => ({
	entryDate: TODAY,
	kind: 'note',
	bodyMd: 'Notatka',
	ratingSnapshot: null,
	visibility: 'private',
	...overrides
});

function matchIds(db: Db, table: 'works_fts' | 'journal_fts', input: string): number[] {
	const query = toFtsQuery(input);
	if (!query) return [];
	return db.$client
		.prepare(`SELECT rowid AS id FROM ${table} WHERE ${table} MATCH ? ORDER BY rowid`)
		.all(query)
		.map((row) => (row as { id: number }).id);
}

describe('fts helpers', () => {
	it('folds only the letters the tokenizer cannot', () => {
		expect(foldForFts('Łódź, Søren, Đorđe, Straße')).toBe('Lódź, Soren, Dorde, Strasse');
	});

	it('builds a quoted prefix query joined by AND', () => {
		expect(toFtsQuery('Żółw  łódź')).toBe('"Żólw"* AND "lódź"*');
		expect(toFtsQuery('lord rings', { columns: ['title', 'original_title'] })).toBe(
			'{title original_title} : ("lord"* AND "rings"*)'
		);
		expect(toFtsPhrase('The Lord!')).toBe('"The Lord"');
	});

	it('neutralises FTS syntax and returns null for input without words', () => {
		expect(toFtsQuery('a"b* -c (NEAR OR d)')).toBe(
			'"a"* AND "b"* AND "c"* AND "NEAR"* AND "OR"* AND "d"*'
		);
		for (const empty of ['', '   ', '"', '*', '-', '()', '"*"']) {
			expect(toFtsQuery(empty)).toBeNull();
			expect(toFtsPhrase(empty)).toBeNull();
		}
	});

	it('limits the number of terms', () => {
		expect(ftsTerms(Array.from({ length: 40 }, (_, i) => `w${i}`).join(' '))).toHaveLength(16);
	});

	it('rejects unexpected column names', () => {
		expect(() => toFtsQuery('x', { columns: ['title} OR {x'] })).toThrow();
	});

	it('matches the replacements written in the migration', () => {
		const migration = readFileSync(join(MIGRATIONS_FOLDER, '0003_fts.sql'), 'utf8');
		for (const [from, to] of FTS_FOLDS) expect(migration).toContain(`'${from}', '${to}'`);
		// Works: 4 columns x (insert trigger, update trigger, backfill); journal: 1 column x 3.
		expect(migration.match(/replace\(/g)?.length).toBe(FTS_FOLDS.length * 15);
	});
});

describe('fts tables', () => {
	let db: Db;
	let ctx: ReturnType<typeof seedBasics>;

	beforeEach(() => {
		db = createTestDb();
		ctx = seedBasics(db);
	});

	afterEach(() => {
		db.$client.close();
	});

	it('finds works without Polish letters, by prefix and in every indexed column', () => {
		const books = ctx.category('books').id;
		const zolw = createWork(db, ctx.user.id, work(books, { title: 'Żółw' }));
		const lodz = createWork(db, ctx.user.id, work(books, { title: 'Łódź nocą' }));
		const other = createWork(
			db,
			ctx.user.id,
			work(books, {
				title: 'Inna',
				originalTitle: 'Another',
				creator: 'Søren Kierkegaard',
				description: 'O ŁOWCACH'
			})
		);

		expect(matchIds(db, 'works_fts', 'zolw')).toEqual([zolw.id]);
		expect(matchIds(db, 'works_fts', 'lodz')).toEqual([lodz.id]);
		expect(matchIds(db, 'works_fts', 'ŁÓDŹ')).toEqual([lodz.id]);
		expect(matchIds(db, 'works_fts', 'zo')).toEqual([zolw.id]);
		expect(matchIds(db, 'works_fts', 'anoth')).toEqual([other.id]);
		expect(matchIds(db, 'works_fts', 'soren')).toEqual([other.id]);
		expect(matchIds(db, 'works_fts', 'lowcach')).toEqual([other.id]);
		expect(matchIds(db, 'works_fts', 'lodz zolw')).toEqual([]);
	});

	it('does not throw on FTS syntax in user input', () => {
		createWork(db, ctx.user.id, work(ctx.category('books').id, { title: 'NEAR OR AND' }));
		for (const input of [
			'"',
			'a"b',
			'*',
			'x*y',
			'-a',
			'(',
			'NEAR',
			'OR',
			'AND',
			'NOT x',
			'^a',
			':',
			'{'
		]) {
			expect(() => matchIds(db, 'works_fts', input)).not.toThrow();
		}
		expect(matchIds(db, 'works_fts', 'near or')).toHaveLength(1);
	});

	it('follows works on update and delete', () => {
		const books = ctx.category('books').id;
		const w = createWork(db, ctx.user.id, work(books, { title: 'Stary tytuł' }));
		updateWork(db, ctx.user.id, w.id, work(books, { title: 'Nowy tytuł' }));
		expect(matchIds(db, 'works_fts', 'stary')).toEqual([]);
		expect(matchIds(db, 'works_fts', 'nowy tytul')).toEqual([w.id]);

		db.delete(works).where(eq(works.id, w.id)).run();
		expect(matchIds(db, 'works_fts', 'nowy')).toEqual([]);
	});

	it('follows journal entries on insert, update, delete and engagement deletion', () => {
		const workId = createWork(db, ctx.user.id, work(ctx.category('films').id)).id;
		const engagement = createEngagement(
			db,
			ctx.user.id,
			{ workId, status: 'in_progress' },
			TODAY
		).id;
		const first = createEntry(
			db,
			ctx.user.id,
			engagement,
			entry({ bodyMd: 'Piękne **zdjęcia**' })
		)!;
		createEntry(db, ctx.user.id, engagement, entry({ bodyMd: 'Muzyka' }));
		expect(matchIds(db, 'journal_fts', 'piekne zdjecia')).toEqual([first.id]);

		updateEntry(db, ctx.user.id, first.id, entry({ bodyMd: 'Słaby montaż' }));
		expect(matchIds(db, 'journal_fts', 'piekne')).toEqual([]);
		expect(matchIds(db, 'journal_fts', 'slaby')).toEqual([first.id]);

		deleteEntry(db, ctx.user.id, first.id);
		expect(matchIds(db, 'journal_fts', 'slaby')).toEqual([]);

		deleteEngagement(db, ctx.user.id, engagement);
		expect(matchIds(db, 'journal_fts', 'muzyka')).toEqual([]);
	});
});

describe('fts migration', () => {
	let dir: string;

	beforeEach(() => {
		dir = mkdtempSync(join(tmpdir(), 'marginalia-fts-'));
	});

	afterEach(() => {
		rmSync(dir, { recursive: true, force: true });
	});

	it('indexes rows that existed before the migration', () => {
		// Migrations up to 0002 only, then data, then the rest.
		const before = join(dir, 'before');
		cpSync(MIGRATIONS_FOLDER, before, { recursive: true });
		const journalPath = join(before, 'meta', '_journal.json');
		const journal = JSON.parse(readFileSync(journalPath, 'utf8')) as {
			entries: Array<{ tag: string }>;
		};
		journal.entries = journal.entries.filter((e) => e.tag < '0003');
		writeFileSync(journalPath, JSON.stringify(journal));

		const db = openDatabase(':memory:');
		try {
			runMigrations(db, before);
			const ctx = seedBasics(db);
			const w = createWork(db, ctx.user.id, work(ctx.category('books').id, { title: 'Łódź' }));
			const engagement = createEngagement(
				db,
				ctx.user.id,
				{ workId: w.id, status: 'in_progress' },
				TODAY
			).id;
			const e = createEntry(db, ctx.user.id, engagement, entry({ bodyMd: 'Żółty ołówek' }))!;

			runMigrations(db);
			expect(matchIds(db, 'works_fts', 'lodz')).toEqual([w.id]);
			expect(matchIds(db, 'journal_fts', 'zolty olowek')).toEqual([e.id]);
		} finally {
			db.$client.close();
		}
	});
});
