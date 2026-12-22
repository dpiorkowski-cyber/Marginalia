import { describe, expect, it, vi } from 'vitest';
import { openDatabase } from './db/client.ts';
import { checkHealth } from './health.ts';

describe('checkHealth', () => {
	it('returns 200 when the database answers', async () => {
		const db = openDatabase(':memory:');
		const response = checkHealth(() => db);
		db.$client.close();

		expect(response.status).toBe(200);
		expect(response.headers.get('cache-control')).toBe('no-store');
		expect(await response.json()).toEqual({ status: 'ok' });
	});

	it('returns 503 without details when the database fails', async () => {
		const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
		const db = openDatabase(':memory:');
		db.$client.close();

		const response = checkHealth(() => db);

		expect(response.status).toBe(503);
		expect(await response.json()).toEqual({ status: 'error' });
		expect(consoleError).toHaveBeenCalled();
		consoleError.mockRestore();
	});
});
