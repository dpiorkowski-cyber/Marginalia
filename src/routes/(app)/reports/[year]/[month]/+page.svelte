<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import ReportItemList from '#lib/components/ReportItemList.svelte';
	import ReportNav from '#lib/components/ReportNav.svelte';
	import { formatDay } from '#lib/dates.ts';
	import { categoryLabel } from '#lib/catalog.ts';
	import { messages } from '#lib/i18n/index.ts';
	import { monthKey, type YearMonth } from '#lib/report-period.ts';
	import type { PageProps } from './$types';

	const msg = $derived(messages(page.data.locale));

	let { data }: PageProps = $props();

	const r = $derived(msg.reports);
	const monthName = (ym: YearMonth) => msg.timeline.monthNames[ym.month - 1];
	const monthHref = (ym: YearMonth) => {
		const [year, month] = monthKey(ym).split('-');
		return resolve('/(app)/reports/[year]/[month]', { year, month });
	};
	const engagementHref = (id: number) => resolve('/(app)/engagements/[id]', { id: String(id) });

	const report = $derived(data.report);
	const title = $derived(r.monthTitle(monthName(data.ym), data.ym.year));
	const empty = $derived(
		report.completedCount === 0 &&
			report.started.length === 0 &&
			report.dropped.length === 0 &&
			report.entryCount === 0
	);
	const stats = $derived([
		{ label: r.completed, value: String(report.completedCount) },
		{ label: r.started, value: String(report.started.length) },
		{ label: r.dropped, value: String(report.dropped.length) },
		{ label: r.entries, value: String(report.entryCount) },
		{ label: r.active, value: String(report.activeCount) },
		{
			label: r.averageRating,
			value: report.averageRating === null ? r.noRatings : r.formatAverage(report.averageRating),
			hint: report.averageRating === null ? undefined : r.averageHint(report.ratedCount)
		}
	]);
</script>

<svelte:head>
	<title>{title} · {r.title} · {msg.app.name}</title>
</svelte:head>

<div class="max-w-4xl space-y-6">
	<header class="space-y-3">
		<div>
			<p class="text-sm font-medium tracking-wide text-stone-500 uppercase">{r.monthly}</p>
			<h1 class="text-3xl font-semibold text-stone-900 first-letter:uppercase">{title}</h1>
		</div>
		<ReportNav
			previous={data.previous ? { href: monthHref(data.previous), label: r.previousMonth } : null}
			up={{
				href: resolve('/(app)/reports/[year]', { year: String(data.ym.year) }),
				label: r.wholeYear(data.ym.year)
			}}
			next={data.next ? { href: monthHref(data.next), label: r.nextMonth } : null}
			exportHref={resolve('/(app)/reports/[year]/[month]/export', {
				year: String(data.ym.year),
				month: monthKey(data.ym).slice(5)
			})}
		/>
	</header>

	<section aria-labelledby="summary" class="space-y-3">
		<h2 id="summary" class="sr-only">{r.summary}</h2>
		<dl class="grid grid-cols-2 gap-3 sm:grid-cols-3">
			{#each stats as stat (stat.label)}
				<div class="rounded-lg border border-stone-200 bg-white p-3">
					<dt class="text-sm text-stone-500">{stat.label}</dt>
					<dd class="text-2xl font-semibold text-stone-900 tabular-nums">{stat.value}</dd>
					{#if stat.hint}<dd class="text-xs text-stone-500">{stat.hint}</dd>{/if}
				</div>
			{/each}
		</dl>
		{#if empty}<p class="text-stone-500">{r.emptyMonth}</p>{/if}
	</section>

	{#if report.topRated || report.longestEntry}
		<div class="grid gap-3 md:grid-cols-2">
			{#if report.topRated}
				<section aria-labelledby="top-rated" class="space-y-2">
					<h2 id="top-rated" class="text-lg font-semibold text-stone-900">{r.topRated}</h2>
					<ReportItemList items={[report.topRated]} showCategory />
				</section>
			{/if}
			{#if report.longestEntry}
				<section aria-labelledby="longest-entry" class="space-y-2">
					<h2 id="longest-entry" class="text-lg font-semibold text-stone-900">{r.longestEntry}</h2>
					<div class="space-y-1 rounded-lg border border-stone-200 bg-white p-3 text-sm">
						<p class="flex flex-wrap gap-x-3">
							<a
								href={engagementHref(report.longestEntry.engagementId)}
								class="font-medium break-words text-stone-900 hover:underline"
							>
								{report.longestEntry.work.title}
							</a>
							<time datetime={report.longestEntry.entryDate} class="text-stone-500 tabular-nums">
								{formatDay(report.longestEntry.entryDate, msg)}
							</time>
							<span class="text-stone-500">{r.entryLength(report.longestEntry.length)}</span>
						</p>
						<p class="break-words text-stone-700">{report.longestEntry.excerpt}</p>
					</div>
				</section>
			{/if}
		</div>
	{/if}

	<section aria-labelledby="completed" class="space-y-3">
		<h2 id="completed" class="text-xl font-semibold text-stone-900">
			{r.completed}
			<span class="text-base font-normal text-stone-500">({report.completedCount})</span>
		</h2>
		{#if report.completed.length === 0}
			<p class="text-sm text-stone-500">{r.noneCompleted}</p>
		{/if}
		{#each report.completed as group (group.categoryId)}
			<div class="space-y-2">
				<h3 class="text-sm font-medium tracking-wide text-stone-500 uppercase">
					{categoryLabel(msg, group.categoryName)}
				</h3>
				<ReportItemList items={group.items} />
			</div>
		{/each}
	</section>

	<div class="grid gap-6 md:grid-cols-2">
		<section aria-labelledby="started" class="space-y-3">
			<h2 id="started" class="text-xl font-semibold text-stone-900">
				{r.started}
				<span class="text-base font-normal text-stone-500">({report.started.length})</span>
			</h2>
			{#if report.started.length === 0}
				<p class="text-sm text-stone-500">{r.noneStarted}</p>
			{:else}
				<ReportItemList items={report.started} showCategory showRating={false} />
			{/if}
		</section>
		<section aria-labelledby="dropped" class="space-y-3">
			<h2 id="dropped" class="text-xl font-semibold text-stone-900">
				{r.dropped}
				<span class="text-base font-normal text-stone-500">({report.dropped.length})</span>
			</h2>
			{#if report.dropped.length === 0}
				<p class="text-sm text-stone-500">{r.noneDropped}</p>
			{:else}
				<ReportItemList items={report.dropped} showCategory showRating={false} />
			{/if}
		</section>
	</div>
</div>
