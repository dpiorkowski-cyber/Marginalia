import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestDb } from '../testing/db.ts';
import type { Db } from './client.ts';
import { sessions, users } from './schema.ts';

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
