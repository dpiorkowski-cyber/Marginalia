import { COOKIE_SECURE } from '$app/env/private';
import { redirect } from '@sveltejs/kit';
import { deleteSessionCookie } from '#lib/server/auth/cookies.ts';
import { invalidateSession } from '#lib/server/auth/session.ts';
import { getDb } from '#lib/server/db/index.ts';
import type { Actions, PageServerLoad } from './$types';

// Logging out only via POST (form in the menu); a GET just goes back home.
export const load: PageServerLoad = () => {
	redirect(303, '/');
};

export const actions: Actions = {
	default: ({ locals, cookies }) => {
		if (locals.session) invalidateSession(getDb(), locals.session.id);
		deleteSessionCookie(cookies, COOKIE_SECURE);
		redirect(303, '/login');
	}
};
