import { asc, count, eq } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { sessions, users, type User, type UserRole } from '../db/schema.ts';

// Account management. Callers are responsible for authorization (admin-only actions use requireAdmin).

export type NewUser = {
	username: string;
	displayName: string;
	passwordHash: string;
	role?: UserRole;
	mustChangePassword?: boolean;
};

export class UsernameTakenError extends Error {
	constructor(username: string) {
		super(`Username already exists: ${username}`);
		this.name = 'UsernameTakenError';
	}
}

export function countUsers(db: Db): number {
	return db.select({ n: count() }).from(users).get()?.n ?? 0;
}

/** Creates an account. The very first account always becomes an admin. */
export function createUser(db: Db, input: NewUser): User {
	return db.transaction((tx) => {
		const existing = tx
			.select({ id: users.id })
			.from(users)
			.where(eq(users.username, input.username))
			.get();
		if (existing) throw new UsernameTakenError(input.username);

		const isFirst = (tx.select({ n: count() }).from(users).get()?.n ?? 0) === 0;
		return tx
			.insert(users)
			.values({
				username: input.username,
				displayName: input.displayName,
				passwordHash: input.passwordHash,
				role: isFirst ? 'admin' : (input.role ?? 'user'),
				mustChangePassword: input.mustChangePassword ?? false
			})
			.returning()
			.get();
	});
}

export function getUserById(db: Db, id: number): User | undefined {
	return db.select().from(users).where(eq(users.id, id)).get();
}

export function getUserByUsername(db: Db, username: string): User | undefined {
	return db.select().from(users).where(eq(users.username, username)).get();
}

export function listUsers(db: Db): User[] {
	return db.select().from(users).orderBy(asc(users.username)).all();
}

export function updateDisplayName(db: Db, userId: number, displayName: string): void {
	db.update(users).set({ displayName }).where(eq(users.id, userId)).run();
}

/** Stores a new password hash. `mustChangePassword` marks a temporary password set by an admin. */
export function setPassword(
	db: Db,
	userId: number,
	passwordHash: string,
	mustChangePassword: boolean
): void {
	db.update(users).set({ passwordHash, mustChangePassword }).where(eq(users.id, userId)).run();
}

/** Blocks an account and signs it out everywhere. */
export function disableUser(db: Db, userId: number, now: Date = new Date()): void {
	db.transaction((tx) => {
		tx.update(users).set({ disabledAt: now.toISOString() }).where(eq(users.id, userId)).run();
		tx.delete(sessions).where(eq(sessions.userId, userId)).run();
	});
}

export function enableUser(db: Db, userId: number): void {
	db.update(users).set({ disabledAt: null }).where(eq(users.id, userId)).run();
}
