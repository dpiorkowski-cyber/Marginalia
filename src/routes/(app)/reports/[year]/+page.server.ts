import { error } from '@sveltejs/kit';
import { todayIso } from '#lib/dates.ts';
import { pl } from '#lib/i18n/pl.ts';
import { parseReportYear, REPORT_YEAR_MIN, yearMonthOf } from '#lib/report-period.ts';
import { requireUser } from '#lib/server/auth/guards.ts';
import { getDb } from '#lib/server/db/index.ts';
import { getYearlyReport } from '#lib/server/repo/reports.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, params }) => {
	const user = requireUser(locals);
	const year = parseReportYear(params.year);
	if (year === null) error(404, pl.errors.notFound);

	const current = yearMonthOf(todayIso());
	return {
		year,
		report: getYearlyReport(getDb(), user.id, year),
		previous: year > REPORT_YEAR_MIN ? year - 1 : null,
		// No links into future years; months of the current year only up to now.
		next: year < current.year ? year + 1 : null,
		lastMonth: year < current.year ? 12 : year === current.year ? current.month : 0
	};
};
