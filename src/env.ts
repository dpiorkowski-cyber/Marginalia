import { defineEnvVars } from '@sveltejs/kit/env';

// Server-side environment variables, available via `$app/env/private`.
// HOST, PORT and ORIGIN are read directly by @sveltejs/adapter-node.
export const variables = defineEnvVars({
	DATABASE_PATH: {
		description: 'Path to the SQLite database file.',
		schema: (value) => value || './data/marginalia.db'
	},
	COOKIE_SECURE: {
		description:
			'Set the Secure flag on the session cookie. Only `false` disables it (dev over http).',
		schema: (value) => value?.trim().toLowerCase() !== 'false'
	}
});
