/** @type {import("prettier").Config} */
const config = {
	useTabs: true,
	singleQuote: true,
	trailingComma: 'none',
	printWidth: 100,
	endOfLine: 'lf',
	plugins: ['prettier-plugin-svelte', 'prettier-plugin-tailwindcss'],
	overrides: [
		{ files: '*.svelte', options: { parser: 'svelte' } },
		// Match .editorconfig: JSON and YAML are indented with spaces.
		{ files: ['*.json', '*.yml', '*.yaml'], options: { useTabs: false } }
	],
	tailwindStylesheet: './src/routes/layout.css'
};

export default config;
