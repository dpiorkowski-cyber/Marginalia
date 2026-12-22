<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import BarChart from '#lib/components/BarChart.svelte';
	import ReportItemList from '#lib/components/ReportItemList.svelte';
	import ReportNav from '#lib/components/ReportNav.svelte';
	import { categoryLabel } from '#lib/catalog.ts';
	import { messages } from '#lib/i18n/index.ts';
	import { monthKey } from '#lib/report-period.ts';
	import type { PageProps } from './$types';

	const msg = $derived(messages(page.data.locale));

	let { data }: PageProps = $props();

	const r = $derived(msg.reports);
	const yearHref = (year: number) => resolve('/(app)/reports/[year]', { year: String(year) });
	const monthHref = (year: number, month: number) => {
		const [y, m] = monthKey({ year, month }).split('-');
		return resolve('/(app)/reports/[year]/[month]', { year: y, month: m });
	};

	const report = $derived(data.report);
	const title = $derived(r.yearTitle(data.year));
	const empty = $derived(
		report.totals.completed === 0 &&
			report.totals.started === 0 &&
			report.totals.dropped === 0 &&
			report.totals.entries === 0
	);
	const stats = $derived([
		{ label: r.completed, value: String(report.totals.completed) },
		{ label: r.started, value: String(report.totals.started) },
		{ label: r.dropped, value: String(report.totals.dropped) },
		{ label: r.entries, value: String(report.totals.entries) },
		{
			label: r.averageRating,
			value:
				report.totals.averageRating === null
					? r.noRatings
					: r.formatAverage(report.totals.averageRating),
			hint:
				report.totals.averageRating === null ? undefined : r.averageHint(report.totals.ratedCount)
		}
	]);
	const monthLabels = $derived(report.activity.map((_, index) => r.monthShort[index]));
	const tagLists = $derived([
		{ id: 'shared-tags', title: r.sharedTags, tags: report.sharedTags },
		{ id: 'personal-tags', title: r.personalTags, tags: report.personalTags }
	]);
</script>

<svelte:head>
	<title>{title} · {r.title} · {msg.app.name}</title>
</svelte:head>

