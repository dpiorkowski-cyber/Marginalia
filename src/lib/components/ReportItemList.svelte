<script lang="ts">
	import { page } from '$app/state';
	// Engagements in a report (completed, started, dropped, top rated): title linking to the
	// engagement, the day, the category (optional) and the rating.
	import { resolve } from '$app/paths';
	import { formatDay } from '#lib/dates.ts';
	import { categoryLabel } from '#lib/catalog.ts';
	import { messages } from '#lib/i18n/index.ts';

	const msg = $derived(messages(page.data.locale));

	type Item = {
		engagementId: number;
		day: string;
		rating: number | null;
		work: { title: string; hidden: boolean; categoryName: string };
	};

	let {
		items,
		showCategory = false,
		showRating = true,
		ordered = false
	}: { items: Item[]; showCategory?: boolean; showRating?: boolean; ordered?: boolean } = $props();

	const r = $derived(msg.reports);
	const engagementHref = (id: number) => resolve('/(app)/engagements/[id]', { id: String(id) });
</script>

<svelte:element
	this={ordered ? 'ol' : 'ul'}
	class="divide-y divide-stone-100 rounded-lg border border-stone-200 bg-white"
>
	{#each items as item (item.engagementId)}
		<li class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-3 py-2">
			<div class="min-w-0">
				<a
					href={engagementHref(item.engagementId)}
					class="font-medium break-words text-stone-900 hover:underline"
				>
					{item.work.title}
				</a>
				<span class="text-sm text-stone-500">
					{#if showCategory}{categoryLabel(
							msg,
							item.work.categoryName
						)}{/if}{#if showCategory && item.work.hidden},
					{/if}{#if item.work.hidden}{r.hiddenWork}{/if}
				</span>
			</div>
			<div class="flex items-baseline gap-3 text-sm whitespace-nowrap">
				<time datetime={item.day} class="text-stone-500 tabular-nums"
					>{formatDay(item.day, msg)}</time
				>
				{#if showRating}
					{#if item.rating === null}
						<span class="text-stone-400">{r.unrated}</span>
					{:else}
						<span class="rounded bg-amber-100 px-2 py-0.5 font-medium text-amber-900 tabular-nums">
							{msg.journal.ratingValue(String(item.rating))}
						</span>
					{/if}
				{/if}
			</div>
		</li>
	{/each}
</svelte:element>
