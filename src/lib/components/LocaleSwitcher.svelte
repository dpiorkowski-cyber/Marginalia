<script lang="ts">
	import { page } from '$app/state';
	import { LOCALES, messages } from '#lib/i18n/index.ts';

	// Plain form POST (no `enhance`): the whole page reloads in the new language, also without JS.
	const t = $derived(messages(page.data.locale));
	const back = $derived(page.url.pathname + page.url.search);
</script>

<form method="POST" action="/locale" class="flex items-center gap-1 text-sm">
	<input type="hidden" name="redirectTo" value={back} />
	<span class="sr-only">{t.locale.label}</span>
	{#each LOCALES as locale, index (locale)}
		{#if index > 0}<span aria-hidden="true" class="text-stone-400">/</span>{/if}
		<button
			name="locale"
			value={locale}
			lang={locale}
			title={t.locale.names[locale]}
			aria-pressed={page.data.locale === locale}
			class="rounded px-1.5 py-0.5 text-stone-600 hover:bg-stone-100 hover:text-stone-900 aria-pressed:bg-stone-900 aria-pressed:text-white"
		>
			{t.locale.short[locale]}
		</button>
	{/each}
</form>
