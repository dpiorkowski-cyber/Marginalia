import { describe, expect, it } from 'vitest';
import { renderMarkdown } from './markdown.ts';

const ALLOWED_TAGS = new Set(
	'p br hr strong em del code pre blockquote ul ol li a h1 h2 h3 h4 h5 h6 table thead tbody tr th td'.split(
		' '
	)
);
const ALLOWED_ATTRIBUTES = new Set(['href', 'rel', 'start', 'align']);

/**
 * Asserts that every real tag in the output (escaped text like `&lt;img&gt;` is harmless) is on
 * the allowlist, carries only allowed attributes and links only to http(s) or mailto.
 */
function expectSafe(html: string) {
	expect(html).not.toMatch(/<(script|iframe|img|svg|style|object|embed|form|input|meta|link)\b/i);
	for (const [, name, attrs] of html.matchAll(/<\/?([a-zA-Z0-9]+)([^>]*)>/g)) {
		expect(ALLOWED_TAGS.has(name!.toLowerCase()), `tag ${name}`).toBe(true);
		for (const [, attr, value] of attrs!.matchAll(/([^\s=/]+)(?:\s*=\s*"([^"]*)")?/g)) {
			expect(ALLOWED_ATTRIBUTES.has(attr!.toLowerCase()), `attribute ${attr}`).toBe(true);
			if (attr === 'href') expect(value).toMatch(/^(https?:\/\/|mailto:)/);
		}
	}
}

describe('renderMarkdown', () => {
	it('renders common Markdown', () => {
		const html = renderMarkdown('# Tytuł\n\n**gruby** i _kursywa_\n\n- jeden\n- dwa\n\n> cytat');
		expect(html).toContain('<h1>Tytuł</h1>');
		expect(html).toContain('<strong>gruby</strong>');
		expect(html).toContain('<em>kursywa</em>');
		expect(html).toContain('<li>jeden</li>');
		expect(html).toContain('<blockquote>');
	});

	it('keeps http(s) and mailto links with rel="noopener noreferrer"', () => {
		const html = renderMarkdown('[strona](https://example.com) i [mail](mailto:a@b.pl)');
		expect(html).toContain('<a href="https://example.com" rel="noopener noreferrer">strona</a>');
		expect(html).toContain('<a href="mailto:a@b.pl" rel="noopener noreferrer">mail</a>');
	});

	it('turns line breaks into <br> and escapes code', () => {
		expect(renderMarkdown('a\nb')).toContain('a<br />b');
		expect(renderMarkdown('`<b>x</b>`')).toContain('<code>&lt;b&gt;x&lt;/b&gt;</code>');
	});

	const payloads: Array<[string, string]> = [
		['script tag', '<script>alert(1)</script>'],
		['script inline', 'tekst <script>alert(1)</script> dalej'],
		['img onerror', '<img src=x onerror=alert(1)>'],
		['svg onload', '<svg onload=alert(1)>'],
		['iframe', '<iframe src="https://evil.example"></iframe>'],
		['javascript link in HTML', '<a href="javascript:alert(1)">x</a>'],
		['javascript link in Markdown', '[x](javascript:alert(1))'],
		['javascript link uppercase', '[x](JaVaScRiPt:alert(1))'],
		['javascript link with entity', '[x](jav&#x09;ascript:alert(1))'],
		['javascript link with encoded colon', '[x](javascript&colon;alert(1))'],
		['javascript link with tab', '[x](java\tscript:alert(1))'],
		['javascript autolink', '<javascript:alert(1)>'],
		['vbscript link', '[x](vbscript:msgbox(1))'],
		['data link', '[x](data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==)'],
		['reference link', '[x][r]\n\n[r]: javascript:alert(1)'],
		['image in Markdown', '![alt](https://evil.example/x.png)'],
		['image with onerror title', '![x](x" onerror="alert(1))'],
		['event handler attribute', '<p onclick="alert(1)">x</p>'],
		['style attribute', '<p style="background:url(javascript:alert(1))">x</p>'],
		['style tag', '<style>body{display:none}</style>'],
		['object tag', '<object data="x.swf"></object>'],
		['form tag', '<form action="https://evil.example"><input name=a></form>'],
		['nested obfuscation', '<scr<script>ipt>alert(1)</scr</script>ipt>'],
		['broken tag', '<img src="x" onerror="alert(1)"'],
		['html comment', '<!-- <script>alert(1)</script> -->'],
		['link with quotes breakout', '[x](https://a.pl" onmouseover="alert(1))'],
		['meta refresh', '<meta http-equiv="refresh" content="0;url=javascript:alert(1)">']
	];

	it.each(payloads)('neutralizes %s', (_name, payload) => {
		expectSafe(renderMarkdown(payload));
	});

	it('shows raw HTML as text instead of dropping the words', () => {
		expect(renderMarkdown('<b>x</b>')).toContain('&lt;b&gt;x&lt;/b&gt;');
	});

	it('shows the alt text of images', () => {
		expect(renderMarkdown('![okładka](https://example.com/a.png)')).toContain('okładka');
	});
});
