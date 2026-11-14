import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../db/client.ts';
import { createTestDb } from '../testing/db.ts';
import { seedBasics } from '../testing/fixtures.ts';
import {
	createEngagement,
	listHouseholdEngagementsForWork,
	updateEngagement
} from './engagements.ts';
import { createEntry, listHouseholdEntriesForWork, type EntryInput } from './journal.ts';
import { setEngagementTags } from './personal-tags.ts';
import { createWork } from './works.ts';

// Visibility rules from DATA_MODEL.md, checked with two users: A (ala) writes, B (bob) reads.

const TODAY = '2026-11-14';
const entry = (bodyMd: string, visibility: EntryInput['visibility']): EntryInput => ({
	entryDate: TODAY,
	kind: 'thought',
	bodyMd,
	ratingSnapshot: null,
	visibility
});

describe('household visibility', () => {
	let db: Db;
	let a: number;
	let b: number;
	let workId: number;

	const engagementOfA = (visibility: 'private' | 'household') => {
		const e = createEngagement(db, a, { workId, status: 'in_progress' }, TODAY);
		updateEngagement(
			db,
			a,
			e.id,
			{ status: 'completed', rating: 7, startedOn: TODAY, finishedOn: TODAY, visibility },
			['sekretny tag']
		);
		return e.id;
	};

	beforeEach(() => {
		db = createTestDb();
		const ctx = seedBasics(db);
		a = ctx.admin.id;
		b = ctx.user.id;
		workId = createWork(db, a, {
			categoryId: ctx.category('games').id,
			title: 'Outer Wilds',
			originalTitle: null,
			creator: null,
			year: 2019,
			description: null
		}).id;
	});

	afterEach(() => {
		db.$client.close();
	});

	it('hides A’s private engagement and all its entries from B', () => {
		const e = engagementOfA('private');
		createEntry(db, a, e, entry('prywatny', 'private'));
		createEntry(db, a, e, entry('domowy w prywatnym podejściu', 'household'));
		expect(listHouseholdEngagementsForWork(db, b, workId)).toEqual([]);
		expect(listHouseholdEntriesForWork(db, b, workId)).toEqual([]);
	});

	it('shows A’s household engagement and only its household entries to B', () => {
		const e = engagementOfA('household');
		createEntry(db, a, e, entry('prywatny', 'private'));
		createEntry(db, a, e, entry('dla domowników', 'household'));

		const engagements = listHouseholdEngagementsForWork(db, b, workId);
		expect(engagements).toEqual([
			{
				id: e,
				status: 'completed',
				rating: 7,
				startedOn: TODAY,
				finishedOn: TODAY,
				visibility: 'household',
				userName: 'Ala'
			}
		]);
		expect(Object.keys(engagements[0]!)).not.toContain('tags');
		expect(listHouseholdEntriesForWork(db, b, workId).map((x) => x.bodyMd)).toEqual([
			'dla domowników'
		]);
	});

	it('does not show the viewer’s own data as household data', () => {
		const e = engagementOfA('household');
		createEntry(db, a, e, entry('moje', 'household'));
		expect(listHouseholdEngagementsForWork(db, a, workId)).toEqual([]);
		expect(listHouseholdEntriesForWork(db, a, workId)).toEqual([]);
	});

	it('hides entries again when A makes the engagement private', () => {
		const e = engagementOfA('household');
		createEntry(db, a, e, entry('dla domowników', 'household'));
		updateEngagement(
			db,
			a,
			e,
			{
				status: 'completed',
				rating: 7,
				startedOn: TODAY,
				finishedOn: TODAY,
				visibility: 'private'
			},
			[]
		);
		expect(listHouseholdEngagementsForWork(db, b, workId)).toEqual([]);
		expect(listHouseholdEntriesForWork(db, b, workId)).toEqual([]);
	});

	it('shows only entries about the requested work', () => {
		const e = engagementOfA('household');
		createEntry(db, a, e, entry('o tym dziele', 'household'));
		const otherWork = createWork(db, a, {
			categoryId: 1,
			title: 'Inne',
			originalTitle: null,
			creator: null,
			year: null,
			description: null
		}).id;
		expect(listHouseholdEntriesForWork(db, b, otherWork)).toEqual([]);
		expect(listHouseholdEngagementsForWork(db, b, otherWork)).toEqual([]);
	});

	it('never exposes personal tags of others', () => {
		const e = engagementOfA('household');
		setEngagementTags(db, a, e, ['tylko moje']);
		const shown = JSON.stringify(listHouseholdEngagementsForWork(db, b, workId));
		expect(shown).not.toContain('tylko moje');
		expect(shown).not.toContain('sekretny tag');
	});
});
