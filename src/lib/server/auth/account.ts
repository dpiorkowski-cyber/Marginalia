import type { Db } from '../db/client.ts';
import { getUserById, setPassword } from '../repo/users.ts';
import { hashPassword, verifyPassword } from './password.ts';
import { invalidateUserSessions } from './session.ts';

export type ChangePasswordResult = 'ok' | 'invalid_current' | 'unchanged';

/**
 * Changes the user's own password after checking the current one. Clears the
 * "must change password" flag and signs out all other sessions of this user.
 */
export async function changeOwnPassword(
	db: Db,
	input: { userId: number; currentSessionId: string; currentPassword: string; newPassword: string }
): Promise<ChangePasswordResult> {
	const user = getUserById(db, input.userId);
	if (!user || !(await verifyPassword(user.passwordHash, input.currentPassword))) {
		return 'invalid_current';
	}
	if (input.currentPassword === input.newPassword) return 'unchanged';

	setPassword(db, user.id, await hashPassword(input.newPassword), false);
	invalidateUserSessions(db, user.id, input.currentSessionId);
	return 'ok';
}
