import { error } from '@sveltejs/kit';
import { messages } from '#lib/i18n/index.ts';
import { parseYearMonth } from '#lib/report-period.ts';
import { requireUser } from '#lib/server/auth/guards.ts';
import { getDb } from '#lib/server/db/index.ts';
import {
	markdownDownloadHeaders,
	monthlyReportMarkdown,
	reportFileName
} from '#lib/server/report-markdown.ts';
import { getMonthlyReport } from '#lib/server/repo/reports.ts';
import type { RequestHandler } from './$types';

/** The viewer's monthly report as a Markdown file. */
export const GET: RequestHandler = ({ locals, params }) => {
	const user = requireUser(locals);
	const ym = parseYearMonth(params.year, params.month);
	if (!ym) error(404);
	const markdown = monthlyReportMarkdown(
		ym,
		getMonthlyReport(getDb(), user.id, ym),
		messages(locals.locale)
	);
	return new Response(markdown, {
		headers: markdownDownloadHeaders(reportFileName(messages(locals.locale), ym.year, ym.month))
	});
};
