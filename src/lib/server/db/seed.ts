// `pnpm db:seed` - starter categories and genre tags. Safe to run repeatedly:
// categories are upserted by slug, existing tags are left alone.
import type { FieldDefinition } from '../../catalog.ts';
import { pl } from '../../i18n/pl.ts';
import { DEFAULT_DATABASE_PATH, openDatabase, type Db } from './client.ts';
import { categories, tags } from './schema.ts';

const c = pl.catalog.categories;
const f = pl.catalog.fields;

// Genre tags are shared data, not interface text: they stay Polish in every locale (ADR-027).
export const SEED_GENRE_TAGS = [
	'akcja',
	'przygodowa',
	'rpg',
	'strategia',
	'horror',
	'thriller',
	'kryminał',
	'fantasy',
	'sci-fi',
	'dramat',
	'komedia',
	'romans',
	'dokument',
	'historyczny',
	'reportaż',
	'poezja',
	'animacja',
	'indie'
] as const;

export const SEED_CATEGORIES: Array<{
	slug: string;
	name: string;
	icon: string;
	fieldSchema: FieldDefinition[];
}> = [
	{
		slug: 'games',
		name: c.games,
		icon: 'gamepad',
		fieldSchema: [
			{ key: 'platform', label: f.platform, type: 'text' },
			{ key: 'hours_played', label: f.hours_played, type: 'number' }
		]
	},
	{
		slug: 'films',
		name: c.films,
		icon: 'film',
		fieldSchema: [
			{ key: 'director', label: f.director, type: 'text' },
			{ key: 'runtime_min', label: f.runtime_min, type: 'number' }
		]
	},
	{
		slug: 'videos',
		name: c.videos,
		icon: 'video',
		fieldSchema: [
			{ key: 'url', label: f.url, type: 'url' },
			{ key: 'channel', label: f.channel, type: 'text' }
		]
	},
	{
		slug: 'books',
		name: c.books,
		icon: 'book',
		fieldSchema: [
			{ key: 'pages', label: f.pages, type: 'number' },
			{ key: 'publisher', label: f.publisher, type: 'text' }
		]
	},
	{
		slug: 'poems',
		name: c.poems,
		icon: 'feather',
		fieldSchema: [{ key: 'collection', label: f.collection, type: 'text' }]
	},
	{ slug: 'other', name: c.other, icon: 'shapes', fieldSchema: [] }
];

export function seedCatalog(db: Db): { categories: number; tags: number } {
	return db.transaction((tx) => {
		SEED_CATEGORIES.forEach((category, index) => {
			const values = { ...category, sortOrder: (index + 1) * 10 };
			tx.insert(categories)
				.values(values)
				.onConflictDoUpdate({ target: categories.slug, set: values })
				.run();
		});

		let insertedTags = 0;
		for (const name of SEED_GENRE_TAGS) {
			const result = tx
				.insert(tags)
				.values({ name, tagGroup: 'genre' })
				.onConflictDoNothing({ target: tags.name })
				.run();
			insertedTags += result.changes;
		}
		return { categories: SEED_CATEGORIES.length, tags: insertedTags };
	});
}

if (import.meta.main) {
	const path = process.env.DATABASE_PATH || DEFAULT_DATABASE_PATH;
	const db = openDatabase(path);
	try {
		const result = seedCatalog(db);
		console.log(
			`Seed: ${result.categories} categories upserted, ${result.tags} new tags (${path}).`
		);
	} finally {
		db.$client.close();
	}
}
