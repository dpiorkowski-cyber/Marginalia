import { describe, expect, it } from 'vitest';
import { formatDateTime, formatDay, todayIso } from './dates.ts';
import { en } from './i18n/en.ts';
import { pl } from './i18n/pl.ts';

describe('todayIso', () => {
	it('counts the day in Europe/Warsaw, not UTC', () => {
		// 23:30 UTC in winter is already 00:30 the next day in Warsaw.
		expect(todayIso(new Date('2026-11-13T23:30:00Z'))).toBe('2026-11-14');
		expect(todayIso(new Date('2026-11-13T22:59:00Z'))).toBe('2026-11-13');
		// Summer time: UTC+2.
		expect(todayIso(new Date('2026-07-01T22:30:00Z'))).toBe('2026-07-02');
	});
});

describe('formatDateTime', () => {
	it('shows the date and time in Europe/Warsaw, 24-hour clock', () => {
		expect(formatDateTime(new Date('2026-11-13T23:30:00Z'), pl)).toBe('14.11.2026, 00:30');
		expect(formatDateTime(new Date('2026-07-01T12:05:00Z'), pl)).toBe('01.07.2026, 14:05');
	});
});

describe('formatDay', () => {
	it('formats a day date the Polish way', () => {
		expect(formatDay('2026-11-03', pl)).toBe('03.11.2026');
		expect(formatDay('2026-11-03', en)).toBe('3 Nov 2026');
		expect(formatDay('2026-01-31', en)).toBe('31 Jan 2026');
	});
});
