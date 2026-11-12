<script lang="ts">
	import type { FieldDefinition, WorkExtra } from '#lib/catalog.ts';

	let { fields, extra }: { fields: FieldDefinition[]; extra: WorkExtra } = $props();

	// Only fields defined by the category are shown, in schema order.
	const entries = $derived(
		fields.filter((f) => extra[f.key] !== undefined).map((f) => ({ field: f, value: extra[f.key] }))
	);

	// URLs were validated as http(s) on save; re-check before rendering a link anyway.
	const isHttpUrl = (value: unknown): value is string =>
		typeof value === 'string' && /^https?:\/\//i.test(value);
</script>

{#if entries.length > 0}
	<dl class="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
		{#each entries as { field, value } (field.key)}
			<dt class="text-stone-500">{field.label}</dt>
			<dd class="min-w-0 break-words text-stone-900">
				{#if field.type === 'url' && isHttpUrl(value)}
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external link -->
					<a href={value} target="_blank" rel="noopener noreferrer nofollow" class="underline">
						{value}
					</a>
				{:else if typeof value === 'number'}
					{value.toLocaleString('pl-PL')}
				{:else}
					{value}
				{/if}
			</dd>
		{/each}
	</dl>
{/if}
