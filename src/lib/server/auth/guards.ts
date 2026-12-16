import { error, redirect } from '@sveltejs/kit';
import { pl } from '../../i18n/pl.ts';
import type { SessionUser } from './session.ts';

// Authorization helpers. Call one of them at the top of EVERY server load and form action;
// the hook-level guard below is only a second line of defense.

type LocalsWithUser = { user: SessionUser | null };

export const PUBLIC_PATHS = ['/login', '/healthz', '/locale'] as const;
// Paths reachable while the user still has to replace a temporary password.
const PASSWORD_CHANGE_PATHS = ['/settings', '/logout'] as const;

function matches(pathname: string, paths: readonly string[]): boolean {
	return paths.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export type RequireUserOptions = { allowPendingPasswordChange?: boolean };

/** Returns the signed-in user or redirects to the login page. */
export function requireUser(locals: LocalsWithUser, options: RequireUserOptions = {}): SessionUser {
	const user = locals.user;
	if (!user) redirect(303, '/login');
	if (user.mustChangePassword && !options.allowPendingPasswordChange) redirect(303, '/settings');
	return user;
}

/** Returns the signed-in admin, redirects anonymous users and answers 403 to everyone else. */
export function requireAdmin(locals: LocalsWithUser): SessionUser {
	const user = requireUser(locals);
	if (user.role !== 'admin') error(403, pl.errors.forbidden);
	return user;
}

/**
 * Hook-level guard: where should this request be redirected before it reaches any route?
 * Returns null when the request may proceed.
 */
export function guardRedirect(url: URL, user: SessionUser | null): string | null {
	const { pathname } = url;
	if (matches(pathname, PUBLIC_PATHS)) return null;

	if (!user) {
		const target = pathname + url.search;
		return target === '/' ? '/login' : `/login?redirectTo=${encodeURIComponent(target)}`;
	}

	if (user.mustChangePassword && !matches(pathname, PASSWORD_CHANGE_PATHS)) return '/settings';
	return null;
}
