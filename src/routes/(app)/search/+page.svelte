<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import EngagementSummary from '#lib/components/EngagementSummary.svelte';
	import TagInput from '#lib/components/TagInput.svelte';
	import { formatDay } from '#lib/dates.ts';
	import { categoryLabel } from '#lib/catalog.ts';
	import { messages } from '#lib/i18n/index.ts';
	import { ENGAGEMENT_STATUSES, RATING_MAX, RATING_MIN } from '#lib/journal.ts';
	import { submitOnChange } from '#lib/submit-on-change.ts';
	import type { PageProps } from './$types';

	const msg = $derived(messages(page.data.locale));

	let { data }: PageProps = $props();

	const s = $derived(msg.search);
	const j = $derived(msg.journal);
	const inputClass = 'w-full rounded border border-stone-300 bg-white px-2 py-1.5 text-sm';
	const searchHref = resolve('/(app)/search');
	const workHref = (id: number) => resolve('/(app)/works/[id]', { id: String(id) });
	const engagementHref = (id: number) => resolve('/(app)/engagements/[id]', { id: String(id) });
	const mine = $derived(data.query.scope === 'mine');
	const scopes = $derived([
		{ value: 'mine', label: s.scopeMine, href: searchHref + data.links.mine },
		{ value: 'all', label: s.scopeAll, href: searchHref + data.links.all }
	]);
	const byline = (work: { creator: string | null; year: number | null; categoryName: string }) =>
		[categoryLabel(msg, work.categoryName), work.creator, work.year]
			.filter((part) => part !== null && part !== '')
			.join(' · ');
</script>

<svelte:head>
	<title>{s.title} · {msg.app.name}</title>
</svelte:head>

