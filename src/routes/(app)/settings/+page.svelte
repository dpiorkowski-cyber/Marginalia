<script lang="ts">
	import { page } from '$app/state';
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { messages } from '#lib/i18n/index.ts';
	import type { PageProps } from './$types';

	const msg = $derived(messages(page.data.locale));

	let { data, form }: PageProps = $props();

	const inputClass =
		'w-full rounded border border-stone-300 px-3 py-2 focus:border-stone-500 focus:outline-none';
	const buttonClass = 'rounded bg-stone-900 px-4 py-2 font-medium text-white hover:bg-stone-700';
</script>

<svelte:head>
	<title>{msg.settings.title} · {msg.app.name}</title>
</svelte:head>

{#snippet feedback(name: 'profile' | 'password')}
	{#if form?.form === name && 'message' in form}
		<p role="alert" class="rounded bg-red-50 px-3 py-2 text-sm text-red-800">{form.message}</p>
	{:else if form?.form === name && 'success' in form}
		<p role="status" class="rounded bg-green-50 px-3 py-2 text-sm text-green-800">
			{form.success}
		</p>
	{/if}
{/snippet}

<div class="max-w-lg space-y-8">
	<h1 class="text-2xl font-semibold text-stone-900">{msg.settings.title}</h1>

	{#if data.mustChangePassword}
		<p role="alert" class="rounded border border-amber-300 bg-amber-50 px-4 py-3 text-amber-900">
			{msg.settings.mustChangePassword}
		</p>
	{/if}

	<section class="space-y-4 rounded-lg border border-stone-200 bg-white p-6">
		<h2 class="text-lg font-medium text-stone-900">{msg.settings.profileHeading}</h2>
		{@render feedback('profile')}
		<form method="POST" action="?/profile" use:enhance class="space-y-4">
			<label class="block">
				<span class="mb-1 block text-sm text-stone-700">{msg.settings.displayName}</span>
				<input
					name="displayName"
					required
					maxlength="64"
					value={data.user.displayName}
					class={inputClass}
				/>
			</label>
			<button class={buttonClass}>{msg.settings.saveProfile}</button>
		</form>
	</section>

	<section class="space-y-4 rounded-lg border border-stone-200 bg-white p-6">
		<h2 class="text-lg font-medium text-stone-900">{msg.settings.passwordHeading}</h2>
		{@render feedback('password')}
		<form method="POST" action="?/password" use:enhance class="space-y-4">
			<!-- Lets password managers associate the new password with this account. -->
			<input type="hidden" name="username" autocomplete="username" value={data.user.username} />
			<label class="block">
				<span class="mb-1 block text-sm text-stone-700">{msg.settings.currentPassword}</span>
				<input
					name="currentPassword"
					type="password"
					autocomplete="current-password"
					required
					class={inputClass}
				/>
			</label>
			<label class="block">
				<span class="mb-1 block text-sm text-stone-700">{msg.settings.newPassword}</span>
				<input
					name="newPassword"
					type="password"
					autocomplete="new-password"
					minlength="10"
					required
					class={inputClass}
				/>
			</label>
			<label class="block">
				<span class="mb-1 block text-sm text-stone-700">{msg.settings.confirmPassword}</span>
				<input
					name="confirmPassword"
					type="password"
					autocomplete="new-password"
					minlength="10"
					required
					class={inputClass}
				/>
			</label>
			<button class={buttonClass}>{msg.settings.savePassword}</button>
		</form>
	</section>

	{#if !data.mustChangePassword}
		<section class="space-y-4 rounded-lg border border-stone-200 bg-white p-6">
			<h2 class="text-lg font-medium text-stone-900">{msg.settings.exportHeading}</h2>
			<p class="text-sm text-stone-600">{msg.settings.exportDescription}</p>
			<a href={resolve('/(app)/settings/export')} download class="inline-block {buttonClass}"
				>{msg.settings.exportDownload}</a
			>
		</section>
	{/if}
</div>
