<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import EntryForm from '#lib/components/EntryForm.svelte';
	import { messages } from '#lib/i18n/index.ts';
	import type { PageProps } from './$types';

	const msg = $derived(messages(page.data.locale));

	let { data, form }: PageProps = $props();

	const j = $derived(msg.journal);
	const values = $derived(form?.values ?? data.values);
	const engagementHref = $derived(
		resolve('/(app)/engagements/[id]', { id: String(data.entry.engagementId) })
	);
</script>

<svelte:head>
	<title>{j.editEntryTitle(data.entry.workTitle)} · {msg.app.name}</title>
</svelte:head>

<article class="max-w-3xl space-y-6">
	<header class="space-y-1">
		<h1 class="text-2xl font-semibold break-words text-stone-900">
			{j.editEntryTitle(data.entry.workTitle)}
		</h1>
		<a href={engagementHref} class="text-sm text-stone-600 underline hover:text-stone-900">
			{j.cancel}
		</a>
	</header>

	{#key values}
		<EntryForm
			id="edit-entry"
			action="?/save"
			{values}
			submitLabel={j.saveEntry}
			engagementPrivate={data.entry.engagementVisibility === 'private'}
			message={form && 'message' in form ? form.message : undefined}
			previewHtml={form && 'previewHtml' in form ? form.previewHtml : undefined}
		/>
	{/key}

	<form method="POST" action="?/delete" class="border-t border-stone-200 pt-4">
		<button class="rounded border border-red-300 px-3 py-1.5 text-sm text-red-800 hover:bg-red-50">
			{j.deleteEntry}
		</button>
	</form>
</article>
