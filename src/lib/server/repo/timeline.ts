import { sql } from 'drizzle-orm';
import type { EntryKind } from '../../journal.ts';
import { markdownToPlain } from '../../snippet.ts';
import type { Db } from '../db/client.ts';

// Timeline (SPEC 4.3): the viewer's own activity grouped by month. Only rows with
// user_id = viewer are read; nobody else's engagements or entries ever appear.

export const TIMELINE_MONTHS_PER_PAGE = 3;
export const EXCERPT_LENGTH = 200;

export type TimelineEventType = 'started' | 'completed' | 'dropped' | 'entry';

export type TimelineEvent = {
	day: string;
	type: TimelineEventType;
	engagementId: number;
	work: { id: number; title: string; categoryName: string; hidden: boolean };
	/** Only for type "entry". */
	entry: { id: number; kind: EntryKind; excerpt: string } | null;
};

export type TimelineMonth = { month: string; events: TimelineEvent[] };

export type TimelinePage = {
	months: TimelineMonth[];
	/** Value for `?before=` to load older months, or null when there are none. */
	olderBefore: string | null;
};

/** `YYYY-MM` with a real month, or null. */
export function parseMonth(value: string | null): string | null {
	return value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? value : null;
}

const events = (viewerId: number) => sql`
	select e.started_on as day, 'started' as type, e.id as engagement_id, null as entry_id
	from engagements e where e.user_id = ${viewerId} and e.started_on is not null
	union all
	select e.finished_on, e.status, e.id, null
	from engagements e
	where e.user_id = ${viewerId} and e.finished_on is not null
		and e.status in ('completed', 'dropped')
	union all
	select je.entry_date, 'entry', je.engagement_id, je.id
	from journal_entries je where je.user_id = ${viewerId}
`;

function excerpt(markdown: string): string {
	const text = markdownToPlain(markdown);
	const chars = Array.from(text);
	return chars.length > EXCERPT_LENGTH ? `${chars.slice(0, EXCERPT_LENGTH).join('')}…` : text;
}

/** Months with activity, newest first, strictly before `before` (YYYY-MM) when given. */
export function getTimelinePage(
	db: Db,
	viewerId: number,
	before: string | null = null,
	monthsPerPage = TIMELINE_MONTHS_PER_PAGE
): TimelinePage {
	const bound = before ? sql`where ev.day < ${`${before}-01`}` : sql``;
	const monthRows = db.all<{ month: string }>(sql`
		select distinct substr(ev.day, 1, 7) as month
		from (${events(viewerId)}) ev
		${bound}
		order by month desc
		limit ${monthsPerPage + 1}
	`);
	const months = monthRows.slice(0, monthsPerPage).map((row) => row.month);
	if (months.length === 0) return { months: [], olderBefore: null };

	const oldest = months[months.length - 1];
	const newest = months[0];
	const rows = db.all<{
		day: string;
		type: TimelineEventType;
		engagement_id: number;
		entry_id: number | null;
		work_id: number;
		title: string;
		deleted_at: string | null;
		category_name: string;
		kind: EntryKind | null;
		body_md: string | null;
	}>(sql`
		select ev.day, ev.type, ev.engagement_id, ev.entry_id,
			w.id as work_id, w.title, w.deleted_at, c.name as category_name,
			je.kind, je.body_md
		from (${events(viewerId)}) ev
		join engagements e on e.id = ev.engagement_id and e.user_id = ${viewerId}
		join works w on w.id = e.work_id
		join categories c on c.id = w.category_id
		left join journal_entries je on je.id = ev.entry_id and je.user_id = ${viewerId}
		where substr(ev.day, 1, 7) between ${oldest} and ${newest}
		order by ev.day desc,
			case ev.type when 'entry' then 1 when 'started' then 2 else 0 end,
			coalesce(ev.entry_id, 0) desc, ev.engagement_id desc
	`);

	const byMonth = new Map<string, TimelineEvent[]>(months.map((month) => [month, []]));
	for (const row of rows) {
		byMonth.get(row.day.slice(0, 7))?.push({
			day: row.day,
			type: row.type,
			engagementId: row.engagement_id,
			work: {
				id: row.work_id,
				title: row.title,
				categoryName: row.category_name,
				hidden: row.deleted_at !== null
			},
			entry:
				row.entry_id !== null && row.kind !== null && row.body_md !== null
					? { id: row.entry_id, kind: row.kind, excerpt: excerpt(row.body_md) }
					: null
		});
	}
	return {
		months: months.map((month) => ({ month, events: byMonth.get(month) ?? [] })),
		olderBefore: monthRows.length > monthsPerPage ? oldest : null
	};
}
