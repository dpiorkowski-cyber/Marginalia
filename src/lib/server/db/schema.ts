import { sql } from 'drizzle-orm';
import { check, index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { TAG_GROUPS, type FieldDefinition, type WorkExtra } from '../../catalog.ts';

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
