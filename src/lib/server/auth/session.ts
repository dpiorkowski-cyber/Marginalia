import { and, eq, ne } from 'drizzle-orm';
import { createHash, randomBytes } from 'node:crypto';
import type { Db } from '../db/client.ts';
import { sessions, users, type User } from '../db/schema.ts';

// Session pattern from lucia-auth.com: random token in the cookie, only its SHA-256 in the database.

export const SESSION_COOKIE = 'session';
const DAY_MS = 24 * 60 * 60 * 1000;
export const SESSION_TTL_MS = 30 * DAY_MS;
export const SESSION_RENEW_THRESHOLD_MS = 15 * DAY_MS;

/** The subset of a user that is safe to keep in `locals` and pass to pages. */
export type SessionUser = Pick<
	User,
	'id' | 'username' | 'displayName' | 'role' | 'mustChangePassword'
>;

export type SessionInfo = { id: string; userId: number; expiresAt: Date };

export type SessionValidation = { session: SessionInfo; user: SessionUser; renewed: boolean };

const BASE32_ALPHABET = 'abcdefghijklmnopqrstuvwxyz234567';

function encodeBase32(bytes: Uint8Array): string {
	let bits = 0;
	let value = 0;
	let out = '';
	for (const byte of bytes) {
		value = (value << 8) | byte;
		bits += 8;
		while (bits >= 5) {
			out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
			bits -= 5;
		}
	}
	if (bits > 0) out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
	return out;
}

/** 20 random bytes (160 bits) encoded as 32 base32 characters. */
export function generateSessionToken(): string {
	return encodeBase32(randomBytes(20));
}

export function hashSessionToken(token: string): string {
	return createHash('sha256').update(token).digest('hex');
}

export function createSession(
	db: Db,
	token: string,
	userId: number,
	now: Date = new Date()
): SessionInfo {
	const session: SessionInfo = {
		id: hashSessionToken(token),
		userId,
		expiresAt: new Date(now.getTime() + SESSION_TTL_MS)
	};
	db.insert(sessions)
		.values({ id: session.id, userId, expiresAt: session.expiresAt.toISOString() })
		.run();
	return session;
}

/**
 * Returns the session and its user, or null when the token is unknown, expired or belongs to a
 * disabled account (such sessions are deleted). Sessions are extended when less than 15 days remain.
 */
export function validateSessionToken(
	db: Db,
	token: string,
	now: Date = new Date()
): SessionValidation | null {
	const id = hashSessionToken(token);
	const row = db
		.select({
			expiresAt: sessions.expiresAt,
			userId: users.id,
			username: users.username,
			displayName: users.displayName,
			role: users.role,
			mustChangePassword: users.mustChangePassword,
			disabledAt: users.disabledAt
		})
		.from(sessions)
		.innerJoin(users, eq(users.id, sessions.userId))
		.where(eq(sessions.id, id))
		.get();
	if (!row) return null;

	let expiresAt = new Date(row.expiresAt);
	if (now >= expiresAt || row.disabledAt !== null) {
		invalidateSession(db, id);
		return null;
	}

	let renewed = false;
	if (expiresAt.getTime() - now.getTime() < SESSION_RENEW_THRESHOLD_MS) {
		expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
		db.update(sessions)
			.set({ expiresAt: expiresAt.toISOString() })
			.where(eq(sessions.id, id))
			.run();
		renewed = true;
	}

	return {
		session: { id, userId: row.userId, expiresAt },
		user: {
			id: row.userId,
			username: row.username,
			displayName: row.displayName,
			role: row.role,
			mustChangePassword: row.mustChangePassword
		},
		renewed
	};
}

export function invalidateSession(db: Db, sessionId: string): void {
	db.delete(sessions).where(eq(sessions.id, sessionId)).run();
}

/** Signs a user out everywhere, optionally keeping the current session. */
export function invalidateUserSessions(db: Db, userId: number, exceptSessionId?: string): void {
	const condition = exceptSessionId
		? and(eq(sessions.userId, userId), ne(sessions.id, exceptSessionId))
		: eq(sessions.userId, userId);
	db.delete(sessions).where(condition).run();
}
