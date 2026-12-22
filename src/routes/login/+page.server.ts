import { COOKIE_SECURE } from '$app/env/private';
import { fail, redirect } from '@sveltejs/kit';
import { messages } from '#lib/i18n/index.ts';
import { clientAddress } from '#lib/server/auth/client-address.ts';
import { setSessionCookie } from '#lib/server/auth/cookies.ts';
import { loginLimiter } from '#lib/server/auth/limiter-instance.ts';
import { attemptLogin } from '#lib/server/auth/login.ts';
import { createSession, generateSessionToken } from '#lib/server/auth/session.ts';
import { getDb } from '#lib/server/db/index.ts';
import { safeRedirectTarget } from '#lib/server/redirect.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	if (locals.user) redirect(303, safeRedirectTarget(url.searchParams.get('redirectTo')));
	return {};
};

export const actions: Actions = {
	default: async ({ request, cookies, getClientAddress, url, locals }) => {
		const form = await request.formData();
		const username = String(form.get('username') ?? '').slice(0, 64);
		const password = String(form.get('password') ?? '').slice(0, 256);

		const db = getDb();
		const result = await attemptLogin(db, loginLimiter, {
			ip: clientAddress(getClientAddress),
			username,
			password
		});

		if (!result.ok) {
			const t = messages(locals.locale);
			const message =
				result.reason === 'rate_limited'
					? t.login.tooManyAttempts(Math.max(1, Math.ceil(result.retryAfterMs / 60_000)))
					: t.login.invalid;
			return fail(result.reason === 'rate_limited' ? 429 : 400, { username, message });
		}

		const token = generateSessionToken();
		const session = createSession(db, token, result.user.id);
		setSessionCookie(cookies, token, session.expiresAt, COOKIE_SECURE);

		const target = result.user.mustChangePassword
			? '/settings'
			: safeRedirectTarget(url.searchParams.get('redirectTo'));
		redirect(303, target);
	}
};
