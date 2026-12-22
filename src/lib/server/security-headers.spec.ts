import { describe, expect, it } from 'vitest';
import { CSP_DIRECTIVES, applySecurityHeaders } from './security-headers.ts';

describe('security headers', () => {
	it('sets nosniff, referrer policy and frame protection', () => {
		const headers = new Headers();
		applySecurityHeaders(headers);
		expect(headers.get('x-content-type-options')).toBe('nosniff');
		expect(headers.get('referrer-policy')).toBe('same-origin');
		expect(headers.get('x-frame-options')).toBe('DENY');
	});

	it('does not override headers set by a route', () => {
		const headers = new Headers({ 'Referrer-Policy': 'no-referrer' });
		applySecurityHeaders(headers);
		expect(headers.get('referrer-policy')).toBe('no-referrer');
	});

	it('CSP allows no inline or third-party scripts and no framing', () => {
		expect(CSP_DIRECTIVES['script-src']).toEqual(['self']);
		expect(CSP_DIRECTIVES['default-src']).toEqual(['self']);
		expect(CSP_DIRECTIVES['object-src']).toEqual(['none']);
		expect(CSP_DIRECTIVES['frame-ancestors']).toEqual(['none']);
		expect(Object.values(CSP_DIRECTIVES).flat()).not.toContain('unsafe-inline');
	});
});
