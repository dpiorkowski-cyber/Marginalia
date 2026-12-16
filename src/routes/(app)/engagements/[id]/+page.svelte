<script lang="ts">
	import { page } from '$app/state';
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import EngagementForm from '#lib/components/EngagementForm.svelte';
	import EngagementSummary from '#lib/components/EngagementSummary.svelte';
	import EntryForm from '#lib/components/EntryForm.svelte';
	import EntryList from '#lib/components/EntryList.svelte';
	import { categoryLabel } from '#lib/catalog.ts';
	import { messages } from '#lib/i18n/index.ts';
	import type { PageProps } from './$types';

	const msg = $derived(messages(page.data.locale));

	let { data, form }: PageProps = $props();

	const j = $derived(msg.journal);
	const engagement = $derived(data.engagement);
	const work = $derived(engagement.work);
	const formValues = $derived(
		form && 'values' in form && form.values
			? form.values
			: {
					status: engagement.status,
					rating: engagement.rating === null ? '' : String(engagement.rating),
					startedOn: engagement.startedOn ?? '',
					finishedOn: engagement.finishedOn ?? '',
					visibility: engagement.visibility,
					tags: data.personalTags.join(', ')
				}
	);
	const formMessage = $derived(form && 'message' in form ? form.message : undefined);
	const saved = $derived(form && 'saved' in form ? form.saved : false);
	const entryValues = $derived(
		form && 'entryValues' in form && form.entryValues
			? form.entryValues
			: {
					entryDate: data.today,
					kind: 'note',
					bodyMd: '',
					ratingSnapshot: '',
					visibility: 'private'
				}
	);
	const entryMessage = $derived(form && 'entryMessage' in form ? form.entryMessage : undefined);
	const previewHtml = $derived(form && 'previewHtml' in form ? form.previewHtml : undefined);
	const deleteError = $derived(form && 'deleteError' in form ? form.deleteError : undefined);
	const shared = $derived(form && 'shared' in form ? form.shared : false);
</script>

<svelte:head>
	<title>{j.engagementTitle(work.title)} · {msg.app.name}</title>
</svelte:head>

<article class="max-w-3xl space-y-6">
	<header class="space-y-1">
		<p class="text-sm font-medium tracking-wide text-stone-500 uppercase">
			{categoryLabel(msg, work.categoryName)}
		</p>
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

	<div class="space-y-2">
		<EngagementSummary {engagement} />
		{#if data.personalTags.length > 0}
			<ul class="flex flex-wrap gap-1" aria-label={j.personalTags}>
				{#each data.personalTags as tag (tag)}
					<li class="rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-900">{tag}</li>
				{/each}
			</ul>
		{/if}
	</div>

	<details
		class="rounded-lg border border-stone-200 p-4"
		open={Boolean(formMessage || deleteError) || saved}
	>
		<summary class="cursor-pointer font-medium text-stone-900">{j.editEngagement}</summary>
		<div class="mt-4 space-y-6">
			{#key formValues}
				<EngagementForm values={formValues} today={data.today} message={formMessage} {saved} />
			{/key}

			<form
				method="POST"
				action="?/delete"
				use:enhance
				class="space-y-2 border-t border-stone-200 pt-4"
			>
				<label class="flex items-start gap-2 text-sm text-stone-700">
					<input type="checkbox" name="confirm" class="mt-1" />
					{j.deleteConfirm}
				</label>
				{#if deleteError}<p role="alert" class="text-sm text-red-700">{deleteError}</p>{/if}
				<button
					class="rounded border border-red-300 px-3 py-1.5 text-sm text-red-800 hover:bg-red-50"
				>
					{j.deleteEngagement}
				</button>
			</form>
		</div>
	</details>

	<section class="space-y-4">
		<h2 class="text-xl font-semibold text-stone-900">{j.entriesHeading}</h2>
		{#if engagement.visibility === 'private'}
			<form
				method="POST"
				action="?/share"
				use:enhance
				class="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-stone-200 bg-stone-50 p-3"
			>
				<p class="text-sm text-stone-700">{j.privateEngagementBanner}</p>
				<button
					class="rounded border border-stone-300 bg-white px-3 py-1.5 text-sm hover:bg-stone-100"
				>
					{j.shareEngagement}
				</button>
			</form>
		{:else if shared}
			<p role="status" class="rounded border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm">
				{j.engagementShared}
			</p>
		{/if}
		{#if data.entries.length === 0}
			<p class="text-sm text-stone-500">{j.noEntries}</p>
		{:else}
			<EntryList entries={data.entries} engagementVisibility={engagement.visibility}>
				{#snippet actions(entry)}
					<a
						href={resolve('/(app)/entries/[id]/edit', { id: String(entry.id) })}
						class="text-stone-700 underline hover:text-stone-900"
					>
						{j.editEntry}
					</a>
				{/snippet}
			</EntryList>
		{/if}

		<div class="rounded-lg border border-stone-200 p-4">
			<h3 class="mb-3 font-medium text-stone-900">{j.addEntry}</h3>
			{#key [entryValues, data.entries.length]}
				<EntryForm
					id="new-entry"
					action="?/addEntry"
					values={entryValues}
					submitLabel={j.saveEntry}
					engagementPrivate={engagement.visibility === 'private'}
					message={entryMessage}
					{previewHtml}
				/>
			{/key}
		</div>
	</section>
</article>
