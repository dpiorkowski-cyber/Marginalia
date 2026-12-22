import { fail, redirect } from '@sveltejs/kit';
import { messages } from '#lib/i18n/index.ts';
import { changeOwnPassword } from '#lib/server/auth/account.ts';
import { requireUser } from '#lib/server/auth/guards.ts';
import { getDb } from '#lib/server/db/index.ts';
import { updateDisplayName } from '#lib/server/repo/users.ts';
import { firstIssue, formSchemas } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

// /settings stays reachable while a temporary password is pending (allowPendingPasswordChange).

export const load: PageServerLoad = ({ locals }) => {
	const user = requireUser(locals, { allowPendingPasswordChange: true });
	return { mustChangePassword: user.mustChangePassword };
};

export const actions: Actions = {
	profile: async ({ locals, request }) => {
		const user = requireUser(locals, { allowPendingPasswordChange: true });
		const t = messages(locals.locale);
		const form = await request.formData();
		const parsed = formSchemas(t).profileForm.safeParse({
			displayName: form.get('displayName') ?? ''
		});
		if (!parsed.success) {
			return fail(400, { form: 'profile' as const, message: firstIssue(parsed.error, t) });
		}

		updateDisplayName(getDb(), user.id, parsed.data.displayName);
		// locals were loaded before the action; keep the re-rendered page (no-JS POST) in sync.
		locals.user = { ...user, displayName: parsed.data.displayName };
		return { form: 'profile' as const, success: t.settings.profileSaved };
	},

	password: async ({ locals, request }) => {
		const user = requireUser(locals, { allowPendingPasswordChange: true });
		const t = messages(locals.locale);
		const session = locals.session;
		if (!session) redirect(303, '/login');

		const form = await request.formData();
		const parsed = formSchemas(t).changePasswordForm.safeParse({
			currentPassword: form.get('currentPassword') ?? '',
			newPassword: form.get('newPassword') ?? '',
			confirmPassword: form.get('confirmPassword') ?? ''
		});
		if (!parsed.success) {
			return fail(400, { form: 'password' as const, message: firstIssue(parsed.error, t) });
		}

		const result = await changeOwnPassword(getDb(), {
			userId: user.id,
			currentSessionId: session.id,
			currentPassword: parsed.data.currentPassword,
			newPassword: parsed.data.newPassword
		});
		if (result === 'invalid_current') {
			return fail(400, { form: 'password' as const, message: t.settings.currentPasswordInvalid });
		}
		if (result === 'unchanged') {
			return fail(400, { form: 'password' as const, message: t.settings.passwordUnchanged });
		}

		// A temporary password has just been replaced: let the user into the app.
		if (user.mustChangePassword) redirect(303, '/');
		return { form: 'password' as const, success: t.settings.passwordSaved };
	}
};
