<script lang="ts">
	import { page } from '$app/state';
	// One-series bar chart (Chart.js, ADR-023) with the same numbers as a table. The table is
	// open until the chart is drawn, so without JavaScript (and for screen readers, which get
	// the table instead of the canvas) nothing is lost. Chart.js is loaded only in the browser.
	import { onMount, tick } from 'svelte';
	import { messages } from '#lib/i18n/index.ts';

	const msg = $derived(messages(page.data.locale));

	let {
		title,
		labels,
		values,
		labelHeader,
		valueHeader
	}: {
		title: string;
		labels: string[];
		values: number[];
		labelHeader: string;
		valueHeader: string;
	} = $props();

	// Validated with the dataviz palette checks against the white surface (contrast >= 3:1).
	const BAR_COLOR = '#b45309';
	const GRID_COLOR = '#e7e5e4';
	const TEXT_COLOR = '#57534e';

	let canvas: HTMLCanvasElement | undefined = $state();
	let drawn = $state(false);

	onMount(() => {
		let destroyed = false;
		let chart: { destroy(): void } | undefined;
		void (async () => {
			const { Chart, BarController, BarElement, CategoryScale, LinearScale, Tooltip } =
				await import('chart.js');
			if (destroyed) return;
			// Show the container first, so Chart.js measures its real size.
			drawn = true;
			await tick();
			if (destroyed || !canvas) return;
			Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip);
			chart = new Chart(canvas, {
				type: 'bar',
				data: {
					labels,
					datasets: [
						{
							label: valueHeader,
							data: values,
							backgroundColor: BAR_COLOR,
							borderRadius: { topLeft: 4, topRight: 4 },
							borderSkipped: 'bottom',
							maxBarThickness: 28
						}
					]
				},
				options: {
					responsive: true,
					maintainAspectRatio: false,
					animation: false,
					plugins: { legend: { display: false } },
					scales: {
						x: {
							grid: { display: false },
							// Short labels stay level and all visible, also at 360 px.
							ticks: { color: TEXT_COLOR, maxRotation: 0, autoSkip: false, font: { size: 11 } }
						},
						y: {
							beginAtZero: true,
							ticks: { precision: 0, color: TEXT_COLOR },
							grid: { color: GRID_COLOR },
							border: { display: false }
						}
					}
				}
			});
		})();
		return () => {
			destroyed = true;
			chart?.destroy();
		};
	});
</script>

<figure class="space-y-2 rounded-lg border border-stone-200 bg-white p-3">
	<figcaption class="font-medium text-stone-900">{title}</figcaption>
	<div class="relative h-56" class:hidden={!drawn}>
		<canvas bind:this={canvas} aria-hidden="true"></canvas>
	</div>
	<details open={!drawn} class="text-sm">
		<summary class="cursor-pointer text-stone-600">{msg.reports.chartData}</summary>
		<table class="mt-2 w-full text-left">
			<thead class="text-stone-500">
				<tr>
					<th scope="col" class="py-1 font-medium">{labelHeader}</th>
					<th scope="col" class="py-1 text-right font-medium">{valueHeader}</th>
				</tr>
			</thead>
			<tbody class="divide-y divide-stone-100">
				{#each labels as label, index (label)}
					<tr>
						<th scope="row" class="py-1 font-normal text-stone-700">{label}</th>
						<td class="py-1 text-right text-stone-900 tabular-nums">{values[index]}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</details>
</figure>
