import { COOKIE_SECURE } from '$app/env/private';
import { redirect } from '@sveltejs/kit';
import { LOCALE_COOKIE, isLocale } from '#lib/i18n/index.ts';
import { safeRedirectTarget } from '#lib/server/redirect.ts';
import type { Actions, PageServerLoad } from './$types';

// Language switch (ADR-027): a plain form POST from the menu or the login page, so it works
// without JavaScript. Public, like /login; it only sets a cookie and goes back.
const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;

export const load: PageServerLoad = () => {
	redirect(303, '/');
};

export const actions: Actions = {
	default: async ({ request, cookies }) => {
		const form = await request.formData();
		const locale = form.get('locale');
		if (isLocale(locale)) {
			cookies.set(LOCALE_COOKIE, locale, {
				path: '/',
				httpOnly: true,
				sameSite: 'lax',
				secure: COOKIE_SECURE,
				maxAge: ONE_YEAR_SECONDS
			});
		}
		const back = form.get('redirectTo');
		redirect(303, safeRedirectTarget(typeof back === 'string' ? back : null));
	}
};
