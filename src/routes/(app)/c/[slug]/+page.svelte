<script lang="ts">
	import { resolve } from '$app/paths';
	import EngagementSummary from '#lib/components/EngagementSummary.svelte';
	import TagInput from '#lib/components/TagInput.svelte';
	import { BROWSE_SORTS, YEAR_MAX, YEAR_MIN } from '#lib/browse-query.ts';
	import { formatDay } from '#lib/dates.ts';
	import { pl } from '#lib/i18n/pl.ts';
	import { ENGAGEMENT_STATUSES, RATING_MAX, RATING_MIN } from '#lib/journal.ts';
	import type { PageProps } from './$types';

	type SwitchItem = { value: string; label: string; href: string };

	let { data }: PageProps = $props();

	const b = pl.browse;
	const j = pl.journal;
	const inputClass = 'w-full rounded border border-stone-300 bg-white px-2 py-1.5 text-sm';
	const categoryHref = $derived(resolve('/(app)/c/[slug]', { slug: data.category.slug }));
	const workHref = (id: number) => resolve('/(app)/works/[id]', { id: String(id) });
	const engagementHref = (id: number) => resolve('/(app)/engagements/[id]', { id: String(id) });
	const mine = $derived(data.query.scope === 'mine');
	const scopes = $derived([
		{ value: 'mine', label: b.scopeMine, href: categoryHref + data.links.mine },
		{ value: 'all', label: b.scopeAll, href: categoryHref + data.links.all }
	]);
	const views = $derived([
		{ value: 'tiles', label: b.views.tiles, href: categoryHref + data.links.tiles },
		{ value: 'table', label: b.views.table, href: categoryHref + data.links.table }
	]);
	const count = $derived(mine ? data.engagements.length : data.works.length);
	const byline = (work: { creator: string | null; year: number | null }) =>
		[work.creator, work.year].filter((part) => part !== null && part !== '').join(', ');
	const day = (value: string | null) => (value ? formatDay(value) : '');
	const rating = (value: number | null) => (value === null ? '' : j.ratingValue(String(value)));
</script>

<svelte:head>
	<title>{data.category.name} · {pl.app.name}</title>
</svelte:head>

