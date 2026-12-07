import { redirect } from '@sveltejs/kit';
import { todayIso } from '#lib/dates.ts';
import { monthKey, yearMonthOf } from '#lib/report-period.ts';
import { requireUser } from '#lib/server/auth/guards.ts';
import type { PageServerLoad } from './$types';

/** "Raporty" opens the current month's report. */
export const load: PageServerLoad = ({ locals }) => {
	requireUser(locals);
	const [year, month] = monthKey(yearMonthOf(todayIso())).split('-');
	redirect(302, `/reports/${year}/${month}`);
};
