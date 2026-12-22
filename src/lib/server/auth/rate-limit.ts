// In-memory limiter for failed logins, keyed by (IP, username). State is lost on restart, which is fine.

export type RateLimitDecision = { allowed: true } | { allowed: false; retryAfterMs: number };

type Entry = { failures: number; windowStart: number };

export type RateLimiterOptions = {
	maxFailures?: number;
	windowMs?: number;
	now?: () => number;
};

const MAX_TRACKED_KEYS = 10_000;

export class LoginRateLimiter {
	private readonly entries = new Map<string, Entry>();
	private readonly maxFailures: number;
	private readonly windowMs: number;
	private readonly now: () => number;

	constructor(options: RateLimiterOptions = {}) {
		this.maxFailures = options.maxFailures ?? 5;
		this.windowMs = options.windowMs ?? 15 * 60 * 1000;
		this.now = options.now ?? Date.now;
	}

	static key(ip: string, username: string): string {
		return `${ip}\n${username.trim().toLowerCase()}`;
	}

	check(key: string): RateLimitDecision {
		const entry = this.current(key);
		if (!entry || entry.failures < this.maxFailures) return { allowed: true };
		return { allowed: false, retryAfterMs: entry.windowStart + this.windowMs - this.now() };
	}

	recordFailure(key: string): void {
		const entry = this.current(key);
		if (entry) {
			entry.failures += 1;
			return;
		}
		if (this.entries.size >= MAX_TRACKED_KEYS) this.prune();
		this.entries.set(key, { failures: 1, windowStart: this.now() });
	}

	reset(key: string): void {
		this.entries.delete(key);
	}

	private current(key: string): Entry | undefined {
		const entry = this.entries.get(key);
		if (entry && this.now() - entry.windowStart >= this.windowMs) {
			this.entries.delete(key);
			return undefined;
		}
		return entry;
	}

	private prune(): void {
		const now = this.now();
		for (const [key, entry] of this.entries) {
			if (now - entry.windowStart >= this.windowMs) this.entries.delete(key);
		}
		// Still full (e.g. a flood of distinct keys): drop the oldest entries.
		for (const key of this.entries.keys()) {
			if (this.entries.size < MAX_TRACKED_KEYS) break;
			this.entries.delete(key);
		}
	}
}
