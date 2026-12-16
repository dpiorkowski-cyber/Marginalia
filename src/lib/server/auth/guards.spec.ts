import { isHttpError, isRedirect } from '@sveltejs/kit';
import { describe, expect, it } from 'vitest';
import { guardRedirect, requireAdmin, requireUser } from './guards.ts';
import type { SessionUser } from './session.ts';

const user: SessionUser = {
	id: 2,
	username: 'bob',
	displayName: 'Bob',
	role: 'user',
	mustChangePassword: false
};
const admin: SessionUser = { ...user, id: 1, username: 'ala', role: 'admin' };
const pendingChange: SessionUser = { ...user, mustChangePassword: true };

function thrown(fn: () => unknown): unknown {
	try {
		fn();
	} catch (e) {
		return e;
	}
	throw new Error('expected the call to throw');
}

describe('requireUser', () => {
	it('redirects anonymous users to /login', () => {
		const e = thrown(() => requireUser({ user: null }));
		expect(isRedirect(e) && e.location).toBe('/login');
	});

	it('returns signed-in users and admins', () => {
		expect(requireUser({ user })).toBe(user);
		expect(requireUser({ user: admin })).toBe(admin);
	});

	it('sends users with a temporary password to /settings unless allowed', () => {
		const e = thrown(() => requireUser({ user: pendingChange }));
		expect(isRedirect(e) && e.location).toBe('/settings');
		expect(requireUser({ user: pendingChange }, { allowPendingPasswordChange: true })).toBe(
			pendingChange
		);
	});
});

describe('requireAdmin', () => {
	it('redirects anonymous users to /login', () => {
		const e = thrown(() => requireAdmin({ user: null }));
		expect(isRedirect(e) && e.location).toBe('/login');
	});

	it('answers 403 to regular users', () => {
		const e = thrown(() => requireAdmin({ user }));
		expect(isHttpError(e) && e.status).toBe(403);
	});

	it('lets admins through', () => {
		expect(requireAdmin({ user: admin })).toBe(admin);
	});
});

describe('guardRedirect (hook)', () => {
	const url = (path: string) => new URL(path, 'http://localhost');

	it('keeps public paths open for anonymous users', () => {
		expect(guardRedirect(url('/login'), null)).toBeNull();
		expect(guardRedirect(url('/healthz'), null)).toBeNull();
		expect(guardRedirect(url('/locale'), null)).toBeNull();
	});

	it('does not treat look-alike paths as public', () => {
		expect(guardRedirect(url('/loginx'), null)).toBe('/login?redirectTo=%2Floginx');
	});

	it('redirects anonymous users to /login and remembers where they were going', () => {
		expect(guardRedirect(url('/'), null)).toBe('/login');
		expect(guardRedirect(url('/admin/users?x=1'), null)).toBe(
			'/login?redirectTo=%2Fadmin%2Fusers%3Fx%3D1'
		);
	});

	it('lets signed-in users and admins through', () => {
		expect(guardRedirect(url('/'), user)).toBeNull();
		expect(guardRedirect(url('/admin/users'), admin)).toBeNull();
	});

	it('confines users with a temporary password to /settings and /logout', () => {
		expect(guardRedirect(url('/'), pendingChange)).toBe('/settings');
		expect(guardRedirect(url('/admin/users'), pendingChange)).toBe('/settings');
		expect(guardRedirect(url('/settings'), pendingChange)).toBeNull();
		expect(guardRedirect(url('/logout'), pendingChange)).toBeNull();
	});
});
