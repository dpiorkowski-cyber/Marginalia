import { COOKIE_SECURE } from '$app/env/private';
import type { Handle } from '@sveltejs/kit/hooks';
import { deleteSessionCookie, setSessionCookie } from '#lib/server/auth/cookies.ts';
import { SESSION_COOKIE, validateSessionToken } from '#lib/server/auth/session.ts';
import { getDb } from '#lib/server/db/index.ts';

export const handle: Handle = async ({ event, resolve }) => {
	event.locals.user = null;
	event.locals.session = null;

	const token = event.cookies.get(SESSION_COOKIE);
	if (token) {
		const result = validateSessionToken(getDb(), token);
		if (result) {
			event.locals.user = result.user;
			event.locals.session = result.session;
			if (result.renewed) {
				setSessionCookie(event.cookies, token, result.session.expiresAt, COOKIE_SECURE);
			}
		} else {
			deleteSessionCookie(event.cookies, COOKIE_SECURE);
		}
	}

	return resolve(event);
};
