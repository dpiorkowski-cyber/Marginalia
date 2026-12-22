<script lang="ts">
	// Comma-separated tag input with suggestions for the word being typed (<datalist>).
	// Without JS it is a plain text input.
	let {
		name,
		id,
		value = '',
		inputClass
	}: { name: string; id: string; value?: string; inputClass: string } = $props();

	// svelte-ignore state_referenced_locally
	let text = $state(value);
	let options = $state<string[]>([]);
	let timer: ReturnType<typeof setTimeout> | undefined;

	function onInput() {
		clearTimeout(timer);
		timer = setTimeout(async () => {
			const parts = text.split(',');
			const current = parts.at(-1)?.trim() ?? '';
			if (current.length < 1) {
				options = [];
				return;
			}
			const response = await fetch(`/api/autocomplete/tags?q=${encodeURIComponent(current)}`);
			if (!response.ok) return;
			const names: string[] = await response.json();
			// Offer the whole list with the last item completed, so picking an option keeps earlier tags.
			const prefix = parts
				.slice(0, -1)
				.map((p) => p.trim())
				.filter(Boolean);
			options = names.map((n) => [...prefix, n].join(', '));
		}, 150);
	}
</script>

<input
	{id}
	{name}
	list="{id}-options"
	autocomplete="off"
	maxlength="1000"
	bind:value={text}
	oninput={onInput}
	class={inputClass}
/>
<datalist id="{id}-options">
	{#each options as option (option)}
		<option value={option}></option>
	{/each}
</datalist>
