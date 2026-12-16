<script lang="ts">
	import { page } from '$app/state';
	import { enhance } from '$app/forms';
	import { messages } from '#lib/i18n/index.ts';
	import type { PageProps } from './$types';

	const msg = $derived(messages(page.data.locale));

	let { data, form }: PageProps = $props();

	const t = $derived(msg.adminUsers);
	const inputClass =
		'w-full rounded border border-stone-300 px-3 py-2 focus:border-stone-500 focus:outline-none';
	const smallButton = 'rounded border border-stone-300 px-2 py-1 text-sm hover:bg-stone-100';
</script>

<svelte:head>
	<title>{t.title} · {msg.app.name}</title>
</svelte:head>

<div class="max-w-4xl space-y-8">
	<h1 class="text-2xl font-semibold text-stone-900">{t.title}</h1>

	{#if form && 'temporaryPassword' in form && form.temporaryPassword}
		<div role="status" class="space-y-2 rounded border border-amber-300 bg-amber-50 px-4 py-3">
			<p class="text-amber-900">{t.tempPasswordIntro(form.forUser)}</p>
			<p class="font-mono text-lg tracking-wider break-all text-stone-900 select-all">
				{form.temporaryPassword}
			</p>
			<p class="text-sm text-amber-900">{t.tempPasswordHint}</p>
		</div>
	{:else if form && 'notice' in form}
		<p role="status" class="rounded bg-green-50 px-3 py-2 text-green-800">{form.notice}</p>
	{:else if form && 'message' in form && !('action' in form)}
		<p role="alert" class="rounded bg-red-50 px-3 py-2 text-red-800">{form.message}</p>
	{/if}

	<section class="space-y-3">
		<h2 class="text-lg font-medium text-stone-900">{t.listHeading}</h2>
		<div class="overflow-x-auto rounded-lg border border-stone-200 bg-white">
			<table class="w-full text-left text-sm">
				<thead class="border-b border-stone-200 bg-stone-50 text-stone-600">
					<tr>
						<th class="px-4 py-2 font-medium">{t.colUsername}</th>
						<th class="px-4 py-2 font-medium">{t.colDisplayName}</th>
						<th class="px-4 py-2 font-medium">{t.colRole}</th>
						<th class="px-4 py-2 font-medium">{t.colStatus}</th>
						<th class="px-4 py-2 font-medium">{t.colActions}</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-stone-100">
					{#each data.users as u (u.id)}
						<tr>
							<td class="px-4 py-2 font-mono">{u.username}</td>
							<td class="px-4 py-2">
								{u.displayName}
								{#if u.isSelf}<span class="text-stone-500">{t.you}</span>{/if}
							</td>
							<td class="px-4 py-2">{u.role === 'admin' ? t.roleAdmin : t.roleUser}</td>
							<td class="px-4 py-2">
								{#if u.disabled}
									<span class="text-red-700">{t.statusDisabled}</span>
								{:else if u.mustChangePassword}
									<span class="text-amber-700">{t.statusMustChange}</span>
								{:else}
									<span class="text-green-700">{t.statusActive}</span>
								{/if}
							</td>
							<td class="px-4 py-2">
								{#if !u.isSelf}
									<div class="flex flex-wrap gap-2">
										<form method="POST" action="?/reset" use:enhance>
											<input type="hidden" name="userId" value={u.id} />
											<button class={smallButton}>{t.resetPassword}</button>
										</form>
										<form method="POST" action={u.disabled ? '?/enable' : '?/disable'} use:enhance>
											<input type="hidden" name="userId" value={u.id} />
											<button class={smallButton}>{u.disabled ? t.enable : t.disable}</button>
										</form>
									</div>
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</section>

	<section class="max-w-lg space-y-4 rounded-lg border border-stone-200 bg-white p-6">
		<h2 class="text-lg font-medium text-stone-900">{t.addHeading}</h2>
		{#if form && 'action' in form && form.action === 'create' && 'message' in form}
			<p role="alert" class="rounded bg-red-50 px-3 py-2 text-sm text-red-800">{form.message}</p>
		{/if}
		<form method="POST" action="?/create" use:enhance class="space-y-4">
			<label class="block">
				<span class="mb-1 block text-sm text-stone-700">{t.username}</span>
				<input
					name="username"
					required
					autocapitalize="none"
					spellcheck="false"
					autocomplete="off"
					value={form && 'username' in form ? form.username : ''}
					class={inputClass}
				/>
			</label>
			<label class="block">
				<span class="mb-1 block text-sm text-stone-700">{t.displayName}</span>
				<input
					name="displayName"
					required
					maxlength="64"
					autocomplete="off"
					value={form && 'displayName' in form ? form.displayName : ''}
					class={inputClass}
				/>
			</label>
			<button class="rounded bg-stone-900 px-4 py-2 font-medium text-white hover:bg-stone-700">
				{t.add}
			</button>
		</form>
	</section>
</div>
