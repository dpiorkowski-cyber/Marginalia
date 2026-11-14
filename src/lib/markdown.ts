import { Marked } from 'marked';
import sanitizeHtml from 'sanitize-html';

// Markdown rendering for journal entries. Server-only by convention: import it from
// `src/lib/server/**` and `+page.server.ts`/`+server.ts` files, never from components.
// Household members read each other's entries, so every `{@html}` must use this output.

const escapeHtml = (text: string) =>
	text
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');

const marked = new Marked({
	gfm: true,
	breaks: true,
	async: false,
	renderer: {
		// Raw HTML in Markdown is shown as text, not interpreted.
		html: ({ text }) => escapeHtml(text),
		// No images (no remote requests from entries); show the alt text instead.
		image: ({ text }) => escapeHtml(text)
	}
});

const SANITIZE_OPTIONS: sanitizeHtml.IOptions = {
	allowedTags: [
		'p',
		'br',
		'hr',
		'strong',
		'em',
		'del',
		'code',
		'pre',
		'blockquote',
		'ul',
		'ol',
		'li',
		'a',
		'h1',
		'h2',
		'h3',
		'h4',
		'h5',
		'h6',
		'table',
		'thead',
		'tbody',
		'tr',
		'th',
		'td'
	],
	allowedAttributes: { a: ['href', 'rel'], ol: ['start'], th: ['align'], td: ['align'] },
	allowedSchemes: ['http', 'https', 'mailto'],
	allowedSchemesAppliedToAttributes: ['href'],
	allowProtocolRelative: false,
	disallowedTagsMode: 'discard',
	transformTags: {
		a: (tagName, attribs) => ({
			tagName,
			attribs: { ...(attribs.href ? { href: attribs.href } : {}), rel: 'noopener noreferrer' }
		})
	}
};

/** Renders Markdown to sanitized HTML, safe for `{@html}`. */
export function renderMarkdown(markdown: string): string {
	const html = marked.parse(markdown) as string;
	return sanitizeHtml(html, SANITIZE_OPTIONS);
}
