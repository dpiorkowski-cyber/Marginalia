<script lang="ts" module>
	import type { EntryKind, Visibility } from '#lib/journal.ts';

	export type ListEntry = {
		id: number;
		entryDate: string;
		kind: EntryKind;
		ratingSnapshot: number | null;
		visibility: Visibility;
		/** Output of renderMarkdown() on the server. */
		html: string;
	};
</script>

<script lang="ts" generics="T extends ListEntry">
	import { page } from '$app/state';
	// List of journal entries in the given order.
	import type { Snippet } from 'svelte';
	import { formatDay } from '#lib/dates.ts';
	import { messages } from '#lib/i18n/index.ts';

	const msg = $derived(messages(page.data.locale));

	let {
		entries,
		engagementVisibility,
		actions
	}: {
		entries: T[];
		/** Owner view: marks household entries that stay private because of the engagement. */
		engagementVisibility?: Visibility;
		actions?: Snippet<[T]>;
	} = $props();

	const j = $derived(msg.journal);
</script>

<ol class="space-y-4">
	{#each entries as entry (entry.id)}
		<li id="entry-{entry.id}" class="space-y-2 rounded-lg border border-stone-200 p-4">
			<div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-stone-600">
				<time datetime={entry.entryDate} class="font-medium text-stone-900">
					{formatDay(entry.entryDate, msg)}
				</time>
				<span class="rounded bg-stone-100 px-2 py-0.5">{j.kinds[entry.kind]}</span>
				{#if entry.ratingSnapshot !== null}
					<span>{j.ratingValue(String(entry.ratingSnapshot))}</span>
				{/if}
				{#if engagementVisibility}
					<span class="text-stone-500">
						{entry.visibility === 'household' && engagementVisibility === 'private'
							? `${j.visibilities.household}: ${j.effectivelyPrivate}`
							: j.visibilities[entry.visibility]}
					</span>
				{/if}
				{#if actions}<span class="ml-auto">{@render actions(entry)}</span>{/if}
			</div>
			<!-- eslint-disable-next-line svelte/no-at-html-tags -- sanitized by renderMarkdown() on the server -->
			<div class="markdown">{@html entry.html}</div>
		</li>
	{/each}
</ol>
