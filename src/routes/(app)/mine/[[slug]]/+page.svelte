<script lang="ts">
	import { resolve } from '$app/paths';
	import BrowseView from '#lib/components/BrowseView.svelte';
	import { pl } from '#lib/i18n/pl.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const pathFor = (slug: string | null) =>
		resolve('/(app)/mine/[[slug]]', { slug: slug ?? undefined });
	const title = $derived(
		data.categoryName ? `${pl.nav.myWorks}: ${data.categoryName}` : pl.nav.myWorks
	);
</script>

<svelte:head>
	<title>{title} · {pl.app.name}</title>
</svelte:head>

<BrowseView {data} title={pl.nav.myWorks} {pathFor} />
