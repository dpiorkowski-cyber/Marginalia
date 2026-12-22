<script lang="ts">
	import { page } from '$app/state';
	// Period navigation of a report: previous, "up" (e.g. the whole year), next, and the
	// Markdown export. Plain links, so it works without JavaScript.
	import { messages } from '#lib/i18n/index.ts';

	const msg = $derived(messages(page.data.locale));

	type Link = { href: string; label: string };

	let {
		previous,
		up,
		next,
		exportHref
	}: { previous: Link | null; up: Link | null; next: Link | null; exportHref?: string } = $props();

	const linkClass =
		'rounded border border-stone-300 bg-white px-3 py-1.5 text-sm text-stone-700 hover:bg-stone-100';
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- hrefs are built with resolve() by the page -->
<nav aria-label={msg.reports.periodNav} class="flex flex-wrap items-center gap-2">
	{#if previous}<a href={previous.href} rel="prev" class={linkClass}>← {previous.label}</a>{/if}
	{#if up}<a href={up.href} class={linkClass}>{up.label}</a>{/if}
	{#if next}<a href={next.href} rel="next" class={linkClass}>{next.label} →</a>{/if}
	{#if exportHref}
		<a
			href={exportHref}
			download
			class="ml-auto text-sm text-stone-700 underline hover:text-stone-900"
		>
			{msg.reports.exportMarkdown}
		</a>
	{/if}
</nav>
<!-- eslint-enable svelte/no-navigation-without-resolve -->
