import { describe, expect, it } from 'vitest';
import { pl } from '../i18n/pl.ts';
import type { Category } from './db/schema.ts';
import { describeChanges } from './revision-display.ts';

const categories: Category[] = [
	{
		id: 1,
		slug: 'books',
		name: 'Książki',
		icon: 'book',
		sortOrder: 10,
		fieldSchema: [{ key: 'pages', label: 'Liczba stron', type: 'number' }]
	},
	{ id: 2, slug: 'films', name: 'Filmy', icon: 'film', sortOrder: 20, fieldSchema: [] }
];

describe('describeChanges', () => {
	it('labels core and category fields and formats values', () => {
		expect(
			describeChanges(
				{
					categoryId: { from: 1, to: 2 },
					title: { from: 'A', to: 'B' },
					'extra.pages': { from: 1200, to: null },
					'extra.unknown': { from: 'x', to: 'y' }
				},
				categories,
				pl
			)
		).toEqual([
			{ label: 'Kategoria', from: 'Książki', to: 'Filmy' },
			{ label: 'Tytuł', from: 'A', to: 'B' },
			{ label: 'Liczba stron', from: '1200', to: '(puste)' },
			{ label: 'extra.unknown', from: 'x', to: 'y' }
		]);
	});
});
