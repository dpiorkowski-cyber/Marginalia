<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { messages } from '#lib/i18n/index.ts';

	const msg = $derived(messages(page.data.locale));

	const message = $derived(
		page.status === 403
			? msg.errors.forbidden
			: page.status === 404
				? msg.errors.notFound
				: msg.errors.generic
	);
</script>

<svelte:head>
	<title>{page.status} · {msg.app.name}</title>
</svelte:head>

<main class="flex min-h-screen flex-col items-center justify-center gap-3 bg-stone-50 px-4">
	<p class="text-5xl font-semibold text-stone-300">{page.status}</p>
	<h1 class="text-xl text-stone-900">{message}</h1>
	<a href={resolve('/(app)')} class="text-stone-600 underline hover:text-stone-900"
		>{msg.errors.backHome}</a
	>
</main>
