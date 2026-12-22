import { foldText } from './text.ts';

// Fragment of a journal note around the first matched word. FTS tables are contentless
// (ADR-017), so SQLite's snippet() is unavailable; this mirrors its prefix matching in JS.
// The result is plain text parts, rendered as text (never as HTML).

export type Snippet = {
	before: string;
	match: string;
	after: string;
	/** Text was cut at the start / end. */
	cutStart: boolean;
	cutEnd: boolean;
};

/** Markdown source to readable plain text: link targets and formatting marks removed. */
export function markdownToPlain(markdown: string): string {
	return markdown
		.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
		.replace(/[*_`#>~|]/g, '')
		.replace(/\s+/g, ' ')
		.trim();
}

/** Plain-text beginning of a note, at most `length` characters, with "…" when cut. */
export function makeExcerpt(markdown: string, length: number): string {
	const chars = Array.from(markdownToPlain(markdown));
	return chars.length > length ? `${chars.slice(0, length).join('')}…` : chars.join('');
}

/**
 * Snippet of `markdown` around the earliest word that starts with one of the words of `query`
 * (case, diacritics and "ł" ignored). Without a match, the beginning of the text.
 */
export function makeSnippet(markdown: string, query: string, radius = 70): Snippet {
	const text = markdownToPlain(markdown);
	const chars = Array.from(text);

	// Folded copy with a map from each folded position back to the original character.
	let folded = '';
	const origin: number[] = [];
	chars.forEach((ch, i) => {
		const f = foldText(ch) || ' ';
		folded += f;
		for (let k = 0; k < f.length; k++) origin.push(i);
	});

	let best: { start: number; end: number } | null = null;
	for (const term of foldText(query).split(' ').filter(Boolean)) {
		let at = folded.indexOf(term);
		while (at !== -1 && at > 0 && folded[at - 1] !== ' ') at = folded.indexOf(term, at + 1);
		if (at === -1) continue;
		const start = origin[at];
		if (best === null || start < best.start) {
			// Highlight the whole word, not only the typed prefix.
			let end = origin[at + term.length - 1] + 1;
			while (end < chars.length && foldText(chars[end]) !== '') end++;
			best = { start, end };
		}
	}

	if (best === null) {
		const cutEnd = chars.length > radius * 2;
		return {
			before: '',
			match: '',
			after: chars.slice(0, radius * 2).join(''),
			cutStart: false,
			cutEnd
		};
	}
	const from = Math.max(0, best.start - radius);
	const to = Math.min(chars.length, best.end + radius);
	return {
		before: chars.slice(from, best.start).join(''),
		match: chars.slice(best.start, best.end).join(''),
		after: chars.slice(best.end, to).join(''),
		cutStart: from > 0,
		cutEnd: to < chars.length
	};
}