<div class="max-w-5xl space-y-6">
	<header class="space-y-3">
		<div>
			<p class="text-sm font-medium tracking-wide text-stone-500 uppercase">{r.yearly}</p>
			<h1 class="text-3xl font-semibold text-stone-900">{title}</h1>
		</div>
		<ReportNav
			previous={data.previous ? { href: yearHref(data.previous), label: r.previousYear } : null}
			up={null}
			next={data.next ? { href: yearHref(data.next), label: r.nextYear } : null}
			exportHref={resolve('/(app)/reports/[year]/export', { year: String(data.year) })}
		/>
		<nav aria-label={r.months}>
			<ul class="flex flex-wrap gap-1">
				{#each msg.timeline.monthNames as name, index (name)}
					<li>
						{#if index + 1 <= data.lastMonth}
							<a
								href={monthHref(data.year, index + 1)}
								class="block rounded px-2 py-1 text-sm text-stone-700 first-letter:uppercase hover:bg-stone-100"
							>
								{name}
							</a>
						{:else}
							<span class="block px-2 py-1 text-sm text-stone-400 first-letter:uppercase">
								{name}
							</span>
						{/if}
					</li>
				{/each}
			</ul>
		</nav>
	</header>

	<section aria-labelledby="summary" class="space-y-3">
		<h2 id="summary" class="sr-only">{r.summary}</h2>
		<dl class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
			{#each stats as stat (stat.label)}
				<div class="rounded-lg border border-stone-200 bg-white p-3">
					<dt class="text-sm text-stone-500">{stat.label}</dt>
					<dd class="text-2xl font-semibold text-stone-900 tabular-nums">{stat.value}</dd>
					{#if stat.hint}<dd class="text-xs text-stone-500">{stat.hint}</dd>{/if}
				</div>
			{/each}
		</dl>
		{#if empty}<p class="text-stone-500">{r.emptyYear}</p>{/if}
	</section>

	{#if report.byCategory.length > 0}
		<section aria-labelledby="by-category" class="space-y-3">
			<h2 id="by-category" class="text-xl font-semibold text-stone-900">{r.byCategory}</h2>
			<div class="overflow-x-auto rounded-lg border border-stone-200 bg-white">
				<table class="w-full text-left text-sm">
					<thead class="bg-stone-50 text-stone-600">
						<tr>
							<th scope="col" class="px-2 py-2 font-medium sm:px-3">{r.category}</th>
							<th scope="col" class="px-2 py-2 text-right font-medium sm:px-3">{r.completed}</th>
							<th scope="col" class="px-2 py-2 text-right font-medium sm:px-3">{r.started}</th>
							<th scope="col" class="px-2 py-2 text-right font-medium sm:px-3">{r.dropped}</th>
						</tr>
					</thead>
					<tbody class="divide-y divide-stone-100">
						{#each report.byCategory as row (row.categoryId)}
							<tr>
								<th scope="row" class="px-2 py-2 font-normal text-stone-800 sm:px-3"
									>{categoryLabel(msg, row.categoryName)}</th
								>
								<td class="px-2 py-2 text-right tabular-nums sm:px-3">{row.completed}</td>
								<td class="px-2 py-2 text-right tabular-nums sm:px-3">{row.started}</td>
								<td class="px-2 py-2 text-right tabular-nums sm:px-3">{row.dropped}</td>
							</tr>
						{/each}
					</tbody>
					<tfoot class="border-t border-stone-200 font-medium">
						<tr>
							<th scope="row" class="px-2 py-2 text-stone-900 sm:px-3">{r.total}</th>
							<td class="px-2 py-2 text-right tabular-nums sm:px-3">{report.totals.completed}</td>
							<td class="px-2 py-2 text-right tabular-nums sm:px-3">{report.totals.started}</td>
							<td class="px-2 py-2 text-right tabular-nums sm:px-3">{report.totals.dropped}</td>
						</tr>
					</tfoot>
				</table>
			</div>
		</section>
	{/if}

	<section aria-labelledby="activity" class="space-y-3">
		<div>
			<h2 id="activity" class="text-xl font-semibold text-stone-900">{r.activity}</h2>
			<p class="text-sm text-stone-500">{r.activityHint}</p>
		</div>
		<div class="grid gap-3 md:grid-cols-2">
			<BarChart
				title={r.completedPerMonth}
				labels={monthLabels}
				values={report.activity.map((m) => m.completed)}
				labelHeader={r.month}
				valueHeader={r.completedPerMonth}
			/>
			<BarChart
				title={r.entriesPerMonth}
				labels={monthLabels}
				values={report.activity.map((m) => m.entries)}
				labelHeader={r.month}
				valueHeader={r.entriesPerMonth}
			/>
		</div>
	</section>

	<section aria-labelledby="top" class="space-y-3">
		<div>
			<h2 id="top" class="text-xl font-semibold text-stone-900">{r.top}</h2>
			<p class="text-sm text-stone-500">{r.topHint}</p>
		</div>
		{#if report.topByCategory.length === 0}
			<p class="text-sm text-stone-500">{r.noTop}</p>
		{/if}
		<div class="grid gap-4 md:grid-cols-2">
			{#each report.topByCategory as group (group.categoryId)}
				<div class="space-y-2">
					<h3 class="text-sm font-medium tracking-wide text-stone-500 uppercase">
						{categoryLabel(msg, group.categoryName)}
					</h3>
					<ReportItemList items={group.items} ordered />
				</div>
			{/each}
		</div>
	</section>

	<div class="grid gap-6 md:grid-cols-2">
		<section aria-labelledby="ratings" class="space-y-3">
			<div>
				<h2 id="ratings" class="text-xl font-semibold text-stone-900">{r.ratings}</h2>
				<p class="text-sm text-stone-500">{r.ratingsHint}</p>
			</div>
			<BarChart
				title={r.ratingsChart}
				labels={report.ratings.map((x) => String(x.rating))}
				values={report.ratings.map((x) => x.count)}
				labelHeader={r.rating}
				valueHeader={r.count}
			/>
		</section>

		<div class="space-y-6">
			{#each tagLists as list (list.id)}
				<section aria-labelledby={list.id} class="space-y-2">
					<h2 id={list.id} class="text-xl font-semibold text-stone-900">{list.title}</h2>
					{#if list.tags.length === 0}
						<p class="text-sm text-stone-500">{r.noTags}</p>
					{:else}
						<ol class="flex flex-wrap gap-2">
							{#each list.tags as tag (tag.name)}
								<li
									class="flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3 py-1 text-sm text-stone-800"
								>
									{tag.name}
									<span class="text-xs text-stone-500 tabular-nums">{tag.count}</span>
								</li>
							{/each}
						</ol>
					{/if}
				</section>
			{/each}
			<p class="text-xs text-stone-500">{r.tagsHint}</p>
		</div>
	</div>
</div>
