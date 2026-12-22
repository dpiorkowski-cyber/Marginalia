import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../db/client.ts';
import { createUser, disableUser } from '../repo/users.ts';
import { createTestDb } from '../testing/db.ts';
import { attemptLogin } from './login.ts';
import { hashPassword } from './password.ts';
import { LoginRateLimiter } from './rate-limit.ts';

const PASSWORD = 'tajne-haslo-123';

describe('attemptLogin', () => {
	let passwordHash: string;
	let db: Db;
	let limiter: LoginRateLimiter;

	beforeAll(async () => {
		passwordHash = await hashPassword(PASSWORD);
	});

	beforeEach(() => {
		db = createTestDb();
		limiter = new LoginRateLimiter();
		createUser(db, { username: 'ala', displayName: 'Ala', passwordHash });
	});

	afterEach(() => {
		db.$client.close();
	});

	const login = (username: string, password: string) =>
		attemptLogin(db, limiter, { ip: '10.0.0.1', username, password });

	it('accepts correct credentials, ignoring username case and whitespace', async () => {
		const result = await login(' Ala ', PASSWORD);
		expect(result.ok && result.user.username).toBe('ala');
	});

	it('rejects a wrong password and an unknown user with the same reason', async () => {
		expect(await login('ala', 'zle-haslo-123')).toEqual({ ok: false, reason: 'invalid' });
		expect(await login('nikt', PASSWORD)).toEqual({ ok: false, reason: 'invalid' });
	});

	it('does not let a disabled user log in, even with the right password', async () => {
		const bob = createUser(db, { username: 'bob', displayName: 'Bob', passwordHash });
		disableUser(db, bob.id);
		expect(await login('bob', PASSWORD)).toEqual({ ok: false, reason: 'invalid' });
	});

	it('rate-limits after 5 failures, even for the correct password', async () => {
		for (let i = 0; i < 5; i++) await login('ala', 'zle-haslo-123');
		const result = await login('ala', PASSWORD);
		expect(result.ok).toBe(false);
		expect(!result.ok && result.reason).toBe('rate_limited');
	});

	it('keeps separate buckets per client IP and shares one for the same IP', async () => {
		const loginFrom = (ip: string, password: string) =>
			attemptLogin(db, limiter, { ip, username: 'ala', password });
		for (let i = 0; i < 5; i++) await loginFrom('100.64.0.1', 'zle-haslo-123');
		expect(await loginFrom('100.64.0.1', PASSWORD)).toMatchObject({ reason: 'rate_limited' });
		expect((await loginFrom('100.64.0.2', PASSWORD)).ok).toBe(true);
	});

	it('clears the failure counter after a successful login', async () => {
		for (let i = 0; i < 4; i++) await login('ala', 'zle-haslo-123');
		expect((await login('ala', PASSWORD)).ok).toBe(true);
		for (let i = 0; i < 4; i++) await login('ala', 'zle-haslo-123');
		expect((await login('ala', PASSWORD)).ok).toBe(true);
	});
});
