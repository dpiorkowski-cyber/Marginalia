import { sql } from 'drizzle-orm';
import {
	check,
	index,
	integer,
	primaryKey,
	sqliteTable,
	text,
	uniqueIndex
} from 'drizzle-orm/sqlite-core';
import { TAG_GROUPS, type FieldDefinition, type WorkExtra } from '../../catalog.ts';
import { ENGAGEMENT_STATUSES, ENTRY_KINDS, VISIBILITIES } from '../../journal.ts';

// Timestamps are ISO 8601 UTC strings (see DATA_MODEL.md).
const nowIso = sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`;

export const USER_ROLES = ['admin', 'user'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const users = sqliteTable(
	'users',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		username: text('username').notNull().unique(),
		displayName: text('display_name').notNull(),
		passwordHash: text('password_hash').notNull(),
		role: text('role', { enum: USER_ROLES }).notNull().default('user'),
		mustChangePassword: integer('must_change_password', { mode: 'boolean' })
			.notNull()
			.default(false),
		createdAt: text('created_at').notNull().default(nowIso),
		disabledAt: text('disabled_at')
	},
	(table) => [check('users_role_check', sql`${table.role} IN ('admin', 'user')`)]
);

export const sessions = sqliteTable(
	'sessions',
	{
		// SHA-256 (hex) of the token stored in the cookie; the raw token never reaches the database.
		id: text('id').primaryKey(),
		userId: integer('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		expiresAt: text('expires_at').notNull(),
		createdAt: text('created_at').notNull().default(nowIso)
	},
	(table) => [index('sessions_user_id_idx').on(table.userId)]
);

export type User = typeof users.$inferSelect;
export type Session = typeof sessions.$inferSelect;

// ---- Catalog (shared by the household) ----

export const categories = sqliteTable('categories', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	slug: text('slug').notNull().unique(),
	name: text('name').notNull(),
	icon: text('icon').notNull(),
	sortOrder: integer('sort_order').notNull().default(0),
	fieldSchema: text('field_schema', { mode: 'json' })
		.$type<FieldDefinition[]>()
		.notNull()
		.default(sql`'[]'`)
});

export const works = sqliteTable(
	'works',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		categoryId: integer('category_id')
			.notNull()
			.references(() => categories.id),
		title: text('title').notNull(),
		originalTitle: text('original_title'),
		creator: text('creator'),
		year: integer('year'),
		description: text('description'),
		extra: text('extra', { mode: 'json' })
			.$type<WorkExtra>()
			.notNull()
			.default(sql`'{}'`),
		externalIds: text('external_ids', { mode: 'json' })
			.$type<Record<string, string | number>>()
			.notNull()
			.default(sql`'{}'`),
		createdBy: integer('created_by')
			.notNull()
			.references(() => users.id),
		createdAt: text('created_at').notNull().default(nowIso),
		updatedAt: text('updated_at').notNull().default(nowIso),
		// Soft delete ("hidden" by an admin).
		deletedAt: text('deleted_at')
	},
	(table) => [
		index('works_category_title_idx').on(table.categoryId, table.title),
		index('works_deleted_at_idx').on(table.deletedAt)
	]
);

export type RevisionChanges = Record<string, { from: unknown; to: unknown }>;

export const workRevisions = sqliteTable(
	'work_revisions',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		workId: integer('work_id')
			.notNull()
			.references(() => works.id, { onDelete: 'cascade' }),
		userId: integer('user_id')
			.notNull()
			.references(() => users.id),
		changedAt: text('changed_at').notNull().default(nowIso),
		changes: text('changes', { mode: 'json' }).$type<RevisionChanges>().notNull()
	},
	(table) => [index('work_revisions_work_id_idx').on(table.workId)]
);

export const tags = sqliteTable(
	'tags',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		// Normalized: lowercase, trimmed, single spaces (see normalizeTagName).
		name: text('name').notNull().unique(),
		tagGroup: text('tag_group', { enum: TAG_GROUPS })
	},
	(table) => [
		check(
			'tags_group_check',
			sql`${table.tagGroup} IS NULL OR ${table.tagGroup} IN ('genre', 'mood', 'theme')`
		)
	]
);

export const workTags = sqliteTable(
	'work_tags',
	{
		workId: integer('work_id')
			.notNull()
			.references(() => works.id, { onDelete: 'cascade' }),
		tagId: integer('tag_id')
			.notNull()
			.references(() => tags.id, { onDelete: 'cascade' }),
		addedBy: integer('added_by')
			.notNull()
			.references(() => users.id)
	},
	(table) => [
		primaryKey({ columns: [table.workId, table.tagId] }),
		index('work_tags_tag_id_idx').on(table.tagId)
	]
);

export type Category = typeof categories.$inferSelect;
export type Work = typeof works.$inferSelect;
export type WorkRevision = typeof workRevisions.$inferSelect;
export type Tag = typeof tags.$inferSelect;

// ---- Personal journal (per user; see the visibility rules in DATA_MODEL.md) ----

export const engagements = sqliteTable(
	'engagements',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		userId: integer('user_id')
			.notNull()
			.references(() => users.id),
		workId: integer('work_id')
			.notNull()
			.references(() => works.id),
		status: text('status', { enum: ENGAGEMENT_STATUSES }).notNull(),
		rating: integer('rating'),
		startedOn: text('started_on'),
		// Date of completion or of dropping the work.
		finishedOn: text('finished_on'),
		visibility: text('visibility', { enum: VISIBILITIES }).notNull().default('private'),
		createdAt: text('created_at').notNull().default(nowIso),
		updatedAt: text('updated_at').notNull().default(nowIso)
	},
	(table) => [
		index('engagements_user_status_idx').on(table.userId, table.status),
		index('engagements_user_finished_idx').on(table.userId, table.finishedOn),
		index('engagements_user_started_idx').on(table.userId, table.startedOn),
		index('engagements_work_id_idx').on(table.workId),
		check(
			'engagements_status_check',
			sql`${table.status} IN ('planned', 'in_progress', 'completed', 'dropped')`
		),
		check('engagements_visibility_check', sql`${table.visibility} IN ('private', 'household')`),
		check(
			'engagements_rating_check',
			sql`${table.rating} IS NULL OR ${table.rating} BETWEEN 1 AND 10`
		)
	]
);

export const personalTags = sqliteTable(
	'personal_tags',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		userId: integer('user_id')
			.notNull()
			.references(() => users.id),
		// Normalized like shared tags (see normalizeTagName).
		name: text('name').notNull()
	},
	(table) => [uniqueIndex('personal_tags_user_name_unique').on(table.userId, table.name)]
);

/** Tag and engagement must belong to the same user (enforced in the repository). */
export const engagementPersonalTags = sqliteTable(
	'engagement_personal_tags',
	{
		engagementId: integer('engagement_id')
			.notNull()
			.references(() => engagements.id, { onDelete: 'cascade' }),
		personalTagId: integer('personal_tag_id')
			.notNull()
			.references(() => personalTags.id, { onDelete: 'cascade' })
	},
	(table) => [
		primaryKey({ columns: [table.engagementId, table.personalTagId] }),
		index('engagement_personal_tags_tag_idx').on(table.personalTagId)
	]
);

export const journalEntries = sqliteTable(
	'journal_entries',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		engagementId: integer('engagement_id')
			.notNull()
			.references(() => engagements.id, { onDelete: 'cascade' }),
		// Denormalized owner of the engagement, for fast per-user filtering.
		userId: integer('user_id')
			.notNull()
			.references(() => users.id),
		entryDate: text('entry_date').notNull(),
		kind: text('kind', { enum: ENTRY_KINDS }).notNull(),
		bodyMd: text('body_md').notNull(),
		ratingSnapshot: integer('rating_snapshot'),
		// Effective visibility = min(entry, engagement).
		visibility: text('visibility', { enum: VISIBILITIES }).notNull().default('private'),
		createdAt: text('created_at').notNull().default(nowIso),
		updatedAt: text('updated_at').notNull().default(nowIso)
	},
	(table) => [
		index('journal_entries_user_date_idx').on(table.userId, table.entryDate),
		index('journal_entries_engagement_date_idx').on(table.engagementId, table.entryDate),
		check(
			'journal_entries_kind_check',
			sql`${table.kind} IN ('liked', 'disliked', 'thought', 'quote', 'note')`
		),
		check('journal_entries_visibility_check', sql`${table.visibility} IN ('private', 'household')`),
		check(
			'journal_entries_rating_check',
			sql`${table.ratingSnapshot} IS NULL OR ${table.ratingSnapshot} BETWEEN 1 AND 10`
		),
		check('journal_entries_body_length_check', sql`length(${table.bodyMd}) <= 20000`)
	]
);

export type Engagement = typeof engagements.$inferSelect;
export type PersonalTag = typeof personalTags.$inferSelect;
export type JournalEntry = typeof journalEntries.$inferSelect;
