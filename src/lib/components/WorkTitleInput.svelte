<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { categoryLabel } from '#lib/catalog.ts';
	import { messages } from '#lib/i18n/index.ts';

	const msg = $derived(messages(page.data.locale));

	type Suggestion = { id: number; title: string; year: number | null; categoryName: string };

	let { value = '', inputClass }: { value?: string; inputClass: string } = $props();

	// svelte-ignore state_referenced_locally
	let title = $state(value);
	let suggestions = $state<Suggestion[]>([]);
	let timer: ReturnType<typeof setTimeout> | undefined;
	let lastQuery = '';

	// Progressive enhancement: without JS this is a plain text input.
	function onInput() {
		clearTimeout(timer);
		timer = setTimeout(async () => {
			const query = title.trim();
			if (query === lastQuery) return;
			lastQuery = query;
			if (query.length < 2) {
				suggestions = [];
				return;
			}
			const response = await fetch(`/api/autocomplete/works?q=${encodeURIComponent(query)}`);
			if (response.ok && query === lastQuery) suggestions = await response.json();
		}, 200);
	}
</script>

<input
	id="title"
	name="title"
	required
	maxlength="300"
	autocomplete="off"
	bind:value={title}
	oninput={onInput}
	class={inputClass}
/>

{#if suggestions.length > 0}
	<div class="mt-2 rounded border border-stone-200 bg-stone-50 p-3 text-sm">
		<p class="mb-1 text-stone-600">{msg.works.alreadyInCatalog}</p>
		<ul class="space-y-1">
			{#each suggestions as s (s.id)}
				<li>
					<a
						href={resolve('/(app)/works/[id]', { id: String(s.id) })}
						class="text-stone-900 underline"
					>
						{s.title}{s.year !== null ? ` (${s.year})` : ''}
					</a>
					<span class="text-stone-500">· {categoryLabel(msg, s.categoryName)}</span>
				</li>
			{/each}
		</ul>
	</div>
{/if}
