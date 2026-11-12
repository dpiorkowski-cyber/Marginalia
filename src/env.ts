import { defineEnvVars } from '@sveltejs/kit/env';

// Server-side environment variables, available via `$app/env/private`.
// HOST, PORT and ORIGIN are read directly by @sveltejs/adapter-node.
export const variables = defineEnvVars({
	DATABASE_PATH: {
		description: 'Path to the SQLite database file.',
		schema: (value) => value || './data/marginalia.db'
	}
});
