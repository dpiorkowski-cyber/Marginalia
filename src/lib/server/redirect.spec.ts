import { describe, expect, it } from 'vitest';
import { safeRedirectTarget } from './redirect.ts';

describe('safeRedirectTarget', () => {
	it('keeps same-origin paths', () => {
		expect(safeRedirectTarget('/settings?tab=1')).toBe('/settings?tab=1');
	});

	it.each([null, '', 'https://evil.example', '//evil.example', '/\\evil.example', 'settings'])(
		'falls back for %j',
		(value) => {
			expect(safeRedirectTarget(value)).toBe('/');
		}
	);
});
