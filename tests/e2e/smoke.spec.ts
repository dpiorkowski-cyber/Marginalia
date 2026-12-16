import { expect, test, type Page } from '@playwright/test';
import { en } from '../../src/lib/i18n/en.ts';
import { pl } from '../../src/lib/i18n/pl.ts';
import { E2E_PASSWORD } from './constants.ts';

// Main path through the app (M4): sign in, add a work, journal it, find it again.
// Runs in both projects (desktop and 390 px phone) against one database, so titles
// carry the project name.

async function signIn(page: Page, username: string) {
	await page.goto('/login');
	await page.getByLabel(pl.login.username).fill(username);
	await page.getByLabel(pl.login.password).fill(E2E_PASSWORD);
	await page.getByRole('button', { name: pl.login.submit }).click();
	await expect(page).toHaveURL('/');
}

test('adds a work, journals it and finds it in lists, search and timeline', async ({
	page
}, testInfo) => {
	const title = `Żółw na łące (${testInfo.project.name})`;
	await signIn(page, 'bob');

	await page.goto('/works/new');
	await page.getByLabel(pl.works.category).selectOption({ label: pl.catalog.categories.books });
	await page.getByLabel(pl.works.title, { exact: true }).fill(title);
	await page.getByLabel(pl.works.creator).fill('Anna Testowa');
	await page.getByRole('button', { name: pl.works.save }).click();
	await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();

	await page.getByRole('button', { name: pl.journal.addToJournal }).click();
	await expect(page).toHaveURL(/\/engagements\/\d+$/);
	await expect(page.getByRole('heading', { level: 1 })).toContainText(title);

	await page.getByLabel(pl.journal.entryBody).fill('Piękna **opowieść** o cierpliwości.');
	await page.getByRole('button', { name: pl.journal.saveEntry }).click();
	await expect(page.locator('strong', { hasText: 'opowieść' })).toBeVisible();

	// "Moje dzieła": on the "Wszystkie" tab and on the "Książki" tab; "Wszystkie dzieła" too.
	await page.goto('/mine');
	await expect(page.getByRole('link', { name: title })).toBeVisible();
	await page
		.getByRole('navigation', { name: pl.browse.tabsLabel })
		.getByRole('link', { name: pl.catalog.categories.books })
		.click();
	await expect(page).toHaveURL('/mine/books');
	await expect(page.getByRole('link', { name: title })).toBeVisible();
	await page.goto('/catalog/books');
	await expect(page.getByRole('link', { name: title })).toBeVisible();
	// A drop-down filter applies right away, without the submit button.
	await page.getByText(pl.browse.filters).click();
	const myStatus = page.getByLabel(pl.browse.myStatus);
	await myStatus.selectOption('none');
	await expect(page).toHaveURL(/[?&]status=none/);
	await expect(page.getByRole('link', { name: title })).toBeHidden();
	await myStatus.selectOption('');
	await expect(page).toHaveURL(/[?&]status=(&|$)/);
	await expect(page.getByRole('link', { name: title })).toBeVisible();
	await expect(myStatus).toBeVisible();
	// The old category address redirects.
	await page.goto('/c/books?scope=all');
	await expect(page).toHaveURL('/catalog/books');

	// Search without Polish letters finds the title...
	await page.goto('/search');
	await page.getByLabel(pl.search.text).fill('zolw lac');
	await page.getByRole('button', { name: pl.search.submit }).click();
	await expect(page).toHaveURL(/q=zolw/);
	await expect(page.getByRole('link', { name: title })).toBeVisible();

	// ...and words of my note, with the matched word highlighted.
	await page.goto('/search?q=cierpliwosc');
	await expect(page.getByRole('link', { name: title })).toBeVisible();
	await expect(page.locator('mark', { hasText: 'cierpliwości' }).first()).toBeVisible();

	// Timeline: this month has the start (today) and the entry.
	await page.goto('/timeline');
	await expect(page.getByRole('link', { name: title }).first()).toBeVisible();
	await expect(page.getByText(pl.timeline.events.entry).first()).toBeVisible();

	// Reports: "Raporty" opens this month, where the work was started and journaled today.
	await page.goto('/reports');
	await expect(page).toHaveURL(/\/reports\/\d{4}\/\d{2}$/);
	const started = page.getByRole('region', { name: pl.reports.started });
	await expect(started.getByRole('link', { name: title })).toBeVisible();
	await expect(page.getByRole('region', { name: pl.reports.longestEntry })).toContainText(title);

	// The yearly report draws its charts (Chart.js) without console or CSP errors.
	const problems: string[] = [];
	page.on('console', (message) => {
		if (message.type() === 'error') problems.push(message.text());
	});
	page.on('pageerror', (err) => problems.push(err.message));
	await page.getByRole('link', { name: /^Cały rok \d{4}$/ }).click();
	await expect(page).toHaveURL(/\/reports\/\d{4}$/);
	await expect(page.locator('figure canvas')).toHaveCount(3);
	for (const canvas of await page.locator('figure canvas').all()) {
		await expect(canvas).toBeVisible();
		expect((await canvas.boundingBox())?.height ?? 0).toBeGreaterThan(100);
	}
	const byCategory = page.getByRole('region', { name: pl.reports.byCategory });
	await expect(
		byCategory.getByRole('rowheader', { name: pl.catalog.categories.books })
	).toBeVisible();
	expect(problems).toEqual([]);
});

