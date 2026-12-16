<script lang="ts">
	import { enhance } from '$app/forms';
	import LocaleSwitcher from '#lib/components/LocaleSwitcher.svelte';
	import { pl } from '#lib/i18n/pl.ts';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
</script>

<svelte:head>
	<title>{pl.login.title} · {pl.app.name}</title>
</svelte:head>

<main class="relative flex min-h-screen items-center justify-center bg-stone-50 px-4 py-12">
	<div class="absolute top-4 right-4"><LocaleSwitcher /></div>
	<div class="w-full max-w-sm">
		<p class="text-center text-sm font-medium tracking-wide text-stone-500 uppercase">
			{pl.app.tagline}
		</p>
		<h1 class="mt-1 mb-8 text-center text-3xl font-semibold text-stone-900">{pl.app.name}</h1>

		<form
			method="POST"
			use:enhance
			class="space-y-4 rounded-lg border border-stone-200 bg-white p-6 shadow-sm"
		>
			<h2 class="text-lg font-medium text-stone-900">{pl.login.title}</h2>

			{#if form?.message}
				<p role="alert" class="rounded bg-red-50 px-3 py-2 text-sm text-red-800">{form.message}</p>
			{/if}

			<label class="block">
				<span class="mb-1 block text-sm text-stone-700">{pl.login.username}</span>
				<input
					name="username"
					autocomplete="username"
					autocapitalize="none"
					spellcheck="false"
					required
					value={form?.username ?? ''}
					class="w-full rounded border border-stone-300 px-3 py-2 focus:border-stone-500 focus:outline-none"
				/>
			</label>

			<label class="block">
				<span class="mb-1 block text-sm text-stone-700">{pl.login.password}</span>
				<input
					name="password"
					type="password"
					autocomplete="current-password"
					required
					class="w-full rounded border border-stone-300 px-3 py-2 focus:border-stone-500 focus:outline-none"
				/>
			</label>

			<button
				class="w-full rounded bg-stone-900 px-4 py-2 font-medium text-white hover:bg-stone-700"
			>
				{pl.login.submit}
			</button>
		</form>
	</div>
</main>
