import { describe, expect, it, vi } from 'vitest';
import { clientAddress, UNKNOWN_CLIENT_ADDRESS } from './client-address.ts';

describe('clientAddress', () => {
	it('returns the address from getClientAddress', () => {
		expect(clientAddress(() => ' 100.64.0.7 ')).toBe('100.64.0.7');
	});

	it('falls back to a shared value when the address header is missing or empty', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const missing = () => {
			throw new Error('Address header was specified with ADDRESS_HEADER=x-forwarded-for');
		};
		expect(clientAddress(missing)).toBe(UNKNOWN_CLIENT_ADDRESS);
		expect(clientAddress(() => '')).toBe(UNKNOWN_CLIENT_ADDRESS);
		warn.mockRestore();
	});
});
