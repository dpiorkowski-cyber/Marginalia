import { describe, expect, it } from 'vitest';
import { LoginRateLimiter } from './rate-limit.ts';

const MINUTE = 60 * 1000;

function setup() {
	let now = 0;
	const limiter = new LoginRateLimiter({ now: () => now });
	return { limiter, advance: (ms: number) => (now += ms) };
}

describe('LoginRateLimiter', () => {
	it('blocks after 5 failures within 15 minutes', () => {
		const { limiter, advance } = setup();
		const key = LoginRateLimiter.key('10.0.0.1', 'ala');
		for (let i = 0; i < 5; i++) {
			expect(limiter.check(key).allowed).toBe(true);
			limiter.recordFailure(key);
			advance(MINUTE);
		}
		const decision = limiter.check(key);
		expect(decision).toEqual({ allowed: false, retryAfterMs: 10 * MINUTE });
	});

	it('allows again once the window has passed', () => {
		const { limiter, advance } = setup();
		const key = LoginRateLimiter.key('10.0.0.1', 'ala');
		for (let i = 0; i < 5; i++) limiter.recordFailure(key);
		advance(15 * MINUTE);
		expect(limiter.check(key).allowed).toBe(true);
	});

	it('resets after a successful login', () => {
		const { limiter } = setup();
		const key = LoginRateLimiter.key('10.0.0.1', 'ala');
		for (let i = 0; i < 4; i++) limiter.recordFailure(key);
		limiter.reset(key);
		for (let i = 0; i < 4; i++) limiter.recordFailure(key);
		expect(limiter.check(key).allowed).toBe(true);
	});

	it('tracks IP and username pairs independently, ignoring username case', () => {
		const { limiter } = setup();
		for (let i = 0; i < 5; i++) limiter.recordFailure(LoginRateLimiter.key('10.0.0.1', 'Ala'));
		expect(limiter.check(LoginRateLimiter.key('10.0.0.1', 'ala')).allowed).toBe(false);
		expect(limiter.check(LoginRateLimiter.key('10.0.0.1', 'bob')).allowed).toBe(true);
		expect(limiter.check(LoginRateLimiter.key('10.0.0.2', 'ala')).allowed).toBe(true);
	});
});
