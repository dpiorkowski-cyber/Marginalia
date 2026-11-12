<script lang="ts">
	import { resolve } from '$app/paths';
	import WorkForm from '#lib/components/WorkForm.svelte';
	import { pl } from '#lib/i18n/pl.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const t = pl.works;
	const emptyValues = {
		categoryId: '',
		title: '',
		originalTitle: '',
		creator: '',
		year: '',
		description: '',
		extra: {}
	};
	const values = $derived(form?.values ?? emptyValues);
</script>

<svelte:head>
	<title>{t.addTitle} · {pl.app.name}</title>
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
					{#if form && 'duplicates' in form}
						<div
							role="alert"
							class="space-y-2 rounded border border-amber-300 bg-amber-50 px-4 py-3"
						>
							<p class="text-amber-900">{t.duplicateWarning}</p>
							<ul class="list-inside list-disc text-sm">
								{#each form.duplicates as d (d.id)}
									<li>
										<a
											href={resolve('/(app)/works/[id]', { id: String(d.id) })}
											class="text-stone-900 underline"
										>
											{d.title}{d.year !== null ? ` (${d.year})` : ''}
										</a>
									</li>
								{/each}
							</ul>
							<label class="flex items-center gap-2 text-sm text-amber-900">
								<input type="checkbox" name="confirmDuplicate" />
								{t.confirmDuplicate}
							</label>
						</div>
					{/if}
				{/snippet}
			</WorkForm>
		{/key}
	{/if}
</div>
