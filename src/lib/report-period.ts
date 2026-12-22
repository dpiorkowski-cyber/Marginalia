// Report periods (SPEC 4.5): a calendar month or a calendar year. Day dates are `YYYY-MM-DD`
// text, so a period is a half-open text range [from, to) that compares correctly as strings.

export const REPORT_YEAR_MIN = 1900;
export const REPORT_YEAR_MAX = 2100;

export type Period = { from: string; to: string };
export type YearMonth = { year: number; month: number };

/** A four-digit year within the supported range, or null. */
export function parseReportYear(value: string): number | null {
	if (!/^\d{4}$/.test(value)) return null;
	const year = Number(value);
	return year >= REPORT_YEAR_MIN && year <= REPORT_YEAR_MAX ? year : null;
}

/** A two-digit month `01`-`12`, or null. */
export function parseReportMonth(value: string): number | null {
	return /^(0[1-9]|1[0-2])$/.test(value) ? Number(value) : null;
}

/** Route params `[year]/[month]` as a year-month, or null. */
export function parseYearMonth(year: string, month: string): YearMonth | null {
	const y = parseReportYear(year);
	const m = parseReportMonth(month);
	return y === null || m === null ? null : { year: y, month: m };
}

/** The year-month of a `YYYY-MM-DD` day. */
export function yearMonthOf(day: string): YearMonth {
	return { year: Number(day.slice(0, 4)), month: Number(day.slice(5, 7)) };
}

/** Negative, zero or positive, like a comparator. */
export function compareMonths(a: YearMonth, b: YearMonth): number {
	return a.year - b.year || a.month - b.month;
}

const pad = (month: number) => String(month).padStart(2, '0');

/** `YYYY-MM`. */
export function monthKey({ year, month }: YearMonth): string {
	return `${year}-${pad(month)}`;
}

/** The month `delta` months away (negative = earlier). */
export function shiftMonth({ year, month }: YearMonth, delta: number): YearMonth {
	const index = year * 12 + (month - 1) + delta;
	return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export function monthPeriod(ym: YearMonth): Period {
	return { from: `${monthKey(ym)}-01`, to: `${monthKey(shiftMonth(ym, 1))}-01` };
}

export function yearPeriod(year: number): Period {
	return { from: `${year}-01-01`, to: `${year + 1}-01-01` };
}

/** True when the year-month lies within the supported range. */
export function inReportRange({ year }: YearMonth): boolean {
	return year >= REPORT_YEAR_MIN && year <= REPORT_YEAR_MAX;
}
