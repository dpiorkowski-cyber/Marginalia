import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../db/client.ts';
import { sessions } from '../db/schema.ts';
import { createTestDb } from '../testing/db.ts';
import {
	UsernameTakenError,
	countUsers,
	createUser,
	disableUser,
	enableUser,
	getUserById,
	setPassword
} from './users.ts';

describe('users repository', () => {
	let db: Db;

	beforeEach(() => {
		db = createTestDb();
	});

	afterEach(() => {
		db.$client.close();
	});

	it('makes the first user an admin and later users regular users', () => {
		const first = createUser(db, { username: 'ala', displayName: 'Ala', passwordHash: 'h' });
		const second = createUser(db, { username: 'bob', displayName: 'Bob', passwordHash: 'h' });
		expect(first.role).toBe('admin');
		expect(second.role).toBe('user');
		expect(countUsers(db)).toBe(2);
	});

	it('rejects a duplicate username', () => {
		createUser(db, { username: 'ala', displayName: 'Ala', passwordHash: 'h' });
		expect(() => createUser(db, { username: 'ala', displayName: 'X', passwordHash: 'h' })).toThrow(
			UsernameTakenError
		);
	});

	it('disabling a user removes all their sessions; enabling clears the flag', () => {
		const user = createUser(db, { username: 'ala', displayName: 'Ala', passwordHash: 'h' });
		db.insert(sessions)
			.values([
				{ id: 'a', userId: user.id, expiresAt: '2099-01-01T00:00:00.000Z' },
				{ id: 'b', userId: user.id, expiresAt: '2099-01-01T00:00:00.000Z' }
			])
			.run();

		disableUser(db, user.id, new Date('2026-11-12T10:00:00Z'));
		expect(getUserById(db, user.id)?.disabledAt).toBe('2026-11-12T10:00:00.000Z');
		expect(db.select().from(sessions).all()).toHaveLength(0);

		enableUser(db, user.id);
		expect(getUserById(db, user.id)?.disabledAt).toBeNull();
	});

	it('stores a new password hash with the must-change flag', () => {
		const user = createUser(db, { username: 'ala', displayName: 'Ala', passwordHash: 'h' });
		setPassword(db, user.id, 'h2', true);
		expect(getUserById(db, user.id)).toMatchObject({
			passwordHash: 'h2',
			mustChangePassword: true
		});
	});
});
