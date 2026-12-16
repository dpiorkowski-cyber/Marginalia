<script lang="ts">
	import { page } from '$app/state';
	// "Moje dzieła" and "Wszystkie dzieła": category tabs at the top, filters, tiles or table.
	import { resolve } from '$app/paths';
	import {
		CATALOG_SORTS,
		CATALOG_STATUSES,
		MY_SORTS,
		YEAR_MAX,
		YEAR_MIN,
		type BrowseQuery
	} from '#lib/browse-query.ts';
	import { submitOnChange } from '#lib/submit-on-change.ts';
	import EngagementSummary from '#lib/components/EngagementSummary.svelte';
	import TagInput from '#lib/components/TagInput.svelte';
	import { formatDay } from '#lib/dates.ts';
	import { categoryLabel } from '#lib/catalog.ts';
	import { messages } from '#lib/i18n/index.ts';
	import {
		ENGAGEMENT_STATUSES,
		RATING_MAX,
		RATING_MIN,
		type EngagementStatus,
		type Visibility
	} from '#lib/journal.ts';

	const msg = $derived(messages(page.data.locale));

	type Work = {
		id: number;
		title: string;
		creator: string | null;
		year: number | null;
		categoryName: string;
	};
	type BrowseData = {
		scope: 'mine' | 'all';
		tabs: Array<{ slug: string | null; name: string; count: number }>;
		currentSlug: string | null;
		query: BrowseQuery;
		filtered: boolean;
		links: { keep: string; tiles: string; table: string; clear: string };
		engagements: Array<{
			id: number;
			status: EngagementStatus;
			rating: number | null;
			startedOn: string | null;
			finishedOn: string | null;
			visibility: Visibility;
			lastActivity: string;
			work: Work & { hidden: boolean };
		}>;
		works: Array<Work & { myStatus: EngagementStatus | null }>;
	};

	let {
		data,
		title,
		pathFor
	}: {
		data: BrowseData;
		title: string;
		/** Resolved path of a tab (null = "Wszystkie"). */
		pathFor: (slug: string | null) => string;
	} = $props();

	const b = $derived(msg.browse);
	const j = $derived(msg.journal);
	const inputClass = 'w-full rounded border border-stone-300 bg-white px-2 py-1.5 text-sm';
	const workHref = (id: number) => resolve('/(app)/works/[id]', { id: String(id) });
	const engagementHref = (id: number) => resolve('/(app)/engagements/[id]', { id: String(id) });
	const mine = $derived(data.scope === 'mine');
	const currentPath = $derived(pathFor(data.currentSlug));
	const allTab = $derived(data.currentSlug === null);
	const views = $derived([
		{ value: 'tiles', label: b.views.tiles, href: currentPath + data.links.tiles },
		{ value: 'table', label: b.views.table, href: currentPath + data.links.table }
	]);
	// Open when filters are active; once open, a filter change (submitted on change) does not
	// close it, even when it clears the last filter.
	// svelte-ignore state_referenced_locally
	let filtersOpen = $state(data.filtered);
	$effect(() => {
		if (data.filtered) filtersOpen = true;
	});
	const count = $derived(mine ? data.engagements.length : data.works.length);
	const byline = (work: Work) =>
		[allTab ? categoryLabel(msg, work.categoryName) : null, work.creator, work.year]
			.filter((part) => part !== null && part !== '')
			.join(' · ');
	const day = (value: string | null) => (value ? formatDay(value, msg) : '');
	const rating = (value: number | null) => (value === null ? '' : j.ratingValue(String(value)));
</script>

<div class="max-w-5xl space-y-5">
	<header class="space-y-4">
		<h1 class="text-3xl font-semibold text-stone-900">{title}</h1>
		<nav aria-label={b.tabsLabel} class="flex justify-center">
			<ul
				class="flex flex-wrap justify-center gap-1 rounded-lg border border-stone-300 bg-white p-1"
			>
				<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved path plus a query string -->
				{#each data.tabs as tab (tab.slug ?? '')}
					<li>
						<a
							href={pathFor(tab.slug) + data.links.keep}
							aria-current={tab.slug === data.currentSlug ? 'page' : undefined}
							class="flex items-center gap-1.5 rounded px-3 py-1.5 text-sm text-stone-700 hover:bg-stone-100 aria-[current=page]:bg-stone-900 aria-[current=page]:text-white"
						>
							{tab.name}
							<span class="text-xs tabular-nums opacity-70">{tab.count}</span>
						</a>
					</li>
				{/each}
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			</ul>
		</nav>
	</header>

	<details class="rounded-lg border border-stone-200 bg-white p-4" bind:open={filtersOpen}>
		<summary class="cursor-pointer font-medium text-stone-900">
			{data.filtered ? b.filtersActive : b.filters}
		</summary>
		<form method="GET" class="mt-4 space-y-4" data-sveltekit-keepfocus data-sveltekit-noscroll>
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
									onchange={submitOnChange}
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
						<select name="sort" class={inputClass} onchange={submitOnChange}>
							{#each MY_SORTS as sort (sort)}
								<option value={sort} selected={data.query.sort === sort}>{b.sorts[sort]}</option>
							{/each}
						</select>
					</label>
				</div>
			{:else}
				<div class="grid gap-3 sm:grid-cols-2">
					<label class="flex flex-col gap-1">
						<span class="text-sm font-medium text-stone-700">{b.myStatus}</span>
						<select name="status" class={inputClass} onchange={submitOnChange}>
							<option value="">{b.anyStatus}</option>
							{#each CATALOG_STATUSES as status (status)}
								<option value={status} selected={data.query.myStatus === status}>
									{status === 'none' ? b.notInJournal : j.statuses[status]}
								</option>
							{/each}
						</select>
					</label>
					<label class="flex flex-col gap-1">
						<span class="text-sm font-medium text-stone-700">{b.sort}</span>
						<select name="sort" class={inputClass} onchange={submitOnChange}>
							{#each CATALOG_SORTS as sort (sort)}
								<option value={sort} selected={data.query.sort === sort}>
									{b.catalogSorts[sort]}
								</option>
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
					<a href={currentPath + data.links.clear} class="text-sm text-stone-700 underline">
						{b.clear}
					</a>
				{/if}
			</div>
		</form>
	</details>

	<div class="flex flex-wrap items-center justify-between gap-3">
		<p class="text-sm text-stone-500" role="status">{b.resultCount(count)}</p>
		<nav
			aria-label={b.viewLabel}
			class="inline-flex rounded-lg border border-stone-300 bg-white p-1"
		>
			<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved path plus a query string -->
			{#each views as item (item.value)}
				<a
					href={item.href}
					aria-current={data.query.view === item.value ? 'page' : undefined}
					class="rounded px-3 py-1.5 text-sm text-stone-700 hover:bg-stone-100 aria-[current=page]:bg-stone-900 aria-[current=page]:text-white"
				>
					{item.label}
				</a>
			{/each}
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		</nav>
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
						{#if allTab}<th class="px-3 py-2 font-medium">{b.columns.category}</th>{/if}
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
							{#if allTab}<td class="px-3 py-2 text-stone-600"
									>{categoryLabel(msg, item.work.categoryName)}</td
								>{/if}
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
						<span class="text-stone-500">{b.lastActivity}: {formatDay(item.lastActivity, msg)}</span
						>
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
						{#if allTab}<th class="px-3 py-2 font-medium">{b.columns.category}</th>{/if}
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
							{#if allTab}<td class="px-3 py-2 text-stone-600"
									>{categoryLabel(msg, work.categoryName)}</td
								>{/if}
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
