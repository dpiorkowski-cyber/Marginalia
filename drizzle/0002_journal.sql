CREATE TABLE `engagement_personal_tags` (
	`engagement_id` integer NOT NULL,
	`personal_tag_id` integer NOT NULL,
	PRIMARY KEY(`engagement_id`, `personal_tag_id`),
	FOREIGN KEY (`engagement_id`) REFERENCES `engagements`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`personal_tag_id`) REFERENCES `personal_tags`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `engagement_personal_tags_tag_idx` ON `engagement_personal_tags` (`personal_tag_id`);--> statement-breakpoint
CREATE TABLE `engagements` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`work_id` integer NOT NULL,
	`status` text NOT NULL,
	`rating` integer,
	`started_on` text,
	`finished_on` text,
	`visibility` text DEFAULT 'private' NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`work_id`) REFERENCES `works`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "engagements_status_check" CHECK("engagements"."status" IN ('planned', 'in_progress', 'completed', 'dropped')),
	CONSTRAINT "engagements_visibility_check" CHECK("engagements"."visibility" IN ('private', 'household')),
	CONSTRAINT "engagements_rating_check" CHECK("engagements"."rating" IS NULL OR "engagements"."rating" BETWEEN 1 AND 10)
);
--> statement-breakpoint
CREATE INDEX `engagements_user_status_idx` ON `engagements` (`user_id`,`status`);--> statement-breakpoint
CREATE INDEX `engagements_user_finished_idx` ON `engagements` (`user_id`,`finished_on`);--> statement-breakpoint
CREATE INDEX `engagements_user_started_idx` ON `engagements` (`user_id`,`started_on`);--> statement-breakpoint
CREATE INDEX `engagements_work_id_idx` ON `engagements` (`work_id`);--> statement-breakpoint
CREATE TABLE `journal_entries` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`engagement_id` integer NOT NULL,
	`user_id` integer NOT NULL,
	`entry_date` text NOT NULL,
	`kind` text NOT NULL,
	`body_md` text NOT NULL,
	`rating_snapshot` integer,
	`visibility` text DEFAULT 'private' NOT NULL,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`engagement_id`) REFERENCES `engagements`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "journal_entries_kind_check" CHECK("journal_entries"."kind" IN ('liked', 'disliked', 'thought', 'quote', 'note')),
	CONSTRAINT "journal_entries_visibility_check" CHECK("journal_entries"."visibility" IN ('private', 'household')),
	CONSTRAINT "journal_entries_rating_check" CHECK("journal_entries"."rating_snapshot" IS NULL OR "journal_entries"."rating_snapshot" BETWEEN 1 AND 10),
	CONSTRAINT "journal_entries_body_length_check" CHECK(length("journal_entries"."body_md") <= 20000)
);
--> statement-breakpoint
CREATE INDEX `journal_entries_user_date_idx` ON `journal_entries` (`user_id`,`entry_date`);--> statement-breakpoint
CREATE INDEX `journal_entries_engagement_date_idx` ON `journal_entries` (`engagement_id`,`entry_date`);--> statement-breakpoint
CREATE TABLE `personal_tags` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`name` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `personal_tags_user_name_unique` ON `personal_tags` (`user_id`,`name`);