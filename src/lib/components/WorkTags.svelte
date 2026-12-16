<script lang="ts">
	import { page } from '$app/state';
	import { enhance } from '$app/forms';
	import TagInput from '#lib/components/TagInput.svelte';
	import { messages } from '#lib/i18n/index.ts';

	const msg = $derived(messages(page.data.locale));

	let {
		tags,
		error
	}: { tags: Array<{ id: number; name: string; tagGroup: string | null }>; error?: string } =
		$props();

	const t = $derived(msg.tags);
</script>

<section class="space-y-3">
	<h2 class="text-lg font-medium text-stone-900">{t.heading}</h2>

	{#if tags.length === 0}
		<p class="text-sm text-stone-500">{t.none}</p>
	{:else}
		<ul class="flex flex-wrap gap-2">
			{#each tags as tag (tag.id)}
				<li
					class="flex items-center gap-1 rounded-full border border-stone-300 bg-white py-0.5 pr-1 pl-3 text-sm"
				>
					<span>{tag.name}</span>
					<form method="POST" action="?/removeTag" use:enhance>
						<input type="hidden" name="tagId" value={tag.id} />
						<button
							class="rounded-full px-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-900"
							aria-label={t.remove(tag.name)}
							title={t.remove(tag.name)}>×</button
						>
					</form>
				</li>
			{/each}
		</ul>
	{/if}

	<form method="POST" action="?/addTags" use:enhance class="flex max-w-md flex-wrap gap-2">
		<label for="add-tags" class="sr-only">{t.addLabel}</label>
		<div class="min-w-48 flex-1">
			<TagInput
				id="add-tags"
				name="tags"
				inputClass="w-full rounded border border-stone-300 bg-white px-3 py-1.5 text-sm focus:border-stone-500 focus:outline-none"
			/>
		</div>
		<button class="rounded border border-stone-300 px-3 py-1.5 text-sm hover:bg-stone-100">
			{t.add}
		</button>
	</form>
	<p class="text-xs text-stone-500">{t.hint}</p>
	{#if error}
		<p role="alert" class="rounded bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>
	{/if}
</section>
