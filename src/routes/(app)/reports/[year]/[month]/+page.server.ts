import { error } from '@sveltejs/kit';
import { todayIso } from '#lib/dates.ts';
import { pl } from '#lib/i18n/pl.ts';
import {
	compareMonths,
	inReportRange,
	parseYearMonth,
	shiftMonth,
	yearMonthOf
} from '#lib/report-period.ts';
import { requireUser } from '#lib/server/auth/guards.ts';
import { getDb } from '#lib/server/db/index.ts';
import { getMonthlyReport } from '#lib/server/repo/reports.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, params }) => {
	const user = requireUser(locals);
	const ym = parseYearMonth(params.year, params.month);
	if (!ym) error(404, pl.errors.notFound);

	const previous = shiftMonth(ym, -1);
	const next = shiftMonth(ym, 1);
	return {
		ym,
		report: getMonthlyReport(getDb(), user.id, ym),
		previous: inReportRange(previous) ? previous : null,
		// No links into future months.
		next: inReportRange(next) && compareMonths(next, yearMonthOf(todayIso())) <= 0 ? next : null
	};
};
