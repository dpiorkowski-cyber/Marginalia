import type { EngagementStatus, Visibility } from '../../journal.ts';
import type { Db } from '../db/client.ts';
import { createEngagement, updateEngagement } from '../repo/engagements.ts';
import { createEntry } from '../repo/journal.ts';
import { addTagsToWork } from '../repo/tags.ts';
import { createWork, setWorkHidden } from '../repo/works.ts';
import { seedBasics } from './fixtures.ts';

// Report fixture (ADR-022): bob's activity around March 2026 with month and year boundaries,
// plus ala's household-visible activity in the same month, which must never count for bob.
//
// bob (me):
//   Lalka   books  started 2026-02-25, completed 2026-03-02, rating 8, tags klasyka / do powtórki
//   Żółw    books  completed 2026-03-31 (last day), rating 9, tag klasyka
//   Obcy    films  completed 2026-03-15, no rating, tag horror
//   Diuna   books  started 2026-03-01, dropped 2026-03-10, personal tag do powtórki
//   Hades   games  in progress since 2026-03-20; entries 03-21 (longest) and 03-22
//   Ukryty  films  completed 2026-04-01 (next month), rating 10, hidden work, entry 04-01
//   Solaris books  completed 2025-12-31 (previous year), rating 7; entry 2026-02-28
//   entries in March: Lalka 03-05, Hades 03-21, Hades 03-22
// ala (other): completed Obcy 2026-03-15 rating 10, household, a very long household entry,
//   personal tag "tajny tag", shared tag "anime" on her own work.

export const LONG_NOTE = 'Bardzo długa notatka o grze. '.repeat(20);

export function seedReportFixture(db: Db) {
	const ctx = seedBasics(db);
	const me = ctx.user.id;
	const other = ctx.admin.id;

	const work = (slug: string, title: string, tags: string[] = []) => {
		const id = createWork(db, other, {
			categoryId: ctx.category(slug).id,
			title,
			originalTitle: null,
			creator: null,
			year: null,
			description: null
		}).id;
		addTagsToWork(db, id, other, tags);
		return id;
	};

	const engage = (
		userId: number,
		workId: number,
		fields: {
			status: EngagementStatus;
			rating?: number | null;
			startedOn?: string | null;
			finishedOn?: string | null;
			visibility?: Visibility;
		},
		personalTags: string[] = []
	) => {
		const id = createEngagement(db, userId, { workId, status: fields.status }, '2026-01-01').id;
		updateEngagement(
			db,
			userId,
			id,
			{
				status: fields.status,
				rating: fields.rating ?? null,
				startedOn: fields.startedOn ?? null,
				finishedOn: fields.finishedOn ?? null,
				visibility: fields.visibility ?? 'private'
			},
			personalTags
		);
		return id;
	};

	const note = (userId: number, engagementId: number, entryDate: string, bodyMd: string) =>
		createEntry(db, userId, engagementId, {
			entryDate,
			kind: 'note',
			bodyMd,
			ratingSnapshot: null,
			visibility: 'household'
		})!.id;

	const works = {
		lalka: work('books', 'Lalka', ['klasyka']),
		zolw: work('books', 'Żółw', ['klasyka']),
		obcy: work('films', 'Obcy', ['horror']),
		diuna: work('books', 'Diuna'),
		hades: work('games', 'Hades'),
		ukryty: work('films', 'Ukryty'),
		solaris: work('books', 'Solaris'),
		anime: work('videos', 'Anime', ['anime'])
	};
	const mine = {
		lalka: engage(
			me,
			works.lalka,
			{ status: 'completed', rating: 8, startedOn: '2026-02-25', finishedOn: '2026-03-02' },
			['do powtórki']
		),
		zolw: engage(me, works.zolw, { status: 'completed', rating: 9, finishedOn: '2026-03-31' }),
		obcy: engage(me, works.obcy, { status: 'completed', finishedOn: '2026-03-15' }),
		diuna: engage(
			me,
			works.diuna,
			{ status: 'dropped', startedOn: '2026-03-01', finishedOn: '2026-03-10' },
			['do powtórki']
		),
		hades: engage(me, works.hades, { status: 'in_progress', startedOn: '2026-03-20' }),
		ukryty: engage(me, works.ukryty, {
			status: 'completed',
			rating: 10,
			finishedOn: '2026-04-01'
		}),
		solaris: engage(me, works.solaris, {
			status: 'completed',
			rating: 7,
			finishedOn: '2025-12-31'
		})
	};
	setWorkHidden(db, works.ukryty, true);
	const entries = {
		lalka: note(me, mine.lalka, '2026-03-05', 'Krótko.'),
		hadesLong: note(
			me,
			mine.hades,
			'2026-03-21',
			`**Długi** wpis o grze Hades. ${'Walka. '.repeat(30)}`
		),
		hades: note(me, mine.hades, '2026-03-22', 'Dalej gram.'),
		ukryty: note(me, mine.ukryty, '2026-04-01', 'Kwiecień.'),
		solaris: note(me, mine.solaris, '2026-02-28', 'Luty.')
	};

	const theirs = {
		obcy: engage(
			other,
			works.obcy,
			{ status: 'completed', rating: 10, finishedOn: '2026-03-15', visibility: 'household' },
			['tajny tag']
		),
		anime: engage(other, works.anime, {
			status: 'completed',
			rating: 6,
			finishedOn: '2026-03-20',
			visibility: 'household'
		})
	};
	note(other, theirs.obcy, '2026-03-16', LONG_NOTE);

	return { ctx, me, other, works, mine, entries, theirs };
}