<div class="max-w-4xl space-y-5">
	<header class="flex flex-wrap items-end justify-between gap-4">
		<h1 class="text-3xl font-semibold text-stone-900">{s.title}</h1>
		<nav
			aria-label={s.scopeLabel}
			class="inline-flex rounded-lg border border-stone-300 bg-white p-1"
		>
			<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved path plus a query string -->
			{#each scopes as item (item.value)}
				<a
					href={item.href}
					aria-current={data.query.scope === item.value ? 'page' : undefined}
					class="rounded px-3 py-1.5 text-sm text-stone-700 hover:bg-stone-100 aria-[current=page]:bg-stone-900 aria-[current=page]:text-white"
				>
					{item.label}
				</a>
			{/each}
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		</nav>
	</header>

	<form
		method="GET"
		class="space-y-4 rounded-lg border border-stone-200 bg-white p-4"
		data-sveltekit-keepfocus
		data-sveltekit-noscroll
	>
		{#if !mine}<input type="hidden" name="scope" value="all" />{/if}
		<label class="block space-y-1">
			<span class="text-sm font-medium text-stone-700">{s.text}</span>
			<input
				type="search"
				name="q"
				value={data.query.text}
				placeholder={s.textPlaceholder}
				maxlength="200"
				class="w-full rounded border border-stone-300 bg-white px-3 py-2"
			/>
			<span class="block text-xs text-stone-500">{s.textHint}</span>
		</label>
		<div class="grid items-start gap-3 sm:grid-cols-3">
			<label class="flex flex-col gap-1">
				<span class="text-sm font-medium text-stone-700">{s.category}</span>
				<select name="category" class={inputClass} onchange={submitOnChange}>
					<option value="">{s.anyCategory}</option>
					{#each data.categories as category (category.slug)}
						<option value={category.slug} selected={data.query.category === category.slug}>
							{categoryLabel(msg, category.name)}
						</option>
					{/each}
				</select>
			</label>
			<label class="flex flex-col gap-1">
				<span class="text-sm font-medium text-stone-700">{s.tags}</span>
				<TagInput name="tags" id="search-tags" value={data.query.tags.join(', ')} {inputClass} />
				<span class="text-xs text-stone-500">{s.tagsHint}</span>
			</label>
			<label class="flex flex-col gap-1">
				<span class="text-sm font-medium text-stone-700">{s.status}</span>
				<select name="status" class={inputClass} onchange={submitOnChange}>
					<option value="">{s.anyStatus}</option>
					{#each ENGAGEMENT_STATUSES as status (status)}
						<option value={status} selected={data.query.status === status}>
							{j.statuses[status]}
						</option>
					{/each}
				</select>
			</label>
		</div>
		{#if mine}
			<div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
				<label class="space-y-1">
					<span class="text-sm font-medium text-stone-700">{s.ratingFrom}</span>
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
					<span class="text-sm font-medium text-stone-700">{s.ratingTo}</span>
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
					<span class="text-sm font-medium text-stone-700">{s.dateFrom}</span>
					<input type="date" name="from" value={data.query.from ?? ''} class={inputClass} />
				</label>
				<label class="space-y-1">
					<span class="text-sm font-medium text-stone-700">{s.dateTo}</span>
					<input type="date" name="to" value={data.query.to ?? ''} class={inputClass} />
				</label>
			</div>
			<p class="text-xs text-stone-500">{s.datesHint}</p>
		{:else}
			<p class="text-xs text-stone-500">{s.scopeAllHint}</p>
		{/if}
		<div class="flex flex-wrap items-center gap-4">
			<button class="rounded bg-stone-900 px-4 py-2 text-sm text-white hover:bg-stone-700">
				{s.submit}
			</button>
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved path plus a query string -->
			<a href={searchHref + (mine ? '' : '?scope=all')} class="text-sm text-stone-700 underline">
				{s.clear}
			</a>
		</div>
	</form>

	{#if data.outcome === null}
		<p class="text-stone-500">{s.prompt}</p>
	{:else if data.outcome.results.length === 0}
		<p class="text-stone-500" role="status">{s.noResults}</p>
	{:else}
		<p class="text-sm text-stone-500" role="status">
			{s.resultCount(data.outcome.results.length)}
			{#if data.outcome.truncated}{s.truncated(data.limit)}{/if}
		</p>
		<ul class="space-y-3">
			{#each data.outcome.results as result (result.work.id)}
				<li class="space-y-2 rounded-lg border border-stone-200 bg-white p-4">
					<div>
						{#if result.work.hidden}
							<span class="font-medium break-words text-stone-900">{result.work.title}</span>
							<span class="text-sm text-stone-500">({s.hiddenWork})</span>
						{:else}
							<a
								href={workHref(result.work.id)}
								class="font-medium break-words text-stone-900 hover:underline"
							>
								{result.work.title}
							</a>
						{/if}
						<p class="text-sm text-stone-600">{byline(result.work)}</p>
					</div>
					{#if result.engagements.length === 0}
						<p class="text-sm text-stone-500">{s.notInJournal}</p>
					{:else}
						<ul class="space-y-1">
							{#each result.engagements as engagement (engagement.id)}
								<li class="flex flex-wrap items-center gap-x-3 gap-y-1">
									<EngagementSummary {engagement} />
									<a href={engagementHref(engagement.id)} class="text-sm text-stone-700 underline">
										{s.openEngagement}
									</a>
								</li>
							{/each}
						</ul>
					{/if}
					{#if result.notes.length > 0}
						<div class="space-y-1 border-t border-stone-100 pt-2">
							<p class="text-xs font-medium tracking-wide text-stone-500 uppercase">
								{s.notesHeading}
							</p>
							{#each result.notes as note (note.id)}
								<p class="text-sm break-words text-stone-700">
									<a href={engagementHref(note.engagementId)} class="mr-1 text-stone-500 underline">
										{formatDay(note.entryDate, msg)}
									</a>
									{#if note.snippet.cutStart}…{/if}{note.snippet
										.before}{#if note.snippet.match}<mark
											class="rounded bg-amber-100 px-0.5 text-stone-900">{note.snippet.match}</mark
										>{/if}{note.snippet.after}{#if note.snippet.cutEnd}…{/if}
								</p>
							{/each}
						</div>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</div>
