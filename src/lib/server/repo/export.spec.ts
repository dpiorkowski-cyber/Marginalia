import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../db/client.ts';
import { createTestDb } from '../testing/db.ts';
import { seedBasics } from '../testing/fixtures.ts';
import { createEngagement, updateEngagement } from './engagements.ts';
import { exportFileName, exportUserData } from './export.ts';
import { createEntry } from './journal.ts';
import { addTagsToWork } from './tags.ts';
import { createUser } from './users.ts';
import { createWork, setWorkHidden } from './works.ts';
import { pl } from '../../i18n/pl.ts';

describe('exportUserData', () => {
	let db: Db;
	let ala: { id: number };
	let bob: { id: number };

	const newWork = (categoryId: number, title: string, userId: number) =>
		createWork(db, userId, {
			categoryId,
			title,
			originalTitle: null,
			creator: 'Autor',
			year: 2020,
			description: null
		});

	beforeEach(() => {
		db = createTestDb();
		const basics = seedBasics(db);
		ala = basics.admin;
		bob = basics.user;
		const books = basics.category('books').id;
		const films = basics.category('films').id;

		// Ala: a completed book shared with the household, a private film on a hidden work.
		const book = newWork(books, 'Lalka', ala.id);
		addTagsToWork(db, book.id, ala.id, ['klasyka']);
		const e1 = createEngagement(
			db,
			ala.id,
			{ workId: book.id, status: 'in_progress' },
			'2026-11-01'
		);
		updateEngagement(
			db,
			ala.id,
			e1.id,
			{
				status: 'completed',
				rating: 9,
				startedOn: '2026-11-01',
				finishedOn: '2026-11-20',
				visibility: 'household'
			},
			['ulubione', 'do-powtórki']
		);
		createEntry(db, ala.id, e1.id, {
			entryDate: '2026-11-05',
			kind: 'thought',
			bodyMd: 'Wokulski **wielki**.',
			ratingSnapshot: null,
			visibility: 'household'
		});
		createEntry(db, ala.id, e1.id, {
			entryDate: '2026-11-02',
			kind: 'note',
			bodyMd: 'Prywatna notatka Ali.',
			ratingSnapshot: null,
			visibility: 'private'
		});
		const film = newWork(films, 'Rejs', ala.id);
		createEngagement(db, ala.id, { workId: film.id, status: 'planned' }, '2026-11-03');
		setWorkHidden(db, film.id, true);

		// Bob: his own engagement with the same book, shared with the household, and a tag that
		// has the same name as one of Ala's.
		const e3 = createEngagement(
			db,
			bob.id,
			{ workId: book.id, status: 'in_progress' },
			'2026-11-04'
		);
		updateEngagement(
			db,
			bob.id,
			e3.id,
			{
				status: 'in_progress',
				rating: null,
				startedOn: '2026-11-04',
				finishedOn: null,
				visibility: 'household'
			},
			['ulubione', 'tajne-boba']
		);
		createEntry(db, bob.id, e3.id, {
			entryDate: '2026-11-06',
			kind: 'note',
			bodyMd: 'Notatka Boba dla domowników.',
			ratingSnapshot: null,
			visibility: 'household'
		});
	});

	afterEach(() => {
		db.$client.close();
	});

	it('exports my engagements with work data, entries and personal tags', () => {
		const data = exportUserData(db, ala.id, new Date('2026-12-08T10:00:00Z'));
		expect(data).toMatchObject({
			format: 'marginalia-export',
			version: 1,
			generatedAt: '2026-12-08T10:00:00.000Z',
			user: { username: 'ala', displayName: 'Ala' },
			personalTags: ['do-powtórki', 'ulubione']
		});
		expect(data.engagements).toHaveLength(2);

		const [book, film] = data.engagements;
		expect(book).toMatchObject({
			status: 'completed',
			rating: 9,
			startedOn: '2026-11-01',
			finishedOn: '2026-11-20',
			visibility: 'household',
			personalTags: ['do-powtórki', 'ulubione'],
			work: {
				title: 'Lalka',
				creator: 'Autor',
				year: 2020,
				category: { slug: 'books' },
				tags: ['klasyka'],
				hidden: false
			}
		});
		// Entries in day order, private ones included: they are mine.
		expect(book.entries.map((e) => [e.entryDate, e.bodyMd])).toEqual([
			['2026-11-02', 'Prywatna notatka Ali.'],
			['2026-11-05', 'Wokulski **wielki**.']
		]);
		// A work hidden by the admin stays in my export.
		expect(film).toMatchObject({
			status: 'planned',
			work: { title: 'Rejs', hidden: true },
			personalTags: [],
			entries: []
		});
	});

	it('never contains other users’ data, even shared with the household', () => {
		const text = JSON.stringify(exportUserData(db, ala.id));
		expect(text).not.toContain('Boba');
		expect(text).not.toContain('tajne-boba');

		const data = exportUserData(db, bob.id);
		expect(data.user.username).toBe('bob');
		expect(data.personalTags).toEqual(['tajne-boba', 'ulubione']);
		expect(data.engagements).toHaveLength(1);
		expect(data.engagements[0].entries.map((e) => e.bodyMd)).toEqual([
			'Notatka Boba dla domowników.'
		]);
		const bobText = JSON.stringify(data);
		expect(bobText).not.toContain('Ali');
		expect(bobText).not.toContain('Wokulski');
		expect(bobText).not.toContain('do-powtórki');
		expect(bobText).not.toContain('Rejs');
	});

	it('works for a user with no data', () => {
		const cyryl = createUser(db, { username: 'cyryl', displayName: 'Cyryl', passwordHash: 'h' });
		const data = exportUserData(db, cyryl.id);
		expect(data.engagements).toEqual([]);
		expect(data.personalTags).toEqual([]);
	});
});

describe('exportFileName', () => {
	it('names the file after the user and the day in the household time zone', () => {
		expect(exportFileName(pl, 'ala', new Date('2026-12-31T23:30:00Z'))).toBe(
			'marginalia-eksport-ala-20270101.json'
		);
	});
});
