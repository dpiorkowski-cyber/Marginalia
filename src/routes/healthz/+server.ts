import { getDb } from '#lib/server/db/index.ts';
import { checkHealth } from '#lib/server/health.ts';
import type { RequestHandler } from './$types';

// Public on purpose: used by the Docker healthcheck. Must stay outside the auth guard (M1).
export const GET: RequestHandler = () => checkHealth(getDb);
