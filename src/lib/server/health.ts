import type { Db } from './db/client.ts';

/** Liveness check used by `/healthz` and the Docker healthcheck: the app runs and the database answers. */
export function checkHealth(getDb: () => Db): Response {
	const headers = { 'cache-control': 'no-store' };
	try {
		getDb().$client.prepare('SELECT 1').get();
		return Response.json({ status: 'ok' }, { headers });
	} catch (error) {
		console.error('Health check failed:', error);
		return Response.json({ status: 'error' }, { status: 503, headers });
	}
}
