import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestDb } from '../testing/db.ts';
import type { Db } from './client.ts';
import { categories, tags } from './schema.ts';
import { seedCatalog } from './seed.ts';

describe('seedCatalog', () => {
	let db: Db;

	beforeEach(() => {
		db = createTestDb();
	});

	afterEach(() => {
		db.$client.close();
	});

	it('creates 6 categories with field schemas and 18 genre tags', () => {
		seedCatalog(db);
		const rows = db.select().from(categories).orderBy(categories.sortOrder).all();
		expect(rows.map((c) => c.slug)).toEqual([
			'games',
			'films',
			'videos',
			'books',
			'poems',
			'other'
		]);
		expect(rows.find((c) => c.slug === 'videos')?.fieldSchema).toEqual([
			{ key: 'url', label: 'Adres URL', type: 'url' },
			{ key: 'channel', label: 'Kanał', type: 'text' }
		]);
		expect(rows.find((c) => c.slug === 'other')?.fieldSchema).toEqual([]);

		const tagRows = db.select().from(tags).all();
		expect(tagRows).toHaveLength(18);
		expect(tagRows.every((t) => t.tagGroup === 'genre')).toBe(true);
	});

	it('is idempotent and keeps tags added by users', () => {
		seedCatalog(db);
		db.insert(tags).values({ name: 'klimatyczne' }).run();
		const second = seedCatalog(db);
		expect(second.tags).toBe(0);
		expect(db.select().from(categories).all()).toHaveLength(6);
		expect(db.select().from(tags).all()).toHaveLength(19);
	});
});
