<script lang="ts">
	import { page } from '$app/state';
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import EntryList from '#lib/components/EntryList.svelte';
	import { formatDay } from '#lib/dates.ts';
	import { categoryLabel } from '#lib/catalog.ts';
	import { messages } from '#lib/i18n/index.ts';
	import { ENTRY_BODY_MAX } from '#lib/journal.ts';
	import type { PageProps } from './$types';

	const msg = $derived(messages(page.data.locale));

	let { data, form }: PageProps = $props();

	const h = $derived(msg.home);
	const j = $derived(msg.journal);
	const engagementHref = (id: number) => resolve('/(app)/engagements/[id]', { id: String(id) });
	const failedFor = $derived(form && 'engagementId' in form ? form.engagementId : undefined);
	const savedFor = $derived(form && 'savedFor' in form ? form.savedFor : undefined);
</script>

<svelte:head>
	<title>{msg.app.name}</title>
</svelte:head>

<div class="max-w-3xl space-y-8">
	<header class="space-y-1">
		<p class="text-sm font-medium tracking-wide text-stone-500 uppercase">{msg.app.tagline}</p>
		<h1 class="text-3xl font-semibold text-stone-900">{h.greeting(data.user.displayName)}</h1>
	</header>

	<section class="space-y-3">
		<h2 class="text-xl font-semibold text-stone-900">{h.inProgressHeading}</h2>
		{#if data.inProgress.length === 0}
			<p class="text-stone-500">{h.noInProgress}</p>
		{:else}
			<ul class="space-y-2">
				{#each data.inProgress as item (item.id)}
					<li class="rounded-lg border border-stone-200 p-3">
						<div class="flex flex-wrap items-baseline justify-between gap-2">
							<a
								href={engagementHref(item.id)}
								class="min-w-0 font-medium break-words text-stone-900 hover:underline"
							>
								{item.work.title}
							</a>
							<span class="text-sm text-stone-500">
								{item.startedOn
									? `${categoryLabel(msg, item.work.categoryName)} · ${j.startedOn}: ${formatDay(item.startedOn, msg)}`
									: categoryLabel(msg, item.work.categoryName)}
							</span>
						</div>
						<details class="mt-2" open={failedFor === item.id}>
							<summary class="cursor-pointer py-1 text-sm text-stone-700">{h.quickEntry}</summary>
							<form method="POST" action="?/quickEntry" use:enhance class="mt-2 space-y-2">
								<input type="hidden" name="engagementId" value={item.id} />
								<textarea
									name="bodyMd"
									rows="3"
									maxlength={ENTRY_BODY_MAX}
									required
									aria-label={h.quickEntryLabel(item.work.title)}
									class="w-full rounded border border-stone-300 px-2 py-1.5 text-sm"
									>{failedFor === item.id && form && 'bodyMd' in form ? form.bodyMd : ''}</textarea
								>
								{#if failedFor === item.id && form && 'message' in form}
									<p role="alert" class="text-sm text-red-700">{form.message}</p>
								{/if}
								<button
									class="rounded bg-stone-900 px-4 py-2 text-sm text-white hover:bg-stone-700"
								>
									{j.save}
								</button>
							</form>
						</details>
						{#if savedFor === item.id}
							<p role="status" class="mt-1 text-sm text-green-800">{h.quickEntrySaved}</p>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<section class="space-y-3">
		<h2 class="text-xl font-semibold text-stone-900">{h.recentEntriesHeading}</h2>
		{#if data.recentEntries.length === 0}
			<p class="text-stone-500">{h.noRecentEntries}</p>
		{:else}
			<EntryList entries={data.recentEntries}>
				{#snippet actions(entry)}
					<a
						href={engagementHref(entry.engagementId)}
						class="text-stone-700 underline hover:text-stone-900"
					>
						{entry.workTitle}
					</a>
				{/snippet}
			</EntryList>
		{/if}
	</section>
</div>
