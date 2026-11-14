<script lang="ts">
	import { resolve } from '$app/paths';
	import EngagementSummary from '#lib/components/EngagementSummary.svelte';
	import { pl } from '#lib/i18n/pl.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const j = pl.journal;
	const engagement = $derived(data.engagement);
	const work = $derived(engagement.work);
</script>

<svelte:head>
	<title>{j.engagementTitle(work.title)} · {pl.app.name}</title>
</svelte:head>

<article class="max-w-3xl space-y-6">
	<header class="space-y-1">
		<p class="text-sm font-medium tracking-wide text-stone-500 uppercase">{work.categoryName}</p>
		<h1 class="text-3xl font-semibold break-words text-stone-900">
			{#if work.hidden}
				{work.title}
			{:else}
				<a href={resolve('/(app)/works/[id]', { id: String(work.id) })} class="hover:underline">
					{work.title}
				</a>
			{/if}
			{#if work.year !== null}<span class="font-normal text-stone-500">({work.year})</span>{/if}
		</h1>
	</header>

	{#if work.hidden}
		<p role="status" class="rounded border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
			{j.workHidden}
		</p>
	{/if}

	<EngagementSummary {engagement} />
</article>
