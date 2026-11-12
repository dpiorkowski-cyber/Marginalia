<script lang="ts">
	import { pl } from '#lib/i18n/pl.ts';
</script>

<svelte:head>
	<title>{pl.app.name}</title>
</svelte:head>

<main class="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-4 px-4 py-12">
	<p class="text-sm font-medium tracking-wide text-stone-500 uppercase">{pl.app.tagline}</p>
	<h1 class="text-3xl font-semibold text-stone-900 sm:text-4xl">{pl.home.title}</h1>
	<p class="text-lg text-stone-700">{pl.home.intro}</p>
	<p class="text-stone-500">{pl.home.comingSoon}</p>
</main>
