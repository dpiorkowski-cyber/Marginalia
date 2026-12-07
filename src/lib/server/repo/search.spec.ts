import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { EngagementStatus, Visibility } from '../../journal.ts';
import { parseSearchQuery, type SearchQuery } from '../../search-query.ts';
import type { Db } from '../db/client.ts';
import { works } from '../db/schema.ts';
import { createTestDb } from '../testing/db.ts';
import { seedBasics } from '../testing/fixtures.ts';
import { createEngagement, updateEngagement } from './engagements.ts';
import { createEntry } from './journal.ts';
import { NOTES_PER_WORK, search } from './search.ts';
import { addTagsToWork } from './tags.ts';
import { createWork, setWorkHidden } from './works.ts';

const query = (overrides: Partial<SearchQuery> = {}): SearchQuery => ({
	...parseSearchQuery(new URLSearchParams()),
	...overrides
});

describe('search', () => {
	let db: Db;
	let ctx: ReturnType<typeof seedBasics>;
	let me: number;
	let other: number;

	const work = (slug: string, title: string, extra: { creator?: string; tags?: string[] } = {}) => {
		const id = createWork(db, ctx.admin.id, {
			categoryId: ctx.category(slug).id,
			title,
			originalTitle: null,
			creator: extra.creator ?? null,
			year: null,
			description: null
		}).id;
		if (extra.tags) addTagsToWork(db, id, ctx.admin.id, extra.tags);
		return id;
	};

	const engage = (
		userId: number,
		workId: number,
		fields: {
			status?: EngagementStatus;
			rating?: number | null;
			startedOn?: string | null;
			finishedOn?: string | null;
			visibility?: Visibility;
		} = {}
	) => {
		const id = createEngagement(
			db,
			userId,
			{ workId, status: fields.status ?? 'in_progress' },
			'2026-01-01'
		).id;
		updateEngagement(
			db,
			userId,
			id,
			{
				status: fields.status ?? 'in_progress',
				rating: fields.rating ?? null,
				startedOn: fields.startedOn ?? null,
				finishedOn: fields.finishedOn ?? null,
				visibility: fields.visibility ?? 'private'
			},
			[]
		);
		return id;
	};

	const note = (
		userId: number,
		engagementId: number,
		bodyMd: string,
		entryDate = '2026-01-10',
		visibility: Visibility = 'private'
	) =>
		createEntry(db, userId, engagementId, {
			entryDate,
			kind: 'note',
			bodyMd,
			ratingSnapshot: null,
			visibility
		})!.id;

	const titles = (q: Partial<SearchQuery>, viewer = me) =>
		search(db, viewer, query(q)).results.map((r) => r.work.title);

	beforeEach(() => {
		db = createTestDb();
		ctx = seedBasics(db);
		me = ctx.user.id;
		other = ctx.admin.id;
	});

	afterEach(() => {
		db.$client.close();
	});

	it('finds "Żółw" by "zolw" and by prefix, in my engagements by default', () => {
		const zolw = work('books', 'Żółw');
		work('books', 'Żółw w katalogu');
		engage(me, zolw);
		expect(titles({ text: 'zolw' })).toEqual(['Żółw']);
		expect(titles({ text: 'zo' })).toEqual(['Żółw']);
		expect(titles({ text: 'zolw', scope: 'all' }).sort()).toEqual(['Żółw', 'Żółw w katalogu']);
	});

	it('searches title, creator and my notes, returning a highlighted fragment', () => {
		const stalker = work('films', 'Stalker', { creator: 'Andriej Tarkowski' });
		const solaris = work('films', 'Solaris');
		engage(me, stalker);
		const s = engage(me, solaris);
		note(me, s, 'Długie ujęcia, piękna **muzyka** i ocean.');

		expect(titles({ text: 'tarkowski' })).toEqual(['Stalker']);
		const [result] = search(db, me, query({ text: 'muzy' })).results;
		expect(result.work.title).toBe('Solaris');
		expect(result.engagements.map((x) => x.id)).toEqual([s]);
		expect(result.notes).toHaveLength(1);
		expect(result.notes[0].snippet).toMatchObject({ match: 'muzyka', cutStart: false });
		expect(result.notes[0].snippet.before).toBe('Długie ujęcia, piękna ');
	});

	it('never matches or shows other people’s notes, private or household, in either scope', () => {
		const film = work('films', 'Neutralny tytuł');
		const theirs = engage(other, film, { visibility: 'household' });
		note(other, theirs, 'sekret prywatny');
		note(other, theirs, 'sekret domowy', '2026-01-11', 'household');
		const mine = engage(me, film);
		note(me, mine, 'moja notatka');

		for (const scope of ['mine', 'all'] as const) {
			expect(titles({ text: 'sekret', scope })).toEqual([]);
			const [result] = search(db, me, query({ text: 'neutralny', scope })).results;
			expect(result.notes).toEqual([]);
			expect(result.engagements.map((x) => x.id)).toEqual([mine]);
		}
		// The owner finds their own notes.
		expect(titles({ text: 'sekret' }, other)).toEqual(['Neutralny tytuł']);
	});

	it('matches notes per engagement and limits the fragments per work', () => {
		const book = work('books', 'Lalka');
		engage(me, book, { status: 'completed' });
		const second = engage(me, book);
		for (let i = 0; i < NOTES_PER_WORK + 2; i++) {
			note(me, second, `Wokulski ${i}`, `2026-02-0${i + 1}`);
		}
		const [result] = search(db, me, query({ text: 'wokulski' })).results;
		expect(result.engagements.map((x) => x.id)).toEqual([second]);
		expect(result.notes).toHaveLength(NOTES_PER_WORK);
		expect(result.notes[0].entryDate).toBe('2026-02-05');
	});

	it('does not fail on FTS syntax and treats input without words as no match', () => {
		engage(me, work('books', 'NEAR OR'));
		for (const text of ['"', 'a"b', '*', '-x', '(', 'NEAR(', 'OR', 'AND NOT', '{x}:', '^']) {
			expect(() => search(db, me, query({ text }))).not.toThrow();
		}
		expect(titles({ text: '*' })).toEqual([]);
		expect(titles({ text: 'near or' })).toEqual(['NEAR OR']);
	});

	it('filters by category, tags (AND), status and rating', () => {
		const shining = work('films', 'Lśnienie', { tags: ['horror', 'klasyka'] });
		const alien = work('films', 'Obcy', { tags: ['horror'] });
		const book = work('books', 'Lśnienie (powieść)', { tags: ['horror', 'klasyka'] });
		engage(me, shining, { status: 'completed', rating: 9, finishedOn: '2025-05-01' });
		engage(me, alien, { status: 'completed', rating: 6, finishedOn: '2025-06-01' });
		engage(me, book, { status: 'in_progress' });

		// Newest activity first: Obcy finished after Lśnienie; the book has no dates (created today).
		expect(titles({ category: 'films', tags: ['horror'], status: 'completed' })).toEqual([
			'Obcy',
			'Lśnienie'
		]);
		expect(titles({ tags: ['horror', 'klasyka'] })).toEqual(['Lśnienie (powieść)', 'Lśnienie']);
		expect(titles({ status: 'in_progress' })).toEqual(['Lśnienie (powieść)']);
		expect(titles({ ratingMin: 7 })).toEqual(['Lśnienie']);
		expect(titles({ ratingMax: 7 })).toEqual(['Obcy']);
		expect(titles({ category: 'nope' })).toEqual([]);
	});

	it('filters by date range: start, finish or one of my entries in range', () => {
		const started = work('books', 'A');
		const finished = work('books', 'B');
		const noted = work('books', 'C');
		const outside = work('books', 'D');
		engage(me, started, { startedOn: '2026-03-10' });
		engage(me, finished, {
			status: 'completed',
			startedOn: '2025-01-01',
			finishedOn: '2026-03-20'
		});
		note(me, engage(me, noted, { startedOn: '2024-01-01' }), 'x', '2026-03-15');
		note(me, engage(me, outside, { startedOn: '2024-01-01' }), 'x', '2026-04-15');
		// Someone else's entry in range does not count.
		note(other, engage(other, outside), 'y', '2026-03-15');

		// Order by latest activity: B (finished 03-20), C (entry 03-15), A (started 03-10), D (entry 04-15).
		expect(titles({ from: '2026-03-01', to: '2026-03-31' })).toEqual(['B', 'C', 'A']);
		expect(titles({ from: '2026-04-01' })).toEqual(['D']);
		expect(titles({ to: '2025-12-31' })).toEqual(['D', 'B', 'C']);
	});

	it('keeps my engagements to hidden works, but the catalog scope skips hidden works', () => {
		const hidden = work('books', 'Ukryta książka');
		engage(me, hidden);
		setWorkHidden(db, hidden, true);
		const [result] = search(db, me, query({ text: 'ukryta' })).results;
		expect(result.work.hidden).toBe(true);
		expect(titles({ text: 'ukryta', scope: 'all' })).toEqual([]);
	});

	it('shows my engagements for catalog results, and only mine', () => {
		const film = work('films', 'Wspólny');
		const mine = engage(me, film, { status: 'completed' });
		engage(other, film, { visibility: 'household' });
		const [result] = search(db, me, query({ text: 'wspolny', scope: 'all' })).results;
		expect(result.engagements.map((x) => x.id)).toEqual([mine]);
	});

	it('filters the catalog scope by my status only, ignoring rating and dates', () => {
		const film = work('films', 'Kino');
		work('films', 'Kino bez podejścia');
		engage(me, film, { status: 'planned', rating: 3 });
		engage(other, film, { status: 'completed', visibility: 'household' });

		expect(titles({ text: 'kino', scope: 'all', status: 'planned' })).toEqual(['Kino']);
		// Someone else's status does not count.
		expect(titles({ text: 'kino', scope: 'all', status: 'completed' })).toEqual([]);
		expect(
			titles({ text: 'kino', scope: 'all', ratingMin: 9, from: '2000-01-01', to: '2000-12-31' })
		).toHaveLength(2);
	});

	it('orders results newest first', () => {
		const old = work('books', 'Stara');
		const recent = work('books', 'Nowa');
		const middle = work('books', 'Środkowa');
		engage(me, old, { startedOn: '2024-01-01' });
		note(me, engage(me, recent, { startedOn: '2024-01-01' }), 'x', '2026-06-01');
		engage(me, middle, { status: 'completed', startedOn: '2025-01-01', finishedOn: '2025-02-01' });
		expect(titles({ category: 'books' })).toEqual(['Nowa', 'Środkowa', 'Stara']);

		// The catalog scope: by the date the work was added.
		const added = (id: number, at: string) =>
			db.update(works).set({ createdAt: at }).where(eq(works.id, id)).run();
		added(old, '2026-01-01T00:00:00.000Z');
		added(recent, '2026-03-01T00:00:00.000Z');
		added(middle, '2026-02-01T00:00:00.000Z');
		expect(titles({ category: 'books', scope: 'all' })).toEqual(['Nowa', 'Środkowa', 'Stara']);
	});
});
