import { describe, expect, it } from 'vitest';
import {
	monthKey,
	monthPeriod,
	parseReportMonth,
	parseReportYear,
	shiftMonth,
	yearPeriod
} from './report-period.ts';

describe('report periods', () => {
	it('accepts only real years and months', () => {
		expect(parseReportYear('2026')).toBe(2026);
		for (const bad of ['26', '02026', '1899', '2101', 'abcd', '', '2026 ']) {
			expect(parseReportYear(bad)).toBeNull();
		}
		expect(parseReportMonth('03')).toBe(3);
		expect(parseReportMonth('12')).toBe(12);
		for (const bad of ['3', '00', '13', 'ma', '']) expect(parseReportMonth(bad)).toBeNull();
	});

	it('builds half-open day ranges, also across the year boundary', () => {
		expect(monthPeriod({ year: 2026, month: 3 })).toEqual({ from: '2026-03-01', to: '2026-04-01' });
		expect(monthPeriod({ year: 2026, month: 12 })).toEqual({
			from: '2026-12-01',
			to: '2027-01-01'
		});
		expect(yearPeriod(2026)).toEqual({ from: '2026-01-01', to: '2027-01-01' });
	});

	it('moves between months', () => {
		expect(monthKey(shiftMonth({ year: 2026, month: 1 }, -1))).toBe('2025-12');
		expect(monthKey(shiftMonth({ year: 2026, month: 12 }, 1))).toBe('2027-01');
		expect(monthKey(shiftMonth({ year: 2026, month: 3 }, -15))).toBe('2024-12');
	});
});
