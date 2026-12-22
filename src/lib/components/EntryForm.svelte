<script lang="ts">
	import { page } from '$app/state';
	// Journal entry form (add and edit). "Preview" renders Markdown on the server: with JS via
	// /api/markdown/preview, without JS by submitting the form with intent=preview.
	import { enhance } from '$app/forms';
	import { messages } from '#lib/i18n/index.ts';
	import {
		ENTRY_BODY_MAX,
		ENTRY_KINDS,
		RATING_MAX,
		RATING_MIN,
		VISIBILITIES
	} from '#lib/journal.ts';

	const msg = $derived(messages(page.data.locale));

	type Values = {
		entryDate: string;
		kind: string;
		bodyMd: string;
		ratingSnapshot: string;
		visibility: string;
	};

	let {
		id,
		action,
		values,
		submitLabel,
		engagementPrivate,
		message,
		previewHtml
	}: {
		id: string;
		action: string;
		values: Values;
		submitLabel: string;
		engagementPrivate: boolean;
		message?: string;
		/** Sanitized HTML from renderMarkdown() on the server. */
		previewHtml?: string;
	} = $props();

	const j = $derived(msg.journal);
	const inputClass = 'w-full rounded border border-stone-300 px-2 py-1.5';
	const ratings = Array.from({ length: RATING_MAX - RATING_MIN + 1 }, (_, i) => RATING_MIN + i);

	// svelte-ignore state_referenced_locally
	let body = $state(values.bodyMd);
	// svelte-ignore state_referenced_locally
	let preview = $state(previewHtml);

	async function showPreview(event: MouseEvent) {
		event.preventDefault();
		const response = await fetch('/api/markdown/preview', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ markdown: body })
		});
		if (response.ok) preview = ((await response.json()) as { html: string }).html;
	}
</script>

<form
	method="POST"
	{action}
	use:enhance={() =>
		({ update }) =>
			update({ reset: false })}
	class="space-y-3"
>
	<div class="grid gap-3 {engagementPrivate ? 'sm:grid-cols-3' : 'sm:grid-cols-4'}">
		<label class="flex flex-col gap-1 text-sm text-stone-700">
			{j.entryDate}
			<input type="date" name="entryDate" value={values.entryDate} required class={inputClass} />
		</label>
		<label class="flex flex-col gap-1 text-sm text-stone-700">
			{j.entryKind}
			<select name="kind" class={inputClass}>
				{#each ENTRY_KINDS as kind (kind)}
					<option value={kind} selected={values.kind === kind}>{j.kinds[kind]}</option>
				{/each}
			</select>
		</label>
		<label class="flex flex-col gap-1 text-sm text-stone-700">
			{j.momentRating}
			<select name="ratingSnapshot" class={inputClass}>
				<option value="" selected={values.ratingSnapshot === ''}>{j.noRating}</option>
				{#each ratings as r (r)}
					<option value={String(r)} selected={values.ratingSnapshot === String(r)}>{r}</option>
				{/each}
			</select>
		</label>
		{#if engagementPrivate}
			<!-- In a private engagement the entry's own visibility has no effect (ADR-021):
			     keep the stored value instead of offering a choice that does nothing. -->
			<input type="hidden" name="visibility" value={values.visibility} />
		{:else}
			<label class="flex flex-col gap-1 text-sm text-stone-700">
				{j.visibility}
				<select name="visibility" class={inputClass}>
					{#each VISIBILITIES as v (v)}
						<option value={v} selected={values.visibility === v}>{j.visibilities[v]}</option>
					{/each}
				</select>
			</label>
		{/if}
	</div>

	{#if engagementPrivate}
		<p class="text-xs text-stone-500">{j.privateEngagementNote}</p>
	{/if}

	<label class="flex flex-col gap-1 text-sm text-stone-700">
		{j.entryBody}
		<textarea
			id="{id}-body"
			name="bodyMd"
			bind:value={body}
			rows="6"
			maxlength={ENTRY_BODY_MAX}
			required
			class="{inputClass} font-mono text-sm"></textarea>
		<span class="text-xs text-stone-500">{j.entryBodyHint}</span>
	</label>

	{#if preview !== undefined}
		<section class="rounded border border-stone-200 bg-stone-50 p-3" aria-label={j.previewHeading}>
			<h3 class="mb-2 text-xs font-medium tracking-wide text-stone-500 uppercase">
				{j.previewHeading}
			</h3>
			{#if preview.trim() === ''}
				<p class="text-sm text-stone-500">{j.previewEmpty}</p>
			{:else}
				<!-- eslint-disable-next-line svelte/no-at-html-tags -- sanitized by renderMarkdown() on the server -->
				<div class="markdown">{@html preview}</div>
			{/if}
		</section>
	{/if}

	{#if message}<p role="alert" class="text-sm text-red-700">{message}</p>{/if}

	<div class="flex flex-wrap gap-2">
		<button class="rounded bg-stone-900 px-4 py-2 text-sm text-white hover:bg-stone-700">
			{submitLabel}
		</button>
		<button
			name="intent"
			value="preview"
			formnovalidate
			onclick={showPreview}
			class="rounded border border-stone-300 px-4 py-2 text-sm hover:bg-stone-100"
		>
			{j.preview}
		</button>
	</div>
</form>
