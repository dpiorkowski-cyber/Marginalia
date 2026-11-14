import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestDb } from '../testing/db.ts';
import type { Db } from './client.ts';
import { seedBasics } from '../testing/fixtures.ts';
import {
	engagementPersonalTags,
	engagements,
	journalEntries,
	personalTags,
	sessions,
	users,
	works
} from './schema.ts';

describe('users and sessions schema', () => {
	let db: Db;

	beforeEach(() => {
		db = createTestDb();
	});

	afterEach(() => {
		db.$client.close();
	});

	it('applies defaults to a new user', () => {
		const user = db
			.insert(users)
			.values({ username: 'ala', displayName: 'Ala', passwordHash: 'x' })
			.returning()
			.get();
		expect(user.role).toBe('user');
		expect(user.mustChangePassword).toBe(false);
		expect(user.disabledAt).toBeNull();
		expect(user.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
	});

	it('rejects duplicate usernames and unknown roles', () => {
		db.insert(users).values({ username: 'ala', displayName: 'Ala', passwordHash: 'x' }).run();
		expect(() =>
			db.insert(users).values({ username: 'ala', displayName: 'Ala 2', passwordHash: 'x' }).run()
		).toThrow(/UNIQUE/);
		expect(() =>
			db.$client
				.prepare(
					"INSERT INTO users (username, display_name, password_hash, role) VALUES ('bob', 'Bob', 'x', 'root')"
				)
				.run()
		).toThrow(/CHECK/);
	});

	it('deletes sessions together with their user', () => {
		const user = db
			.insert(users)
			.values({ username: 'ala', displayName: 'Ala', passwordHash: 'x' })
			.returning()
			.get();
		db.insert(sessions)
			.values({ id: 'hash', userId: user.id, expiresAt: '2099-01-01T00:00:00.000Z' })
			.run();
		db.$client.prepare('DELETE FROM users WHERE id = ?').run(user.id);
		expect(db.select().from(sessions).all()).toHaveLength(0);
	});
});

describe('journal schema', () => {
	let db: Db;
	let userId: number;
	let workId: number;

	beforeEach(() => {
		db = createTestDb();
		const { user, category } = seedBasics(db);
		userId = user.id;
		workId = db
			.insert(works)
			.values({ categoryId: category('books').id, title: 'Diuna', createdBy: user.id })
			.returning()
			.get().id;
	});

	afterEach(() => {
		db.$client.close();
	});

	const insertEngagement = (values: Partial<typeof engagements.$inferInsert> = {}) =>
		db
			.insert(engagements)
			.values({ userId, workId, status: 'in_progress', ...values })
			.returning()
			.get();

	const rawEngagement = (column: string, value: string | number) =>
		db.$client
			.prepare(
				`INSERT INTO engagements (user_id, work_id, status, ${column}) VALUES (?, ?, 'planned', ?)`
			)
			.run(userId, workId, value);

	it('defaults engagements to private and allows many per work', () => {
		const first = insertEngagement();
		insertEngagement({ status: 'completed', rating: 9 });
		expect(first.visibility).toBe('private');
		expect(first.rating).toBeNull();
		expect(db.select().from(engagements).all()).toHaveLength(2);
	});

	it('rejects unknown status and visibility', () => {
		expect(() =>
			db.$client
				.prepare("INSERT INTO engagements (user_id, work_id, status) VALUES (?, ?, 'paused')")
				.run(userId, workId)
		).toThrow(/CHECK/);
		expect(() => rawEngagement('visibility', 'public')).toThrow(/CHECK/);
	});

	it('accepts ratings 1-10 only', () => {
		expect(() => rawEngagement('rating', 1)).not.toThrow();
		expect(() => rawEngagement('rating', 10)).not.toThrow();
		expect(() => rawEngagement('rating', 0)).toThrow(/CHECK/);
		expect(() => rawEngagement('rating', 11)).toThrow(/CHECK/);
	});

	it('validates journal entry kind, visibility, rating and length', () => {
		const engagement = insertEngagement();
		const raw = (column: string, value: string | number) =>
			db.$client
				.prepare(
					`INSERT INTO journal_entries (engagement_id, user_id, entry_date, kind, body_md, ${column}) VALUES (?, ?, '2026-11-13', 'note', 'x', ?)`
				)
				.run(engagement.id, userId, value);
		expect(() => raw('rating_snapshot', 5)).not.toThrow();
		expect(() => raw('rating_snapshot', 11)).toThrow(/CHECK/);
		expect(() => raw('visibility', 'public')).toThrow(/CHECK/);
		expect(() =>
			db.$client
				.prepare(
					"INSERT INTO journal_entries (engagement_id, user_id, entry_date, kind, body_md) VALUES (?, ?, '2026-11-13', 'rant', 'x')"
				)
				.run(engagement.id, userId)
		).toThrow(/CHECK/);
		expect(() =>
			db
				.insert(journalEntries)
				.values({
					engagementId: engagement.id,
					userId,
					entryDate: '2026-11-13',
					kind: 'note',
					bodyMd: 'x'.repeat(20_001)
				})
				.run()
		).toThrow(/CHECK/);
	});

	it('deletes entries and tag links together with the engagement', () => {
		const engagement = insertEngagement();
		db.insert(journalEntries)
			.values({
				engagementId: engagement.id,
				userId,
				entryDate: '2026-11-13',
				kind: 'liked',
				bodyMd: 'Świetne'
			})
			.run();
		const tag = db.insert(personalTags).values({ userId, name: 'do powtórki' }).returning().get();
		db.insert(engagementPersonalTags)
			.values({ engagementId: engagement.id, personalTagId: tag.id })
			.run();

		db.$client.prepare('DELETE FROM engagements WHERE id = ?').run(engagement.id);

		expect(db.select().from(journalEntries).all()).toHaveLength(0);
		expect(db.select().from(engagementPersonalTags).all()).toHaveLength(0);
		expect(db.select().from(personalTags).all()).toHaveLength(1);
	});

	it('keeps personal tag names unique per user only', () => {
		const other = db
			.insert(users)
			.values({ username: 'cyryl', displayName: 'Cyryl', passwordHash: 'x' })
			.returning()
			.get();
		db.insert(personalTags).values({ userId, name: 'ulubione' }).run();
		expect(() =>
			db.insert(personalTags).values({ userId: other.id, name: 'ulubione' }).run()
		).not.toThrow();
		expect(() => db.insert(personalTags).values({ userId, name: 'ulubione' }).run()).toThrow(
			/UNIQUE/
		);
	});
});
