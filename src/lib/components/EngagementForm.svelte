<script lang="ts">
	import { page } from '$app/state';
	// Edits status, rating, dates, visibility and personal tags of an engagement.
	// With JS, choosing "completed"/"dropped" suggests today as the end date and other statuses
	// clear it; without JS the server fills an empty end date on save.
	import { enhance } from '$app/forms';
	import { isFinishedStatus } from '#lib/engagement-rules.ts';
	import { messages } from '#lib/i18n/index.ts';
	import {
		ENGAGEMENT_STATUSES,
		RATING_MAX,
		RATING_MIN,
		VISIBILITIES,
		type EngagementStatus
	} from '#lib/journal.ts';

	const msg = $derived(messages(page.data.locale));

	type Values = {
		status: string;
		rating: string;
		startedOn: string;
		finishedOn: string;
		visibility: string;
		tags: string;
	};

	let {
		values,
		today,
		message,
		saved
	}: { values: Values; today: string; message?: string; saved?: boolean } = $props();

	const j = $derived(msg.journal);
	const inputClass = 'w-full rounded border border-stone-300 px-2 py-1.5';
	const ratings = Array.from({ length: RATING_MAX - RATING_MIN + 1 }, (_, i) => RATING_MIN + i);

	// svelte-ignore state_referenced_locally
	let status = $state(values.status);
	// svelte-ignore state_referenced_locally
	let finishedOn = $state(values.finishedOn);

	function onStatusChange() {
		const finished = isFinishedStatus(status as EngagementStatus);
		if (finished && finishedOn === '') finishedOn = today;
		if (!finished) finishedOn = '';
	}
</script>

<form
	method="POST"
	action="?/update"
	use:enhance={() =>
		({ update }) =>
			update({ reset: false })}
	class="space-y-4"
>
	<div class="grid gap-4 sm:grid-cols-2">
		<label class="flex flex-col gap-1 text-sm text-stone-700">
			{j.statusLabel}
			<select name="status" bind:value={status} onchange={onStatusChange} class={inputClass}>
				{#each ENGAGEMENT_STATUSES as s (s)}
					<option value={s}>{j.statuses[s]}</option>
				{/each}
			</select>
		</label>
		<label class="flex flex-col gap-1 text-sm text-stone-700">
			{j.rating}
			<select name="rating" class={inputClass}>
				<option value="" selected={values.rating === ''}>{j.noRating}</option>
				{#each ratings as r (r)}
					<option value={String(r)} selected={values.rating === String(r)}>{r}</option>
				{/each}
			</select>
		</label>
		<label class="flex flex-col gap-1 text-sm text-stone-700">
			{j.startedOn}
			<input type="date" name="startedOn" value={values.startedOn} class={inputClass} />
		</label>
		<label class="flex flex-col gap-1 text-sm text-stone-700">
			{j.finishedOn}
			<input type="date" name="finishedOn" bind:value={finishedOn} class={inputClass} />
			<span class="text-xs text-stone-500">{j.finishedOnHint}</span>
		</label>
		<label class="flex flex-col gap-1 text-sm text-stone-700">
			{j.visibility}
			<select name="visibility" class={inputClass}>
				{#each VISIBILITIES as v (v)}
					<option value={v} selected={values.visibility === v}>{j.visibilities[v]}</option>
				{/each}
			</select>
		</label>
		<label class="flex flex-col gap-1 text-sm text-stone-700 sm:col-span-2">
			{j.personalTags}
			<input
				name="tags"
				value={values.tags}
				maxlength="1000"
				autocomplete="off"
				class={inputClass}
			/>
			<span class="text-xs text-stone-500">{j.personalTagsHint}</span>
		</label>
	</div>

	{#if message}
		<p role="alert" class="text-sm text-red-700">{message}</p>
	{:else if saved}
		<p role="status" class="text-sm text-green-800">{j.saved}</p>
	{/if}

	<button class="rounded bg-stone-900 px-4 py-2 text-sm text-white hover:bg-stone-700">
		{j.save}
	</button>
</form>
