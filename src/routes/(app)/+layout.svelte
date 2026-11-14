<script lang="ts">
	import Sidebar from '#lib/components/Sidebar.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();
</script>

<div class="min-h-screen bg-stone-50 md:flex">
	<Sidebar user={data.user} categories={data.navCategories} />
	<main class="min-w-0 flex-1 px-4 py-6 md:px-8 md:py-10">
		{@render children()}
	</main>
</div>
