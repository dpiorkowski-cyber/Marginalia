import { requireAdmin } from '#lib/server/auth/guards.ts';
import type { LayoutServerLoad } from './$types';

// Every page and action under /admin must still call requireAdmin itself (layouts do not guard actions).
export const load: LayoutServerLoad = ({ locals }) => {
	requireAdmin(locals);
	return {};
};