{#snippet switcher(label: string, items: SwitchItem[], current: string)}
	<nav aria-label={label} class="inline-flex rounded-lg border border-stone-300 bg-white p-1">
		<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved path plus a query string -->
		{#each items as item (item.value)}
			<a
				href={item.href}
				aria-current={current === item.value ? 'page' : undefined}
				class="rounded px-3 py-1.5 text-sm text-stone-700 hover:bg-stone-100 aria-[current=page]:bg-stone-900 aria-[current=page]:text-white"
			>
				{item.label}
			</a>
		{/each}
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	</nav>
{/snippet}

<div class="max-w-5xl space-y-5">
	<header class="flex flex-wrap items-end justify-between gap-4">
		<h1 class="text-3xl font-semibold text-stone-900">{data.category.name}</h1>
		{@render switcher(b.scopeLabel, scopes, data.query.scope)}
	</header>

	<details class="rounded-lg border border-stone-200 bg-white p-4" open={data.filtered}>
		<summary class="cursor-pointer font-medium text-stone-900">
			{data.filtered ? b.filtersActive : b.filters}
		</summary>
		<form method="GET" class="mt-4 space-y-4">
			{#if !mine}<input type="hidden" name="scope" value="all" />{/if}
			{#if data.query.view !== 'tiles'}
				<input type="hidden" name="view" value={data.query.view} />
			{/if}
			{#if mine}
				<fieldset>
					<legend class="mb-1 text-sm font-medium text-stone-700">{b.status}</legend>
					<div class="flex flex-wrap gap-x-4 gap-y-2">
						{#each ENGAGEMENT_STATUSES as status (status)}
							<label class="flex items-center gap-2 text-sm text-stone-700">
								<input
									type="checkbox"
									name="status"
									value={status}
									checked={data.query.statuses.includes(status)}
								/>
								{j.statuses[status]}
							</label>
						{/each}
					</div>
				</fieldset>
			{/if}
			<label class="block space-y-1">
				<span class="text-sm font-medium text-stone-700">{b.tags}</span>
				<TagInput name="tags" id="browse-tags" value={data.query.tags.join(', ')} {inputClass} />
			</label>
			{#if mine}
				<div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
					<label class="space-y-1">
						<span class="text-sm font-medium text-stone-700">{b.ratingFrom}</span>
						<input
							type="number"
							name="ratingMin"
							min={RATING_MIN}
							max={RATING_MAX}
							value={data.query.ratingMin ?? ''}
							class={inputClass}
						/>
					</label>
					<label class="space-y-1">
						<span class="text-sm font-medium text-stone-700">{b.ratingTo}</span>
						<input
							type="number"
							name="ratingMax"
							min={RATING_MIN}
							max={RATING_MAX}
							value={data.query.ratingMax ?? ''}
							class={inputClass}
						/>
					</label>
					<label class="space-y-1">
						<span class="text-sm font-medium text-stone-700">{b.year}</span>
						<input
							type="number"
							name="year"
							min={YEAR_MIN}
							max={YEAR_MAX}
							value={data.query.year ?? ''}
							class={inputClass}
						/>
					</label>
					<label class="space-y-1">
						<span class="text-sm font-medium text-stone-700">{b.sort}</span>
						<select name="sort" class={inputClass}>
							{#each BROWSE_SORTS as sort (sort)}
								<option value={sort} selected={data.query.sort === sort}>{b.sorts[sort]}</option>
							{/each}
						</select>
					</label>
				</div>
			{/if}
			<div class="flex flex-wrap items-center gap-4">
				<button class="rounded bg-stone-900 px-4 py-2 text-sm text-white hover:bg-stone-700">
					{b.apply}
				</button>
				{#if data.filtered}
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved path plus a query string -->
					<a href={categoryHref + data.links.clear} class="text-sm text-stone-700 underline">
						{b.clear}
					</a>
				{/if}
			</div>
		</form>
	</details>

	<div class="flex flex-wrap items-center justify-between gap-3">
		<p class="text-sm text-stone-500" role="status">{b.resultCount(count)}</p>
		{@render switcher(b.viewLabel, views, data.query.view)}
	</div>

	{#if count === 0}
		<p class="text-stone-500">
			{#if data.filtered}
				{b.emptyFiltered}
			{:else}
				{mine ? b.emptyMine : b.emptyAll}
				<a href={resolve('/(app)/works/new')} class="text-stone-900 underline">{b.addWork}</a>
			{/if}
		</p>
	{:else if mine && data.query.view === 'table'}
		<div class="overflow-x-auto rounded-lg border border-stone-200 bg-white">
			<table class="w-full text-left text-sm">
				<thead class="border-b border-stone-200 text-stone-500">
					<tr>
						<th class="px-3 py-2 font-medium">{b.columns.title}</th>
						<th class="px-3 py-2 font-medium">{b.columns.creator}</th>
						<th class="px-3 py-2 font-medium">{b.columns.status}</th>
						<th class="px-3 py-2 font-medium">{b.columns.rating}</th>
						<th class="px-3 py-2 font-medium">{b.columns.started}</th>
						<th class="px-3 py-2 font-medium">{b.columns.finished}</th>
					</tr>
				</thead>
				<tbody>
					{#each data.engagements as item (item.id)}
						<tr class="border-b border-stone-100 last:border-0">
							<td class="px-3 py-2">
								<a
									href={engagementHref(item.id)}
									class="font-medium text-stone-900 hover:underline"
								>
									{item.work.title}
								</a>
							</td>
							<td class="px-3 py-2 text-stone-600">{item.work.creator ?? ''}</td>
							<td class="px-3 py-2 whitespace-nowrap">{j.statuses[item.status]}</td>
							<td class="px-3 py-2 whitespace-nowrap">{rating(item.rating)}</td>
							<td class="px-3 py-2 whitespace-nowrap">{day(item.startedOn)}</td>
							<td class="px-3 py-2 whitespace-nowrap">{day(item.finishedOn)}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{:else if mine}
		<ul class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
			{#each data.engagements as item (item.id)}
				<li class="flex flex-col gap-2 rounded-lg border border-stone-200 bg-white p-3">
					<div>
						<a
							href={engagementHref(item.id)}
							class="font-medium break-words text-stone-900 hover:underline"
						>
							{item.work.title}
						</a>
						{#if byline(item.work)}
							<p class="text-sm text-stone-600">{byline(item.work)}</p>
						{/if}
					</div>
					<EngagementSummary engagement={item} />
					<div class="mt-auto flex flex-wrap items-center justify-between gap-2 text-sm">
						<span class="text-stone-500">{b.lastActivity}: {formatDay(item.lastActivity)}</span>
						{#if item.work.hidden}
							<span class="text-stone-500">{b.hiddenWork}</span>
						{:else}
							<a href={workHref(item.work.id)} class="text-stone-700 underline">{b.openWork}</a>
						{/if}
					</div>
				</li>
			{/each}
		</ul>
	{:else if data.query.view === 'table'}
		<div class="overflow-x-auto rounded-lg border border-stone-200 bg-white">
			<table class="w-full text-left text-sm">
				<thead class="border-b border-stone-200 text-stone-500">
					<tr>
						<th class="px-3 py-2 font-medium">{b.columns.title}</th>
						<th class="px-3 py-2 font-medium">{b.columns.creator}</th>
						<th class="px-3 py-2 font-medium">{b.columns.year}</th>
						<th class="px-3 py-2 font-medium">{b.columns.myStatus}</th>
					</tr>
				</thead>
				<tbody>
					{#each data.works as work (work.id)}
						<tr class="border-b border-stone-100 last:border-0">
							<td class="px-3 py-2">
								<a href={workHref(work.id)} class="font-medium text-stone-900 hover:underline">
									{work.title}
								</a>
							</td>
							<td class="px-3 py-2 text-stone-600">{work.creator ?? ''}</td>
							<td class="px-3 py-2">{work.year ?? ''}</td>
							<td class="px-3 py-2 whitespace-nowrap">
								{work.myStatus ? j.statuses[work.myStatus] : ''}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{:else}
		<ul class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
			{#each data.works as work (work.id)}
				<li class="flex flex-col gap-1 rounded-lg border border-stone-200 bg-white p-3">
					<a
						href={workHref(work.id)}
						class="font-medium break-words text-stone-900 hover:underline"
					>
						{work.title}
					</a>
					{#if byline(work)}
						<p class="text-sm text-stone-600">{byline(work)}</p>
					{/if}
					<p class="mt-auto text-sm text-stone-500">
						{work.myStatus ? j.statuses[work.myStatus] : b.notInJournal}
					</p>
				</li>
			{/each}
		</ul>
	{/if}
</div>
