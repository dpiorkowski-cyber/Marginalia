import { fail } from '@sveltejs/kit';
import { z } from 'zod';
import { messages } from '#lib/i18n/index.ts';
import {
	createUserWithTemporaryPassword,
	resetPasswordAsAdmin,
	setUserDisabled
} from '#lib/server/auth/admin-users.ts';
import { requireAdmin } from '#lib/server/auth/guards.ts';
import { getDb } from '#lib/server/db/index.ts';
import { UsernameTakenError, listUsers } from '#lib/server/repo/users.ts';
import { firstIssue, formSchemas } from '#lib/validation.ts';
import type { Actions, PageServerLoad } from './$types';

const targetSchema = z.object({ userId: z.coerce.number().int().positive() });

export const load: PageServerLoad = ({ locals }) => {
	const admin = requireAdmin(locals);
	// Never send password hashes to the page.
	const users = listUsers(getDb()).map((u) => ({
		id: u.id,
		username: u.username,
		displayName: u.displayName,
		role: u.role,
		mustChangePassword: u.mustChangePassword,
		disabled: u.disabledAt !== null,
		isSelf: u.id === admin.id
	}));
	return { users };
};

async function parseTarget(request: Request) {
	return targetSchema.safeParse({ userId: (await request.formData()).get('userId') });
}

export const actions: Actions = {
	create: async ({ locals, request }) => {
		requireAdmin(locals);
		const t = messages(locals.locale);
		const form = await request.formData();
		const username = String(form.get('username') ?? '');
		const displayName = String(form.get('displayName') ?? '');
		const schemas = formSchemas(t);
		const parsed = z
			.object({ username: schemas.username, displayName: schemas.displayName })
			.safeParse({ username, displayName });
		if (!parsed.success) {
			return fail(400, {
				action: 'create' as const,
				message: firstIssue(parsed.error, t),
				username,
				displayName
			});
		}

		try {
			const { user, temporaryPassword } = await createUserWithTemporaryPassword(
				getDb(),
				parsed.data
			);
			return { action: 'create' as const, temporaryPassword, forUser: user.displayName };
		} catch (e) {
			if (e instanceof UsernameTakenError) {
				return fail(400, {
					action: 'create' as const,
					message: t.adminUsers.usernameTaken,
					username,
					displayName
				});
			}
			throw e;
		}
	},

	reset: async ({ locals, request }) => {
		const admin = requireAdmin(locals);
		const t = messages(locals.locale);
		const parsed = await parseTarget(request);
		if (!parsed.success) return fail(400, { message: t.adminUsers.userNotFound });

		const outcome = await resetPasswordAsAdmin(getDb(), admin.id, parsed.data.userId);
		if (outcome.result === 'self') return fail(400, { message: t.adminUsers.cannotResetSelf });
		if (outcome.result === 'not_found') return fail(404, { message: t.adminUsers.userNotFound });
		return { temporaryPassword: outcome.temporaryPassword, forUser: outcome.user.displayName };
	},

	disable: async ({ locals, request }) => {
		const admin = requireAdmin(locals);
		const t = messages(locals.locale);
		const parsed = await parseTarget(request);
		if (!parsed.success) return fail(400, { message: t.adminUsers.userNotFound });

		const outcome = setUserDisabled(getDb(), admin.id, parsed.data.userId, true);
		if (outcome.result === 'self') return fail(400, { message: t.adminUsers.cannotDisableSelf });
		if (outcome.result === 'not_found' || !outcome.user) {
			return fail(404, { message: t.adminUsers.userNotFound });
		}
		return { notice: t.adminUsers.disabled(outcome.user.displayName) };
	},

	enable: async ({ locals, request }) => {
		const admin = requireAdmin(locals);
		const t = messages(locals.locale);
		const parsed = await parseTarget(request);
		if (!parsed.success) return fail(400, { message: t.adminUsers.userNotFound });

		const outcome = setUserDisabled(getDb(), admin.id, parsed.data.userId, false);
		if (outcome.result === 'not_found' || !outcome.user) {
			return fail(404, { message: t.adminUsers.userNotFound });
		}
		return { notice: t.adminUsers.enabled(outcome.user.displayName) };
	}
};
