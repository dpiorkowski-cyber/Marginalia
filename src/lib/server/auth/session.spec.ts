import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../db/client.ts';
import { sessions } from '../db/schema.ts';
import { createUser, disableUser } from '../repo/users.ts';
import { createTestDb } from '../testing/db.ts';
import {
	SESSION_TTL_MS,
	createSession,
	generateSessionToken,
	hashSessionToken,
	invalidateSession,
	invalidateUserSessions,
	validateSessionToken
} from './session.ts';

const DAY = 24 * 60 * 60 * 1000;
const T0 = new Date('2026-11-01T12:00:00.000Z');
const at = (days: number) => new Date(T0.getTime() + days * DAY);

describe('sessions', () => {
	let db: Db;
	let userId: number;

	beforeEach(() => {
		db = createTestDb();
		userId = createUser(db, { username: 'ala', displayName: 'Ala', passwordHash: 'h' }).id;
	});

	afterEach(() => {
		db.$client.close();
	});

	it('generates 160-bit base32 tokens that do not repeat', () => {
		const tokens = new Set(Array.from({ length: 100 }, generateSessionToken));
		expect(tokens.size).toBe(100);
		for (const token of tokens) expect(token).toMatch(/^[a-z2-7]{32}$/);
	});

	it('stores only the SHA-256 of the token', () => {
		const token = generateSessionToken();
		createSession(db, token, userId, T0);
		const [row] = db.select().from(sessions).all();
		expect(row.id).toBe(hashSessionToken(token));
		expect(row.id).toMatch(/^[0-9a-f]{64}$/);
		expect(JSON.stringify(row)).not.toContain(token);
	});

	it('validates a fresh session and returns the user without the password hash', () => {
		const token = generateSessionToken();
		createSession(db, token, userId, T0);
		const result = validateSessionToken(db, token, at(1));
		expect(result?.user).toEqual({
			id: userId,
			username: 'ala',
			displayName: 'Ala',
			role: 'admin',
			mustChangePassword: false
		});
		expect(result?.renewed).toBe(false);
		expect(result?.user).not.toHaveProperty('passwordHash');
	});

	it('rejects unknown tokens', () => {
		expect(validateSessionToken(db, 'nope', T0)).toBeNull();
	});

	it('extends the session when less than 15 days remain (sliding expiry)', () => {
		const token = generateSessionToken();
		createSession(db, token, userId, T0);
		const result = validateSessionToken(db, token, at(16));
		expect(result?.renewed).toBe(true);
		expect(result?.session.expiresAt.getTime()).toBe(at(16).getTime() + SESSION_TTL_MS);
		expect(db.select().from(sessions).get()?.expiresAt).toBe(
			new Date(at(16).getTime() + SESSION_TTL_MS).toISOString()
		);
	});

	it('rejects and deletes an expired session', () => {
		const token = generateSessionToken();
		createSession(db, token, userId, T0);
		expect(validateSessionToken(db, token, at(30))).toBeNull();
		expect(db.select().from(sessions).all()).toHaveLength(0);
	});

	it('rejects sessions of a disabled user', () => {
		const token = generateSessionToken();
		createSession(db, token, userId, T0);
		// Simulate a session that survived (disableUser itself deletes sessions).
		db.$client
			.prepare('UPDATE users SET disabled_at = ? WHERE id = ?')
			.run(T0.toISOString(), userId);
		expect(validateSessionToken(db, token, at(1))).toBeNull();
		expect(db.select().from(sessions).all()).toHaveLength(0);
	});

	it('disabling an account logs it out everywhere', () => {
		const a = generateSessionToken();
		const b = generateSessionToken();
		createSession(db, a, userId, T0);
		createSession(db, b, userId, T0);
		disableUser(db, userId, at(1));
		expect(validateSessionToken(db, a, at(1))).toBeNull();
		expect(validateSessionToken(db, b, at(1))).toBeNull();
	});

	it('invalidates one session or all sessions except the current one', () => {
		const tokens = [generateSessionToken(), generateSessionToken(), generateSessionToken()];
		const created = tokens.map((t) => createSession(db, t, userId, T0));

		invalidateSession(db, created[0].id);
		expect(validateSessionToken(db, tokens[0], at(1))).toBeNull();

		invalidateUserSessions(db, userId, created[1].id);
		expect(validateSessionToken(db, tokens[1], at(1))).not.toBeNull();
		expect(validateSessionToken(db, tokens[2], at(1))).toBeNull();
	});
});
