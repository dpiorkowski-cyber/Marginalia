<script lang="ts">
	import { resolve } from '$app/paths';
	import EngagementSummary from '#lib/components/EngagementSummary.svelte';
	import { formatDay } from '#lib/dates.ts';
	import { pl } from '#lib/i18n/pl.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const b = pl.browse;
	const categoryHref = $derived(resolve('/(app)/c/[slug]', { slug: data.category.slug }));
	const workHref = (id: number) => resolve('/(app)/works/[id]', { id: String(id) });
	const engagementHref = (id: number) => resolve('/(app)/engagements/[id]', { id: String(id) });
	const scopes = $derived([
		{ value: 'mine', label: b.scopeMine, href: categoryHref },
		{ value: 'all', label: b.scopeAll, href: `${categoryHref}?scope=all` }
	]);
	const byline = (work: { creator: string | null; year: number | null }) =>
		[work.creator, work.year].filter((part) => part !== null && part !== '').join(', ');
</script>

<svelte:head>
	<title>{data.category.name} · {pl.app.name}</title>
</svelte:head>

<div class="max-w-4xl space-y-6">
	<header class="flex flex-wrap items-end justify-between gap-4">
		<h1 class="text-3xl font-semibold text-stone-900">{data.category.name}</h1>
		<nav
			aria-label={b.scopeLabel}
			class="inline-flex rounded-lg border border-stone-300 bg-white p-1"
		>
			<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved path plus a query string -->
			{#each scopes as scope (scope.value)}
				<a
					href={scope.href}
					aria-current={data.scope === scope.value ? 'page' : undefined}
					class="rounded px-3 py-1.5 text-sm text-stone-700 hover:bg-stone-100 aria-[current=page]:bg-stone-900 aria-[current=page]:text-white"
				>
					{scope.label}
				</a>
			{/each}
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		</nav>
	</header>

	{#if data.scope === 'mine'}
		{#if data.engagements.length === 0}
			<p class="text-stone-500">
				{b.emptyMine}
				<a href={resolve('/(app)/works/new')} class="text-stone-900 underline">{b.addWork}</a>
			</p>
		{:else}
			<ul class="space-y-2">
				{#each data.engagements as item (item.id)}
					<li class="rounded-lg border border-stone-200 bg-white p-3">
						<div class="flex flex-wrap items-baseline justify-between gap-2">
							<a
								href={engagementHref(item.id)}
								class="min-w-0 font-medium break-words text-stone-900 hover:underline"
							>
								{item.work.title}
							</a>
							<span class="text-sm text-stone-500">
								{b.lastActivity}: {formatDay(item.lastActivity)}
							</span>
						</div>
						{#if byline(item.work)}
							<p class="text-sm text-stone-600">{byline(item.work)}</p>
						{/if}
						<div class="mt-2 flex flex-wrap items-center justify-between gap-2">
							<EngagementSummary engagement={item} />
							{#if item.work.hidden}
								<span class="text-sm text-stone-500">{b.hiddenWork}</span>
							{:else}
								<a href={workHref(item.work.id)} class="text-sm text-stone-700 underline">
									{b.openWork}
								</a>
							{/if}
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	{:else if data.works.length === 0}
		<p class="text-stone-500">
			{b.emptyAll}
			<a href={resolve('/(app)/works/new')} class="text-stone-900 underline">{b.addWork}</a>
		</p>
	{:else}
		<ul class="space-y-2">
			{#each data.works as work (work.id)}
				<li
					class="flex flex-wrap items-baseline justify-between gap-2 rounded-lg border border-stone-200 bg-white p-3"
				>
					<div class="min-w-0">
						<a
							href={workHref(work.id)}
							class="font-medium break-words text-stone-900 hover:underline"
						>
							{work.title}
						</a>
						{#if byline(work)}
							<p class="text-sm text-stone-600">{byline(work)}</p>
						{/if}
					</div>
					<span class="text-sm text-stone-500">
						{work.myStatus ? pl.journal.statuses[work.myStatus] : b.notInJournal}
					</span>
				</li>
			{/each}
		</ul>
	{/if}
</div>
