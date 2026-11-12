import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../db/client.ts';
import { createUser, getUserById } from '../repo/users.ts';
import { createTestDb } from '../testing/db.ts';
import { changeOwnPassword } from './account.ts';
import { hashPassword, verifyPassword } from './password.ts';
import { createSession, generateSessionToken, validateSessionToken } from './session.ts';

const OLD = 'stare-haslo-123';
const NEW = 'nowe-haslo-456';

describe('changeOwnPassword', () => {
	let db: Db;
	let userId: number;

	beforeEach(async () => {
		db = createTestDb();
		userId = createUser(db, {
			username: 'ala',
			displayName: 'Ala',
			passwordHash: await hashPassword(OLD),
			mustChangePassword: true
		}).id;
	});

	afterEach(() => {
		db.$client.close();
	});

	it('changes the password, clears the flag and signs out other sessions only', async () => {
		const current = generateSessionToken();
		const other = generateSessionToken();
		const session = createSession(db, current, userId);
		createSession(db, other, userId);

		const result = await changeOwnPassword(db, {
			userId,
			currentSessionId: session.id,
			currentPassword: OLD,
			newPassword: NEW
		});

		expect(result).toBe('ok');
		const user = getUserById(db, userId);
		expect(user?.mustChangePassword).toBe(false);
		expect(await verifyPassword(user!.passwordHash, NEW)).toBe(true);
		expect(validateSessionToken(db, current)).not.toBeNull();
		expect(validateSessionToken(db, other)).toBeNull();
	});

	it('rejects a wrong current password without changing anything', async () => {
		const before = getUserById(db, userId)?.passwordHash;
		const result = await changeOwnPassword(db, {
			userId,
			currentSessionId: 'x',
			currentPassword: 'zle-haslo-000',
			newPassword: NEW
		});
		expect(result).toBe('invalid_current');
		expect(getUserById(db, userId)?.passwordHash).toBe(before);
	});

	it('rejects reusing the same password', async () => {
		const result = await changeOwnPassword(db, {
			userId,
			currentSessionId: 'x',
			currentPassword: OLD,
			newPassword: OLD
		});
		expect(result).toBe('unchanged');
		expect(getUserById(db, userId)?.mustChangePassword).toBe(true);
	});
});
