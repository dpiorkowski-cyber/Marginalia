<script lang="ts">
	import { page } from '$app/state';
	import { formatDay } from '#lib/dates.ts';
	import { messages } from '#lib/i18n/index.ts';
	import type { EngagementStatus, Visibility } from '#lib/journal.ts';

	const msg = $derived(messages(page.data.locale));

	type Summary = {
		status: EngagementStatus;
		rating: number | null;
		startedOn: string | null;
		finishedOn: string | null;
		visibility: Visibility;
	};

	let { engagement, showVisibility = true }: { engagement: Summary; showVisibility?: boolean } =
		$props();

	const j = $derived(msg.journal);
</script>

<div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-stone-700">
	<span class="rounded bg-stone-100 px-2 py-0.5 font-medium text-stone-900">
		{j.statuses[engagement.status]}
	</span>
	{#if engagement.rating !== null}
		<span>{j.rating}: {j.ratingValue(String(engagement.rating))}</span>
	{/if}
	{#if engagement.startedOn}
		<span>{j.startedOn}: {formatDay(engagement.startedOn, msg)}</span>
	{/if}
	{#if engagement.finishedOn}
		<span>{j.finishedOn}: {formatDay(engagement.finishedOn, msg)}</span>
	{/if}
	{#if showVisibility}
		<span class="text-stone-500">{j.visibilities[engagement.visibility]}</span>
	{/if}
</div>
