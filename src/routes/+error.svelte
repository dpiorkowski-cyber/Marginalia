<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { pl } from '#lib/i18n/pl.ts';

	const message = $derived(
		page.status === 403
			? pl.errors.forbidden
			: page.status === 404
				? pl.errors.notFound
				: pl.errors.generic
	);
</script>

<svelte:head>
	<title>{page.status} · {pl.app.name}</title>
</svelte:head>

<main class="flex min-h-screen flex-col items-center justify-center gap-3 bg-stone-50 px-4">
	<p class="text-5xl font-semibold text-stone-300">{page.status}</p>
	<h1 class="text-xl text-stone-900">{message}</h1>
	<a href={resolve('/(app)')} class="text-stone-600 underline hover:text-stone-900"
		>{pl.errors.backHome}</a
	>
</main>
