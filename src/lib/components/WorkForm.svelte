<script lang="ts">
	import { page } from '$app/state';
	import type { Snippet } from 'svelte';
	import type { ResolvedPathname } from '$app/types';
	import { enhance } from '$app/forms';
	import { extraInputName } from '#lib/catalog-fields.ts';
	import type { FieldDefinition } from '#lib/catalog.ts';
	import TagInput from '#lib/components/TagInput.svelte';
	import WorkTitleInput from '#lib/components/WorkTitleInput.svelte';
	import { categoryLabel, fieldLabel } from '#lib/catalog.ts';
	import { messages } from '#lib/i18n/index.ts';

	const msg = $derived(messages(page.data.locale));

	type CategoryOption = { id: number; name: string; fieldSchema: FieldDefinition[] };
	type Values = {
		categoryId: string;
		title: string;
		originalTitle: string;
		creator: string;
		year: string;
		description: string;
		extra: Record<string, string>;
		// Only on the "new work" form; on an existing work tags are managed on its page.
		tags?: string;
	};

	let {
		categories,
		values,
		cancelHref,
		titleSuggestions = true,
		beforeFields
	}: {
		categories: CategoryOption[];
		values: Values;
		cancelHref: ResolvedPathname;
		titleSuggestions?: boolean;
		beforeFields?: Snippet;
	} = $props();

	const t = $derived(msg.works);
	const inputClass =
		'w-full rounded border border-stone-300 bg-white px-3 py-2 focus:border-stone-500 focus:outline-none';
	const labelClass = 'mb-1 block text-sm text-stone-700';

	// Selected category drives the category-specific fields. With JS they switch immediately;
	// without JS the "show fields" button re-submits the form with intent=refresh.
	// svelte-ignore state_referenced_locally
	let categoryId = $state(values.categoryId);
	const fields = $derived(categories.find((c) => String(c.id) === categoryId)?.fieldSchema ?? []);
</script>

<form method="POST" use:enhance class="space-y-4 rounded-lg border border-stone-200 bg-white p-6">
	<!-- Without JS, Enter submits the first submit button: make it "save", not "refresh". -->
	<noscript>
		<button class="sr-only" tabindex="-1" aria-hidden="true">{t.save}</button>
	</noscript>
	{@render beforeFields?.()}

	<div class="flex flex-wrap items-end gap-2">
		<label class="block min-w-48 flex-1">
			<span class={labelClass}>{t.category}</span>
			<select name="categoryId" required class={inputClass} bind:value={categoryId}>
				<option value="" disabled>{t.chooseCategory}</option>
				{#each categories as c (c.id)}
					<option value={String(c.id)}>{categoryLabel(msg, c.name)}</option>
				{/each}
			</select>
		</label>
		<noscript>
			<button
				name="intent"
				value="refresh"
				formnovalidate
				class="rounded border border-stone-300 px-3 py-2 text-sm hover:bg-stone-100"
			>
				{t.refreshFields}
			</button>
		</noscript>
	</div>

	<div>
		<label for="title" class={labelClass}>{t.title}</label>
		{#if titleSuggestions}
			<WorkTitleInput value={values.title} {inputClass} />
		{:else}
			<input
				id="title"
				name="title"
				required
				maxlength="300"
				value={values.title}
				class={inputClass}
			/>
		{/if}
	</div>

	<label class="block">
		<span class={labelClass}>{t.originalTitle}</span>
		<input name="originalTitle" maxlength="300" value={values.originalTitle} class={inputClass} />
	</label>

	<div class="grid gap-4 sm:grid-cols-[1fr_8rem]">
		<label class="block">
			<span class={labelClass}>{t.creator}</span>
			<input
				name="creator"
				maxlength="200"
				placeholder={t.creatorHint}
				value={values.creator}
				class={inputClass}
			/>
		</label>
		<label class="block">
			<span class={labelClass}>{t.year}</span>
			<input name="year" inputmode="numeric" value={values.year} class={inputClass} />
		</label>
	</div>

	{#if fields.length > 0}
		<fieldset class="space-y-4 rounded border border-stone-200 p-4">
			<legend class="px-1 text-sm text-stone-600">{t.categoryFields}</legend>
			{#each fields as field (field.key)}
				<label class="block">
					<span class={labelClass}>{fieldLabel(msg, field)}</span>
					<input
						name={extraInputName(field.key)}
						type={field.type === 'url' ? 'url' : 'text'}
						inputmode={field.type === 'number' ? 'decimal' : undefined}
						maxlength={field.type === 'url' ? 2000 : 200}
						value={values.extra[field.key] ?? ''}
						class={inputClass}
					/>
				</label>
			{/each}
		</fieldset>
	{/if}

	<label class="block">
		<span class={labelClass}>{t.description}</span>
		<textarea name="description" rows="4" maxlength="2000" class={inputClass}
			>{values.description}</textarea
		>
		<span class="mt-1 block text-xs text-stone-500">{t.descriptionHint}</span>
	</label>

	{#if values.tags !== undefined}
		<div>
			<label for="work-tags" class={labelClass}>{msg.tags.label}</label>
			<TagInput id="work-tags" name="tags" value={values.tags} {inputClass} />
			<span class="mt-1 block text-xs text-stone-500">{msg.tags.hint}</span>
		</div>
	{/if}

	<div class="flex items-center gap-4">
		<button class="rounded bg-stone-900 px-4 py-2 font-medium text-white hover:bg-stone-700">
			{t.save}
		</button>
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- cancelHref is a ResolvedPathname -->
		<a href={cancelHref} class="text-stone-600 underline">{t.cancel}</a>
	</div>
</form>
