<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import WorkTitleInput from '#lib/components/WorkTitleInput.svelte';
	import { pl } from '#lib/i18n/pl.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const t = pl.works;
	const inputClass =
		'w-full rounded border border-stone-300 bg-white px-3 py-2 focus:border-stone-500 focus:outline-none';
	const labelClass = 'mb-1 block text-sm text-stone-700';

	const values = $derived(form?.values);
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

		<form
			method="POST"
			use:enhance
			class="space-y-4 rounded-lg border border-stone-200 bg-white p-6"
		>
			{#if form && 'duplicates' in form}
				<div role="alert" class="space-y-2 rounded border border-amber-300 bg-amber-50 px-4 py-3">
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

			<label class="block">
				<span class={labelClass}>{t.category}</span>
				<select name="categoryId" required class={inputClass} value={values?.categoryId ?? ''}>
					<option value="" disabled>{t.chooseCategory}</option>
					{#each data.categories as c (c.id)}
						<option value={String(c.id)}>{c.name}</option>
					{/each}
				</select>
			</label>

			<div>
				<label for="title" class={labelClass}>{t.title}</label>
				<WorkTitleInput value={values?.title ?? ''} {inputClass} />
			</div>

			<label class="block">
				<span class={labelClass}>{t.originalTitle}</span>
				<input
					name="originalTitle"
					maxlength="300"
					value={values?.originalTitle ?? ''}
					class={inputClass}
				/>
			</label>

			<div class="grid gap-4 sm:grid-cols-[1fr_8rem]">
				<label class="block">
					<span class={labelClass}>{t.creator}</span>
					<input
						name="creator"
						maxlength="200"
						placeholder={t.creatorHint}
						value={values?.creator ?? ''}
						class={inputClass}
					/>
				</label>
				<label class="block">
					<span class={labelClass}>{t.year}</span>
					<input name="year" inputmode="numeric" value={values?.year ?? ''} class={inputClass} />
				</label>
			</div>

			<label class="block">
				<span class={labelClass}>{t.description}</span>
				<textarea name="description" rows="4" maxlength="2000" class={inputClass}
					>{values?.description ?? ''}</textarea
				>
				<span class="mt-1 block text-xs text-stone-500">{t.descriptionHint}</span>
			</label>

			<div class="flex items-center gap-4">
				<button class="rounded bg-stone-900 px-4 py-2 font-medium text-white hover:bg-stone-700">
					{t.save}
				</button>
				<a href={resolve('/(app)')} class="text-stone-600 underline">{t.cancel}</a>
			</div>
		</form>
	{/if}
</div>
