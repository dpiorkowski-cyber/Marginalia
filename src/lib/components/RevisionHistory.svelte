<script lang="ts">
	import { page } from '$app/state';
	import { messages } from '#lib/i18n/index.ts';

	const msg = $derived(messages(page.data.locale));

	type Revision = {
		id: number;
		changedAt: string;
		userName: string;
		lines: Array<{ label: string; from: string; to: string }>;
	};

	let { revisions }: { revisions: Revision[] } = $props();

	const formatDate = (iso: string) =>
		new Date(iso).toLocaleString(msg.locale.intl, { dateStyle: 'medium', timeStyle: 'short' });
</script>

<details class="rounded-lg border border-stone-200 bg-white">
	<summary class="cursor-pointer px-4 py-3 text-sm font-medium text-stone-700">
		{msg.works.historyHeading(revisions.length)}
	</summary>
	<div class="border-t border-stone-200 px-4 py-3">
		{#if revisions.length === 0}
			<p class="text-sm text-stone-500">{msg.works.historyEmpty}</p>
		{:else}
			<ol class="space-y-4">
				{#each revisions as revision (revision.id)}
					<li class="text-sm">
						<p class="font-medium text-stone-800">
							{msg.works.historyEntry(revision.userName, formatDate(revision.changedAt))}
						</p>
						<ul class="mt-1 space-y-1 text-stone-700">
							{#each revision.lines as line, i (i)}
								<li class="break-words">
									<span class="text-stone-500">{line.label}:</span>
									<del class="text-stone-500">{line.from}</del>
									→ <ins class="no-underline">{line.to}</ins>
								</li>
							{/each}
						</ul>
					</li>
				{/each}
			</ol>
		{/if}
	</div>
</details>
