<script lang="ts">
	import { pl } from '#lib/i18n/pl.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>{pl.app.name}</title>
</svelte:head>

<div class="max-w-2xl space-y-4">
	<p class="text-sm font-medium tracking-wide text-stone-500 uppercase">{pl.app.tagline}</p>
	<h1 class="text-3xl font-semibold text-stone-900">{pl.home.greeting(data.user.displayName)}</h1>
	<p class="text-lg text-stone-700">{pl.home.intro}</p>
	<p class="text-stone-500">{pl.home.comingSoon}</p>
</div>
