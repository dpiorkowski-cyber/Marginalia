<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import DuplicateWarning from '#lib/components/DuplicateWarning.svelte';
	import WorkForm from '#lib/components/WorkForm.svelte';
	import { messages } from '#lib/i18n/index.ts';
	import type { PageProps } from './$types';

	const msg = $derived(messages(page.data.locale));

	let { data, form }: PageProps = $props();

	const t = $derived(msg.works);
	const emptyValues = {
		categoryId: '',
		title: '',
		originalTitle: '',
		creator: '',
		year: '',
		description: '',
		extra: {},
		tags: ''
	};
	const values = $derived(form?.values ?? emptyValues);
</script>

<svelte:head>
	<title>{t.addTitle} · {msg.app.name}</title>
</svelte:head>

<div class="max-w-2xl space-y-6">
	<h1 class="text-2xl font-semibold text-stone-900">{t.addTitle}</h1>

	{#if data.categories.length === 0}
		<p role="alert" class="rounded bg-amber-50 px-4 py-3 text-amber-900">{t.noCategories}</p>
	{:else}
		{#if form && 'message' in form}
			<p role="alert" class="rounded bg-red-50 px-3 py-2 text-red-800">{form.message}</p>
		{/if}

		<!-- Re-mount the form when the server returns new values (no-JS refresh, failed submit). -->
		{#key values}
			<WorkForm categories={data.categories} {values} cancelHref={resolve('/(app)')}>
				{#snippet beforeFields()}
					{#if form && 'duplicates' in form && form.duplicates}
						<DuplicateWarning duplicates={form.duplicates} />
					{/if}
				{/snippet}
			</WorkForm>
		{/key}
	{/if}
</div>
