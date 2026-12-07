// Helpers for the FTS5 tables created in drizzle/0003_fts.sql (ADR-017).

// Letters that the unicode61 tokenizer (remove_diacritics 2) does not fold to a plain letter.
// The migration's triggers apply exactly this replacement (nested replace()) to indexed text,
// so it must stay in sync with drizzle/0003_fts.sql.
export const FTS_FOLDS: ReadonlyArray<readonly [string, string]> = [
	['ł', 'l'],
	['Ł', 'L'],
	['ø', 'o'],
	['Ø', 'O'],
	['đ', 'd'],
	['Đ', 'D'],
	['ß', 'ss']
];

const FOLD_MAP = new Map(FTS_FOLDS);
const FOLD_PATTERN = new RegExp(`[${FTS_FOLDS.map(([from]) => from).join('')}]`, 'g');

/** Replaces letters the FTS tokenizer cannot fold (see FTS_FOLDS). Everything else is left to it. */
export function foldForFts(value: string): string {
	return value.replace(FOLD_PATTERN, (ch) => FOLD_MAP.get(ch) ?? ch);
}

const MAX_TERMS = 16;

/** Words of the input as the tokenizer sees them: runs of letters, digits and combining marks. */
export function ftsTerms(input: string): string[] {
	return foldForFts(input.normalize('NFC'))
		.split(/[^\p{L}\p{N}\p{M}]+/u)
		.filter(Boolean)
		.slice(0, MAX_TERMS);
}

/**
 * Safe FTS5 MATCH expression from user input: every word quoted (so operators such as
 * NEAR, OR, -, *, ( lose their meaning), with a prefix `*`, joined by AND.
 * Returns null when the input has no searchable words; callers must then skip the query.
 * Pass `columns` to restrict matching to those FTS columns.
 */
export function toFtsQuery(input: string, options: { columns?: string[] } = {}): string | null {
	const terms = ftsTerms(input);
	if (terms.length === 0) return null;
	const expression = terms.map((term) => `"${term}"*`).join(' AND ');
	return withColumns(expression, options.columns);
}

/** Exact phrase (all words in order, no prefix), e.g. for duplicate candidates. */
export function toFtsPhrase(input: string, options: { columns?: string[] } = {}): string | null {
	const terms = ftsTerms(input);
	if (terms.length === 0) return null;
	return withColumns(`"${terms.join(' ')}"`, options.columns);
}

function withColumns(expression: string, columns?: string[]): string {
	if (!columns || columns.length === 0) return expression;
	for (const column of columns) {
		if (!/^[a-z_]+$/.test(column)) throw new Error(`Invalid FTS column: ${column}`);
	}
	return `{${columns.join(' ')}} : (${expression})`;
}
