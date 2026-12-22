<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import BrowseView from '#lib/components/BrowseView.svelte';
	import { messages } from '#lib/i18n/index.ts';
	import type { PageProps } from './$types';

	const msg = $derived(messages(page.data.locale));

	let { data }: PageProps = $props();

	const pathFor = (slug: string | null) =>
		resolve('/(app)/catalog/[[slug]]', { slug: slug ?? undefined });
	const title = $derived(
		data.categoryName ? `${msg.nav.allWorks}: ${data.categoryName}` : msg.nav.allWorks
	);
</script>

<svelte:head>
	<title>{title} · {msg.app.name}</title>
</svelte:head>

<BrowseView {data} title={msg.nav.allWorks} {pathFor} />
