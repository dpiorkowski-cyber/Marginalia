import { requireUser } from '#lib/server/auth/guards.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => {
	// /settings must stay reachable while a temporary password is pending; pages guard themselves too.
	const user = requireUser(locals, { allowPendingPasswordChange: true });
	return { user };
};
