<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { messages } from '#lib/i18n/index.ts';
	import LocaleSwitcher from './LocaleSwitcher.svelte';

	const msg = $derived(messages(page.data.locale));

	type Props = {
		user: { displayName: string; role: 'admin' | 'user' };
	};

	let { user }: Props = $props();

	// Drawer state lives in a checkbox, so the menu also opens and closes without JavaScript.
	let open = $state(false);
	afterNavigate(() => {
		open = false;
	});

	// "Moje dzieła" / "Wszystkie dzieła" open category tabs on their pages (ADR-020).
	const mainLinks = $derived([
		{ href: resolve('/(app)'), label: msg.nav.home },
		{ href: resolve('/(app)/mine/[[slug]]', {}), label: msg.nav.myWorks },
		{ href: resolve('/(app)/catalog/[[slug]]', {}), label: msg.nav.allWorks }
	]);

	// Hiding the admin link is cosmetic; /admin is guarded on the server.
	const links = $derived([
		{ href: resolve('/(app)/timeline'), label: msg.nav.timeline },
		{ href: resolve('/(app)/search'), label: msg.nav.search },
		{ href: resolve('/(app)/reports'), label: msg.nav.reports },
		{ href: resolve('/(app)/works/new'), label: msg.nav.addWork },
		{ href: resolve('/(app)/settings'), label: msg.nav.settings },
		...(user.role === 'admin'
			? [{ href: resolve('/(app)/admin/users'), label: msg.nav.adminUsers }]
			: [])
	]);

	function isActive(href: string): boolean {
		const path = page.url.pathname;
		return href === '/' ? path === '/' : path === href || path.startsWith(`${href}/`);
	}
</script>

<input id="nav-drawer" type="checkbox" class="peer sr-only" bind:checked={open} />

<!-- Mobile top bar -->
<header
	class="sticky top-0 z-20 flex items-center gap-3 border-b border-stone-200 bg-white px-4 py-3 md:hidden"
>
	<label
		for="nav-drawer"
		class="cursor-pointer rounded p-1 text-stone-700 hover:bg-stone-100"
		aria-label={msg.nav.open}
	>
		<svg class="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
			<path stroke-linecap="round" d="M4 6h16M4 12h16M4 18h16" />
		</svg>
	</label>
	<span class="flex-1 font-semibold text-stone-900">{msg.app.name}</span>
	<LocaleSwitcher />
</header>

<!-- Backdrop (mobile, drawer open) -->
<label
	for="nav-drawer"
	class="fixed inset-0 z-30 hidden bg-stone-900/40 peer-checked:block md:peer-checked:hidden"
	aria-label={msg.nav.close}
></label>

<aside
	class="fixed inset-y-0 left-0 z-40 flex w-64 -translate-x-full flex-col border-r border-stone-200 bg-white transition-transform peer-checked:translate-x-0 md:sticky md:top-0 md:h-screen md:translate-x-0"
>
	<div class="flex items-center justify-between px-5 py-5">
		<a href={resolve('/(app)')} class="text-xl font-semibold text-stone-900">{msg.app.name}</a>
		<label
			for="nav-drawer"
			class="cursor-pointer rounded p-1 text-stone-500 hover:bg-stone-100 md:hidden"
			aria-label={msg.nav.close}
		>
			<svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
				<path stroke-linecap="round" d="M6 6l12 12M18 6L6 18" />
			</svg>
		</label>
	</div>

	<nav aria-label={msg.nav.label} class="flex-1 overflow-y-auto px-3">
		<ul class="space-y-1">
			{#each mainLinks as link (link.href)}
				<li>
					<a
						href={link.href}
						aria-current={isActive(link.href) ? 'page' : undefined}
						class="block rounded px-3 py-2 text-stone-700 hover:bg-stone-100 aria-[current=page]:bg-stone-900 aria-[current=page]:text-white"
					>
						{link.label}
					</a>
				</li>
			{/each}
		</ul>
		<hr class="my-3 border-stone-200" />
		<ul class="space-y-1">
			{#each links as link (link.href)}
				<li>
					<a
						href={link.href}
						aria-current={isActive(link.href) ? 'page' : undefined}
						class="block rounded px-3 py-2 text-stone-700 hover:bg-stone-100 aria-[current=page]:bg-stone-900 aria-[current=page]:text-white"
					>
						{link.label}
					</a>
				</li>
			{/each}
		</ul>
	</nav>

	<div class="border-t border-stone-200 px-5 py-4">
		<p class="text-xs text-stone-500">{msg.nav.signedInAs}</p>
		<p class="truncate font-medium text-stone-900">{user.displayName}</p>
		<div class="mt-3 flex items-center justify-between gap-2">
			<form method="POST" action="/logout">
				<button class="text-sm text-stone-600 underline hover:text-stone-900"
					>{msg.nav.logout}</button
				>
			</form>
			<LocaleSwitcher />
		</div>
	</div>
</aside>
