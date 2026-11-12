import type { Db } from '../db/client.ts';
import type { User } from '../db/schema.ts';
import { createUser, disableUser, enableUser, getUserById, setPassword } from '../repo/users.ts';
import { generateTemporaryPassword, hashPassword } from './password.ts';
import { invalidateUserSessions } from './session.ts';

// Admin operations on accounts. Callers must have passed requireAdmin().

export type AdminActionResult = 'ok' | 'self' | 'not_found';

/** Creates a regular account with a temporary password that must be changed on first login. */
export async function createUserWithTemporaryPassword(
	db: Db,
	input: { username: string; displayName: string }
): Promise<{ user: User; temporaryPassword: string }> {
	const temporaryPassword = generateTemporaryPassword();
	const user = createUser(db, {
		username: input.username,
		displayName: input.displayName,
		passwordHash: await hashPassword(temporaryPassword),
		role: 'user',
		mustChangePassword: true
	});
	return { user, temporaryPassword };
}

/** Sets a new temporary password and signs the user out everywhere. */
export async function resetPasswordAsAdmin(
	db: Db,
	adminId: number,
	targetId: number
): Promise<
	| { result: 'ok'; user: User; temporaryPassword: string }
	| { result: 'self' }
	| { result: 'not_found' }
> {
	if (adminId === targetId) return { result: 'self' };
	const user = getUserById(db, targetId);
	if (!user) return { result: 'not_found' };

	const temporaryPassword = generateTemporaryPassword();
	setPassword(db, user.id, await hashPassword(temporaryPassword), true);
	invalidateUserSessions(db, user.id);
	return { result: 'ok', user, temporaryPassword };
}

/** Blocks (and signs out) or unblocks an account. Admins cannot block themselves. */
export function setUserDisabled(
	db: Db,
	adminId: number,
	targetId: number,
	disabled: boolean
): { result: AdminActionResult; user?: User } {
	if (adminId === targetId) return { result: 'self' };
	const user = getUserById(db, targetId);
	if (!user) return { result: 'not_found' };

	if (disabled) disableUser(db, user.id);
	else enableUser(db, user.id);
	return { result: 'ok', user };
}