test('special characters in the search box do not break the page', async ({ page }) => {
	await signIn(page, 'bob');
	for (const q of ['"', 'NEAR(', '*', '-)', 'a" OR "b']) {
		const response = await page.goto(`/search?q=${encodeURIComponent(q)}`);
		expect(response?.status()).toBe(200);
		await expect(page.getByRole('heading', { level: 1, name: pl.search.title })).toBeVisible();
	}
});

test('other people’s private notes never show up in my search', async ({ page }, testInfo) => {
	const word = `tajemnica${testInfo.project.name}`;
	const title = `Sekretne dzieło (${testInfo.project.name})`;

	await signIn(page, 'ala');
	await page.goto('/works/new');
	await page.getByLabel(pl.works.category).selectOption({ label: pl.catalog.categories.films });
	await page.getByLabel(pl.works.title, { exact: true }).fill(title);
	await page.getByRole('button', { name: pl.works.save }).click();
	await page.getByRole('button', { name: pl.journal.addToJournal }).click();
	await page.getByLabel(pl.journal.entryBody).fill(`Moja ${word}.`);
	await page.getByRole('button', { name: pl.journal.saveEntry }).click();
	await expect(page.getByText(word)).toBeVisible();
	await page.context().clearCookies();

	await signIn(page, 'bob');
	for (const scope of ['mine', 'all']) {
		await page.goto(`/search?q=${word}&scope=${scope}`);
		await expect(page.getByText(pl.search.noResults)).toBeVisible();
	}
});

