import { error } from '@sveltejs/kit';
import { pl } from '#lib/i18n/pl.ts';
import { parseReportYear } from '#lib/report-period.ts';
import { requireUser } from '#lib/server/auth/guards.ts';
import { getDb } from '#lib/server/db/index.ts';
import {
	markdownDownloadHeaders,
	reportFileName,
	yearlyReportMarkdown
} from '#lib/server/report-markdown.ts';
import { getYearlyReport } from '#lib/server/repo/reports.ts';
import type { RequestHandler } from './$types';

/** The viewer's yearly report as a Markdown file. */
export const GET: RequestHandler = ({ locals, params }) => {
	const user = requireUser(locals);
	const year = parseReportYear(params.year);
	if (year === null) error(404, pl.errors.notFound);
	return new Response(yearlyReportMarkdown(getYearlyReport(getDb(), user.id, year)), {
		headers: markdownDownloadHeaders(reportFileName(year))
	});
};
