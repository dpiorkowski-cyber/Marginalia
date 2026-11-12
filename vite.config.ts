import { defineConfig } from 'vitest/config';
import tailwindcss from '@tailwindcss/vite';
import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { CSP_DIRECTIVES } from './src/lib/server/security-headers.ts';

export default defineConfig({
	plugins: [
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter(),
			// SvelteKit adds nonces to its own inline scripts (and relaxes styles for HMR in dev).
			csp: {
				mode: 'auto',
				directives: Object.fromEntries(
					Object.entries(CSP_DIRECTIVES).map(([key, values]) => [key, [...values]])
				)
			}
		})
	],
	// Port 5173 is taken by another app on the dev machine; fail instead of silently picking another port.
	server: { port: 7227, strictPort: true },
	preview: { port: 7227, strictPort: true },
	test: {
		expect: { requireAssertions: true },
		projects: [
			{
				extends: './vite.config.ts',
				test: {
					name: 'server',
					environment: 'node',
					include: ['src/**/*.{test,spec}.{js,ts}'],
					exclude: ['src/**/*.svelte.{test,spec}.{js,ts}']
				}
			}
		]
	}
});
