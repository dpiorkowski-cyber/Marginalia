import { LoginRateLimiter } from './rate-limit.ts';

/** Process-wide login limiter (single Node process, in-memory by design). */
export const loginLimiter = new LoginRateLimiter();
