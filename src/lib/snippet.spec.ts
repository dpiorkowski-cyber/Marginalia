import { describe, expect, it } from 'vitest';
import { makeSnippet, markdownToPlain } from './snippet.ts';

describe('markdownToPlain', () => {
	it('drops formatting marks and link targets', () => {
		expect(markdownToPlain('> **Ważne:** _to_ [link](https://x.pl)\n\n- `kod`')).toBe(
			'Ważne: to link - kod'
		);
	});
});

describe('makeSnippet', () => {
	it('highlights the whole word that starts with a query word, ignoring Polish letters', () => {
		expect(makeSnippet('Widziałem żółwia na łące.', 'zolw')).toEqual({
			before: 'Widziałem ',
			match: 'żółwia',
			after: ' na łące.',
			cutStart: false,
			cutEnd: false
		});
		expect(makeSnippet('Na łące.', 'LAC').match).toBe('łące');
		expect(makeSnippet('Na łące.', 'laka').match).toBe('');
	});

	it('matches word starts only and picks the earliest match', () => {
		const snippet = makeSnippet('Pokot, potem kot i Kotka.', 'kot');
		expect(snippet.before).toBe('Pokot, potem ');
		expect(snippet.match).toBe('kot');
		expect(makeSnippet('Drugi kot, pierwszy pies.', 'pies kot').match).toBe('kot');
	});

	it('cuts long text around the match', () => {
		const text = `${'a '.repeat(100)}cel ${'b '.repeat(100)}`;
		const snippet = makeSnippet(text, 'cel', 10);
		expect(snippet.match).toBe('cel');
		expect(snippet.before).toHaveLength(10);
		expect(snippet.after).toHaveLength(10);
		expect(snippet).toMatchObject({ cutStart: true, cutEnd: true });
	});

	it('falls back to the beginning without a match', () => {
		expect(makeSnippet('Krótka notatka', 'xyz')).toEqual({
			before: '',
			match: '',
			after: 'Krótka notatka',
			cutStart: false,
			cutEnd: false
		});
		expect(makeSnippet('x'.repeat(300), 'y', 10)).toMatchObject({ cutEnd: true });
	});
});
