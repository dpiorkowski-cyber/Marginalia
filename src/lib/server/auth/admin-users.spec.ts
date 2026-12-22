import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../db/client.ts';
import { createUser, getUserById } from '../repo/users.ts';
import { createTestDb } from '../testing/db.ts';
import {
	createUserWithTemporaryPassword,
	resetPasswordAsAdmin,
	setUserDisabled
} from './admin-users.ts';
import { attemptLogin } from './login.ts';
import { generateTemporaryPassword, hashPassword, verifyPassword } from './password.ts';
import { LoginRateLimiter } from './rate-limit.ts';
import { createSession, generateSessionToken, validateSessionToken } from './session.ts';

describe('admin user operations', () => {
	let db: Db;
	let adminId: number;
	let bobId: number;
	const bobPassword = 'haslo-boba-123';

	beforeEach(async () => {
		db = createTestDb();
		adminId = createUser(db, { username: 'ala', displayName: 'Ala', passwordHash: 'h' }).id;
		bobId = createUser(db, {
			username: 'bob',
			displayName: 'Bob',
			passwordHash: await hashPassword(bobPassword)
		}).id;
	});

	afterEach(() => {
		db.$client.close();
	});

	it('generates readable 16-character temporary passwords', () => {
		const passwords = new Set(Array.from({ length: 50 }, () => generateTemporaryPassword()));
		expect(passwords.size).toBe(50);
		for (const p of passwords) expect(p).toMatch(/^[a-km-zA-HJ-NP-Z2-9]{16}$/);
	});

	it('creates a regular user who must change the temporary password', async () => {
		const { user, temporaryPassword } = await createUserWithTemporaryPassword(db, {
			username: 'cyryl',
			displayName: 'Cyryl'
		});
		expect(user.role).toBe('user');
		expect(user.mustChangePassword).toBe(true);
		expect(await verifyPassword(user.passwordHash, temporaryPassword)).toBe(true);
	});

	it('resets a password: new temporary password, flag set, all sessions gone', async () => {
		const token = generateSessionToken();
		createSession(db, token, bobId);

		const reset = await resetPasswordAsAdmin(db, adminId, bobId);
		expect(reset.result).toBe('ok');
		if (reset.result !== 'ok') return;

		const bob = getUserById(db, bobId)!;
		expect(bob.mustChangePassword).toBe(true);
		expect(await verifyPassword(bob.passwordHash, reset.temporaryPassword)).toBe(true);
		expect(await verifyPassword(bob.passwordHash, bobPassword)).toBe(false);
		expect(validateSessionToken(db, token)).toBeNull();
	});

	it('refuses to reset or block the admin themselves', async () => {
		expect((await resetPasswordAsAdmin(db, adminId, adminId)).result).toBe('self');
		expect(setUserDisabled(db, adminId, adminId, true).result).toBe('self');
		expect(getUserById(db, adminId)?.disabledAt).toBeNull();
	});

	it('reports unknown users', async () => {
		expect((await resetPasswordAsAdmin(db, adminId, 999)).result).toBe('not_found');
		expect(setUserDisabled(db, adminId, 999, true).result).toBe('not_found');
	});

	it('a blocked user loses sessions and cannot log in; unblocking restores access', async () => {
		const token = generateSessionToken();
		createSession(db, token, bobId);
		const limiter = new LoginRateLimiter();
		const login = () =>
			attemptLogin(db, limiter, { ip: '10.0.0.1', username: 'bob', password: bobPassword });

		expect(setUserDisabled(db, adminId, bobId, true).result).toBe('ok');
		expect(validateSessionToken(db, token)).toBeNull();
		expect((await login()).ok).toBe(false);

		expect(setUserDisabled(db, adminId, bobId, false).result).toBe('ok');
		expect((await login()).ok).toBe(true);
	});
});
