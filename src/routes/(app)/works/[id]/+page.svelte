<script lang="ts">
	import { page } from '$app/state';
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import RevisionHistory from '#lib/components/RevisionHistory.svelte';
	import WorkExtraFields from '#lib/components/WorkExtraFields.svelte';
	import WorkTags from '#lib/components/WorkTags.svelte';
	import EngagementSummary from '#lib/components/EngagementSummary.svelte';
	import EntryList from '#lib/components/EntryList.svelte';
	import { categoryLabel } from '#lib/catalog.ts';
	import { formatDay, todayIso } from '#lib/dates.ts';
	import { messages } from '#lib/i18n/index.ts';
	import { ENGAGEMENT_STATUSES } from '#lib/journal.ts';
	import type { PageProps } from './$types';

	const msg = $derived(messages(page.data.locale));

	let { data, form }: PageProps = $props();

	const t = $derived(msg.works);
	const j = $derived(msg.journal);
	const work = $derived(data.work);
	const addedOn = $derived(formatDay(todayIso(new Date(work.createdAt)), msg));
</script>

<svelte:head>
	<title>{work.title} · {msg.app.name}</title>
</svelte:head>

<article class="max-w-3xl space-y-6">
	{#if work.deletedAt}
		<p role="status" class="rounded border border-red-200 bg-red-50 px-4 py-3 text-red-900">
			{t.hiddenBanner(formatDay(todayIso(new Date(work.deletedAt)), msg))}
		</p>
	{/if}

	<header class="flex flex-wrap items-start justify-between gap-4">
		<div class="min-w-0 space-y-1">
			<p class="text-sm font-medium tracking-wide text-stone-500 uppercase">
				{categoryLabel(msg, work.categoryName)}
			</p>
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

	<section class="space-y-3 rounded-lg border border-stone-200 p-4">
		<h2 class="text-lg font-medium text-stone-900">{t.engagementsHeading}</h2>
		{#if data.myEngagements.length === 0}
			<p class="text-sm text-stone-500">{t.noEngagements}</p>
		{:else}
			<ul class="divide-y divide-stone-100">
				{#each data.myEngagements as engagement (engagement.id)}
					<li class="flex flex-wrap items-center justify-between gap-2 py-2">
						<EngagementSummary {engagement} />
						<a
							href={resolve('/(app)/engagements/[id]', { id: String(engagement.id) })}
							class="text-sm text-stone-700 underline hover:text-stone-900"
						>
							{j.openEngagement}
						</a>
					</li>
				{/each}
			</ul>
		{/if}
		<form method="POST" action="?/startEngagement" class="flex flex-wrap items-end gap-2">
			<label class="flex flex-col gap-1 text-sm text-stone-700">
				{j.statusLabel}
				<select name="status" class="rounded border border-stone-300 px-2 py-1.5">
					{#each ENGAGEMENT_STATUSES as status (status)}
						<option value={status} selected={status === 'in_progress'}>{j.statuses[status]}</option>
					{/each}
				</select>
			</label>
			<button class="rounded bg-stone-900 px-3 py-1.5 text-sm text-white hover:bg-stone-700">
				{j.addToJournal}
			</button>
		</form>
		{#if form?.engagementError}
			<p role="alert" class="text-sm text-red-700">{form.engagementError}</p>
		{/if}
	</section>

	<section class="space-y-3 rounded-lg border border-stone-200 p-4">
		<h2 class="text-lg font-medium text-stone-900">{t.householdHeading}</h2>
		{#if data.household.length === 0}
			<p class="text-sm text-stone-500">{t.noHousehold}</p>
		{:else}
			<ul class="space-y-4">
				{#each data.household as engagement (engagement.id)}
					<li class="space-y-2">
						<div class="flex flex-wrap items-center gap-2">
							<span class="font-medium text-stone-900">{engagement.userName}</span>
							<EngagementSummary {engagement} showVisibility={false} />
						</div>
						{#if engagement.entries.length > 0}
							<EntryList entries={engagement.entries} />
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<p class="text-sm text-stone-500">{t.addedBy(work.createdByName, addedOn)}</p>

	<RevisionHistory revisions={data.revisions} />
</article>
