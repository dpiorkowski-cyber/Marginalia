<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import RevisionHistory from '#lib/components/RevisionHistory.svelte';
	import WorkExtraFields from '#lib/components/WorkExtraFields.svelte';
	import WorkTags from '#lib/components/WorkTags.svelte';
	import { pl } from '#lib/i18n/pl.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const t = pl.works;
	const work = $derived(data.work);
	const addedOn = $derived(new Date(work.createdAt).toLocaleDateString('pl-PL'));
</script>

<svelte:head>
	<title>{work.title} · {pl.app.name}</title>
</svelte:head>

<article class="max-w-3xl space-y-6">
	{#if work.deletedAt}
		<p role="status" class="rounded border border-red-200 bg-red-50 px-4 py-3 text-red-900">
			{t.hiddenBanner(new Date(work.deletedAt).toLocaleDateString('pl-PL'))}
		</p>
	{/if}

	<header class="flex flex-wrap items-start justify-between gap-4">
		<div class="min-w-0 space-y-1">
			<p class="text-sm font-medium tracking-wide text-stone-500 uppercase">{work.categoryName}</p>
			<h1 class="text-3xl font-semibold break-words text-stone-900">
				{work.title}
				{#if work.year !== null}<span class="font-normal text-stone-500">({work.year})</span>{/if}
			</h1>
			{#if work.originalTitle}<p class="text-stone-600 italic">{work.originalTitle}</p>{/if}
			{#if work.creator}<p class="text-stone-700">{work.creator}</p>{/if}
		</div>
		<div class="flex gap-2">
			<a
				href={resolve('/(app)/works/[id]/edit', { id: String(work.id) })}
				class="rounded border border-stone-300 px-3 py-1.5 text-sm hover:bg-stone-100"
			>
				{t.edit}
			</a>
			{#if data.isAdmin}
				<form method="POST" action={work.deletedAt ? '?/restore' : '?/hide'} use:enhance>
					<button
						class="rounded border border-stone-300 px-3 py-1.5 text-sm text-red-800 hover:bg-red-50"
					>
						{work.deletedAt ? t.restore : t.hide}
					</button>
				</form>
			{/if}
		</div>
	</header>

	<WorkExtraFields fields={work.categoryFields} extra={work.extra} />

	{#if work.description}
		<p class="whitespace-pre-line text-stone-800">{work.description}</p>
	{/if}

	<WorkTags tags={data.tags} error={form?.tagError} />

	<!-- Placeholder: personal engagements and journal arrive in M3. -->
	<section class="space-y-2 rounded-lg border border-dashed border-stone-300 p-4">
		<h2 class="text-lg font-medium text-stone-900">{t.engagementsHeading}</h2>
		<p class="text-sm text-stone-500">{t.engagementsSoon}</p>
	</section>

	<p class="text-sm text-stone-500">{t.addedBy(work.createdByName, addedOn)}</p>

	<RevisionHistory revisions={data.revisions} />
</article>
