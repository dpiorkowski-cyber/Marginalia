import { defineConfig, devices } from '@playwright/test';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// End-to-end smoke tests (ADR-019): production build on its own port with a temporary
// database, so the dev server (7227) and the real data/ directory are never touched.
const PORT = 7237;
const ORIGIN = `http://127.0.0.1:${PORT}`;
const DATABASE_PATH = join(tmpdir(), 'marginalia-e2e', 'marginalia-e2e.db');

export default defineConfig({
	testDir: 'tests/e2e',
	// Both projects share one database; tests use per-project titles, run one at a time.
	fullyParallel: false,
	workers: 1,
	forbidOnly: !!process.env.CI,
	retries: 0,
	reporter: [['list']],
	// Polish Accept-Language: without a locale cookie the app follows the browser (ADR-027).
	use: { baseURL: ORIGIN, locale: 'pl-PL', trace: 'retain-on-failure' },
	projects: [
		{ name: 'desktop', use: { ...devices['Desktop Chrome'] } },
		// 390 px phone in Chromium (no extra browser download).
		{
			name: 'phone',
			use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, hasTouch: true }
		}
	],
	webServer: {
		command: 'pnpm build && node tests/e2e/setup-db.ts && node build',
		url: `${ORIGIN}/healthz`,
		reuseExistingServer: false,
		timeout: 180_000,
		env: {
			DATABASE_PATH,
			HOST: '127.0.0.1',
			PORT: String(PORT),
			ORIGIN,
			COOKIE_SECURE: 'false'
		}
	}
});
