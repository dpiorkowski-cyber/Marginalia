<script lang="ts">
	import { resolve } from '$app/paths';
	import { pl } from '#lib/i18n/pl.ts';

	let { duplicates }: { duplicates: Array<{ id: number; title: string; year: number | null }> } =
		$props();
</script>

<div role="alert" class="space-y-2 rounded border border-amber-300 bg-amber-50 px-4 py-3">
	<p class="text-amber-900">{pl.works.duplicateWarning}</p>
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
		{pl.works.confirmDuplicate}
	</label>
</div>
