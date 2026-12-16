<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { messages } from '#lib/i18n/index.ts';

	const msg = $derived(messages(page.data.locale));

	let { duplicates }: { duplicates: Array<{ id: number; title: string; year: number | null }> } =
		$props();
</script>

<div role="alert" class="space-y-2 rounded border border-amber-300 bg-amber-50 px-4 py-3">
	<p class="text-amber-900">{msg.works.duplicateWarning}</p>
	<ul class="list-inside list-disc text-sm">
		{#each duplicates as d (d.id)}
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
		{msg.works.confirmDuplicate}
	</label>
</div>