test('reports export to Markdown and fit the screen', async ({ page, request }) => {
	await signIn(page, 'bob');
	await page.goto('/reports');
	const noSideScroll = async () =>
		expect(
			await page.evaluate(
				() => document.documentElement.scrollWidth - document.documentElement.clientWidth
			)
		).toBeLessThanOrEqual(0);
	await noSideScroll();

	const monthly = page.waitForEvent('download');
	await page.getByRole('link', { name: pl.reports.exportMarkdown }).click();
	const monthFile = await monthly;
	expect(monthFile.suggestedFilename()).toMatch(/^marginalia-raport-\d{4}-\d{2}\.md$/);
	const monthText = await (await monthFile.createReadStream()).toArray();
	expect(Buffer.concat(monthText).toString('utf8')).toMatch(/^# Raport miesięczny: /);

	await page.getByRole('link', { name: /^Cały rok \d{4}$/ }).click();
	await expect(page.locator('figure canvas')).toHaveCount(3);
	await noSideScroll();
	const yearly = page.waitForEvent('download');
	await page.getByRole('link', { name: pl.reports.exportMarkdown }).click();
	expect((await yearly).suggestedFilename()).toMatch(/^marginalia-raport-\d{4}\.md$/);

	// Without a session the export redirects to the login page.
	const response = await request.get('/reports/2026/export', { maxRedirects: 0 });
	expect(response.status()).toBe(303);
	expect(response.headers().location).toMatch(/^\/login\b/);
	// A bad period is not found.
	expect((await page.goto('/reports/2026/13'))?.status()).toBe(404);
});

test('exports my data as JSON from the settings', async ({ page, request }) => {
	await signIn(page, 'bob');
	await page.goto('/settings');
	const download = page.waitForEvent('download');
	await page.getByRole('link', { name: pl.settings.exportDownload }).click();
	const file = await download;
	expect(file.suggestedFilename()).toMatch(/^marginalia-eksport-bob-\d{8}\.json$/);
	const chunks = await (await file.createReadStream()).toArray();
	const data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
	expect(data).toMatchObject({
		format: 'marginalia-export',
		version: 1,
		user: { username: 'bob' }
	});
	// Bob's own work from the first test is there; Ala's private notes never are.
	expect(JSON.stringify(data)).not.toContain('tajemnica');

	const response = await request.get('/settings/export', { maxRedirects: 0 });
	expect(response.status()).toBe(303);
	expect(response.headers().location).toMatch(/^\/login\b/);
});

test('the menu works as a drawer on a phone', async ({ page }, testInfo) => {
	test.skip(testInfo.project.name !== 'phone', 'Drawer only on narrow screens');
	await signIn(page, 'bob');

	const menu = page.getByRole('navigation', { name: pl.nav.label });
	await expect(menu.getByRole('link', { name: pl.nav.timeline })).not.toBeInViewport();
	await page.getByLabel(pl.nav.open).click();
	await expect(menu.getByRole('link', { name: pl.nav.timeline })).toBeInViewport();
	await menu.getByRole('link', { name: pl.nav.search }).click();
	await expect(page).toHaveURL('/search');
	await expect(menu.getByRole('link', { name: pl.nav.timeline })).not.toBeInViewport();

	// No horizontal scrolling at 390 px.
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth
	);
	expect(overflow).toBeLessThanOrEqual(0);
});

test.describe('language', () => {
	test.use({ javaScriptEnabled: false });

	test('switches between Polish and English without JavaScript', async ({ page }) => {
		await page.goto('/login?redirectTo=%2Fsearch');
		const html = page.locator('html');
		await expect(html).toHaveAttribute('lang', 'pl');

		await page.getByRole('button', { name: 'EN', exact: true }).click();
		await expect(page).toHaveURL('/login?redirectTo=%2Fsearch');
		await expect(html).toHaveAttribute('lang', 'en');
		await expect(page.getByRole('button', { name: 'EN', exact: true })).toHaveAttribute(
			'aria-pressed',
			'true'
		);
		await expect(page.getByRole('heading', { name: en.login.title })).toBeVisible();

		// Signed in, the pages and the menu are English too.
		await page.getByLabel(en.login.username).fill('bob');
		await page.getByLabel(en.login.password).fill(E2E_PASSWORD);
		await page.getByRole('button', { name: en.login.submit }).click();
		await expect(page).toHaveURL('/search');
		await expect(page.getByRole('heading', { level: 1, name: en.search.title })).toBeVisible();
		await expect(page.getByRole('link', { name: en.nav.timeline })).toBeAttached();
		await page.goto('/catalog/books');
		await expect(page).toHaveTitle(
			`${en.nav.allWorks}: ${en.catalog.categories.books} · ${en.app.name}`
		);
		await page.context().clearCookies({ name: 'session' });

		// The choice is remembered in a cookie.
		await page.goto('/login');
		await expect(html).toHaveAttribute('lang', 'en');

		await page.getByRole('button', { name: 'PL', exact: true }).click();
		await expect(html).toHaveAttribute('lang', 'pl');
	});
});

test.describe('language from the browser', () => {
	test.use({ locale: 'en-GB' });

	test('follows Accept-Language until a language is chosen', async ({ page }) => {
		await page.goto('/login');
		await expect(page.locator('html')).toHaveAttribute('lang', 'en');
	});
});
