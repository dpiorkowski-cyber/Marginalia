import { COOKIE_SECURE } from '$app/env/private';
import type { Handle } from '@sveltejs/kit/hooks';
import { deleteSessionCookie, setSessionCookie } from '#lib/server/auth/cookies.ts';
import { guardRedirect } from '#lib/server/auth/guards.ts';
import { SESSION_COOKIE, validateSessionToken } from '#lib/server/auth/session.ts';
import { getDb } from '#lib/server/db/index.ts';
import { LOCALE_COOKIE, resolveLocale } from '#lib/i18n/index.ts';
import { applySecurityHeaders } from '#lib/server/security-headers.ts';

export const handle: Handle = async ({ event, resolve }) => {
	event.locals.user = null;
	event.locals.session = null;
	event.locals.locale = resolveLocale(
		event.cookies.get(LOCALE_COOKIE),
		event.request.headers.get('accept-language')
	);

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

	// Second line of defense; every load and action still calls requireUser/requireAdmin.
	const location = guardRedirect(event.url, event.locals.user);
	if (location) {
		const response = new Response(null, { status: 303, headers: { location } });
		applySecurityHeaders(response.headers);
		return response;
	}

	const locale = event.locals.locale;
	const response = await resolve(event, {
		transformPageChunk: ({ html }) => html.replace('%lang%', locale)
	});
	applySecurityHeaders(response.headers);
	return response;
};
