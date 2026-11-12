import type { Db } from '../db/client.ts';
import type { User } from '../db/schema.ts';
import { getUserByUsername } from '../repo/users.ts';
import { hashPassword, verifyPassword } from './password.ts';
import { LoginRateLimiter } from './rate-limit.ts';

export type LoginResult =
	| { ok: true; user: User }
	| { ok: false; reason: 'invalid' }
	| { ok: false; reason: 'rate_limited'; retryAfterMs: number };

// Verifying against a dummy hash for unknown users keeps response times similar,
// so the login form does not reveal which usernames exist.
let dummyHash: Promise<string> | undefined;
function getDummyHash(): Promise<string> {
	dummyHash ??= hashPassword('marginalia-dummy-password');
	return dummyHash;
}

/** Checks credentials with rate limiting. Disabled accounts fail like a wrong password. */
export async function attemptLogin(
	db: Db,
	limiter: LoginRateLimiter,
	input: { ip: string; username: string; password: string }
): Promise<LoginResult> {
	const username = input.username.trim().toLowerCase();
	const key = LoginRateLimiter.key(input.ip, username);

	const decision = limiter.check(key);
	if (!decision.allowed) {
		return { ok: false, reason: 'rate_limited', retryAfterMs: decision.retryAfterMs };
	}

	const user = username ? getUserByUsername(db, username) : undefined;
	const passwordOk = await verifyPassword(
		user?.passwordHash ?? (await getDummyHash()),
		input.password
	);

	if (!user || !passwordOk || user.disabledAt !== null) {
		limiter.recordFailure(key);
		return { ok: false, reason: 'invalid' };
	}

	limiter.reset(key);
	return { ok: true, user };
}
