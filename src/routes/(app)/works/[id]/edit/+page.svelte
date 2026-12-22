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
	const values = $derived(form?.values ?? data.values);
	const cardHref = $derived(resolve('/(app)/works/[id]', { id: String(data.work.id) }));
</script>

<svelte:head>
	<title>{t.editTitle}: {data.work.title} · {msg.app.name}</title>
</svelte:head>

<div class="max-w-2xl space-y-6">
	<h1 class="text-2xl font-semibold break-words text-stone-900">
		{t.editTitle}: {data.work.title}
	</h1>

	{#if form && 'message' in form}
		<p role="alert" class="rounded bg-red-50 px-3 py-2 text-red-800">{form.message}</p>
	{/if}

	{#key values}
		<WorkForm categories={data.categories} {values} cancelHref={cardHref} titleSuggestions={false}>
			{#snippet beforeFields()}
				{#if form && 'duplicates' in form && form.duplicates}
					<DuplicateWarning duplicates={form.duplicates} />
				{/if}
			{/snippet}
		</WorkForm>
	{/key}
</div>
