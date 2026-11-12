<script lang="ts">
	import WorkExtraFields from '#lib/components/WorkExtraFields.svelte';
	import { pl } from '#lib/i18n/pl.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const t = pl.works;
	const work = $derived(data.work);
	const addedOn = $derived(new Date(work.createdAt).toLocaleDateString('pl-PL'));
</script>

<svelte:head>
	<title>{work.title} · {pl.app.name}</title>
</svelte:head>

<article class="max-w-3xl space-y-6">
	<header class="space-y-1">
		<p class="text-sm font-medium tracking-wide text-stone-500 uppercase">{work.categoryName}</p>
		<h1 class="text-3xl font-semibold break-words text-stone-900">
			{work.title}
			{#if work.year !== null}<span class="font-normal text-stone-500">({work.year})</span>{/if}
		</h1>
		{#if work.originalTitle}<p class="text-stone-600 italic">{work.originalTitle}</p>{/if}
		{#if work.creator}<p class="text-stone-700">{work.creator}</p>{/if}
	</header>

	<WorkExtraFields fields={work.categoryFields} extra={work.extra} />

	{#if work.description}
		<p class="whitespace-pre-line text-stone-800">{work.description}</p>
	{/if}

	<p class="text-sm text-stone-500">{t.addedBy(work.createdByName, addedOn)}</p>
</article>
