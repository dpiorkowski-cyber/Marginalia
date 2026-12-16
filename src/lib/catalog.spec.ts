import { describe, expect, it } from 'vitest';
import { categoryLabel, fieldLabel } from './catalog.ts';
import { en } from './i18n/en.ts';
import { pl } from './i18n/pl.ts';
import { SEED_CATEGORIES } from './server/db/seed.ts';

describe('categoryLabel', () => {
	it('translates every seeded category from its stored name', () => {
		for (const category of SEED_CATEGORIES) {
			const slug = category.slug as keyof typeof en.catalog.categories;
			expect(categoryLabel(pl, category.name)).toBe(pl.catalog.categories[slug]);
			expect(categoryLabel(en, category.name)).toBe(en.catalog.categories[slug]);
		}
		expect(categoryLabel(en, 'Książki')).toBe('Books');
	});

	it('shows an unknown name as stored', () => {
		expect(categoryLabel(en, 'Komiksy')).toBe('Komiksy');
	});
});

describe('fieldLabel', () => {
	it('translates seeded fields by key and keeps unknown ones', () => {
		for (const field of SEED_CATEGORIES.flatMap((c) => c.fieldSchema)) {
			const key = field.key as keyof typeof en.catalog.fields;
			expect(fieldLabel(en, field)).toBe(en.catalog.fields[key]);
			expect(fieldLabel(pl, field)).toBe(field.label);
		}
		expect(fieldLabel(en, { key: 'isbn', label: 'ISBN', type: 'text' })).toBe('ISBN');
	});
});
