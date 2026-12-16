<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { formatDay } from '#lib/dates.ts';
	import { categoryLabel } from '#lib/catalog.ts';
	import { messages } from '#lib/i18n/index.ts';
	import type { PageProps } from './$types';

	const msg = $derived(messages(page.data.locale));

	let { data }: PageProps = $props();

	const t = $derived(msg.timeline);
	const timelineHref = resolve('/(app)/timeline');
	const engagementHref = (id: number) => resolve('/(app)/engagements/[id]', { id: String(id) });
	const workHref = (id: number) => resolve('/(app)/works/[id]', { id: String(id) });
	const monthLabel = (month: string) => {
		const [year, number] = month.split('-');
		return t.monthHeading(t.monthNames[Number(number) - 1], year);
	};
	const badgeClass = {
		started: 'bg-sky-100 text-sky-900',
		completed: 'bg-emerald-100 text-emerald-900',
		dropped: 'bg-stone-200 text-stone-800',
		entry: 'bg-amber-100 text-amber-900'
	} as const;
</script>

<svelte:head>
	<title>{t.title} · {msg.app.name}</title>
</svelte:head>

<div class="max-w-3xl space-y-6">
	<header class="space-y-1">
		<h1 class="text-3xl font-semibold text-stone-900">{t.title}</h1>
		<p class="text-stone-600">{t.intro}</p>
	</header>

	{#if data.page.months.length === 0}
		<p class="text-stone-500">{data.before ? t.emptyOlder : t.empty}</p>
	{/if}

	{#each data.page.months as month (month.month)}
		<section class="space-y-3" aria-labelledby="month-{month.month}">
			<h2
				id="month-{month.month}"
				class="text-xl font-semibold text-stone-900 first-letter:uppercase"
			>
				{monthLabel(month.month)}
				<span class="text-sm font-normal text-stone-500">({t.eventCount(month.events.length)})</span
				>
			</h2>
			<ol class="space-y-2 border-l-2 border-stone-200 pl-4">
				{#each month.events as event (`${event.type}-${event.engagementId}-${event.entry?.id ?? event.day}`)}
					<li class="space-y-1 rounded-lg border border-stone-200 bg-white p-3">
						<div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
							<time datetime={event.day} class="text-stone-500 tabular-nums">
								{formatDay(event.day, msg)}
							</time>
							<span class="rounded px-2 py-0.5 font-medium {badgeClass[event.type]}">
								{t.events[event.type]}
							</span>
							<a
								href={engagementHref(event.engagementId)}
								class="font-medium break-words text-stone-900 hover:underline"
							>
								{event.work.title}
							</a>
							<span class="text-stone-500">
								{categoryLabel(msg, event.work.categoryName)}{#if event.work.hidden}, {t.hiddenWork}{/if}
							</span>
						</div>
						{#if event.entry}
							<p class="text-sm break-words text-stone-700">
								<span class="text-stone-500">{msg.journal.kinds[event.entry.kind]}:</span>
								{event.entry.excerpt}
							</p>
						{/if}
						{#if !event.work.hidden && event.type !== 'entry'}
							<a href={workHref(event.work.id)} class="text-xs text-stone-500 underline">
								{msg.browse.openWork}
							</a>
						{/if}
					</li>
				{/each}
			</ol>
		</section>
	{/each}

	<nav class="flex flex-wrap gap-4 text-sm">
		{#if data.page.olderBefore}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved path plus a query string -->
			<a
				href="{timelineHref}?before={data.page.olderBefore}"
				class="rounded bg-stone-900 px-4 py-2 text-white hover:bg-stone-700"
			>
				{t.older}
			</a>
		{/if}
		{#if data.before}
			<a href={timelineHref} class="px-1 py-2 text-stone-700 underline">{t.newest}</a>
		{/if}
	</nav>
</div>
