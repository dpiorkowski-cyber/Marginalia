-- Full-text search (FTS5), written by hand: drizzle-kit does not generate virtual tables or triggers.
-- Contentless tables (content='', contentless_delete=1): triggers store text with letters that
-- unicode61 remove_diacritics does not fold (ł, ø, đ, ß) replaced by plain ones, so "lodz" finds "Łódź".
-- The same replacement lives in foldForFts() in src/lib/server/fts.ts (ADR-017). Only rowid is read
-- from these tables; content always comes from the source tables.
CREATE VIRTUAL TABLE works_fts USING fts5(
	title, original_title, creator, description,
	content = '', contentless_delete = 1,
	tokenize = 'unicode61 remove_diacritics 2'
);
--> statement-breakpoint
CREATE VIRTUAL TABLE journal_fts USING fts5(
	body_md,
	content = '', contentless_delete = 1,
	tokenize = 'unicode61 remove_diacritics 2'
);
--> statement-breakpoint
CREATE TRIGGER works_fts_ai AFTER INSERT ON works BEGIN
INSERT INTO works_fts(rowid, title, original_title, creator, description)
	VALUES (new.id,
		replace(replace(replace(replace(replace(replace(replace(new.title, 'ł', 'l'), 'Ł', 'L'), 'ø', 'o'), 'Ø', 'O'), 'đ', 'd'), 'Đ', 'D'), 'ß', 'ss'),
		replace(replace(replace(replace(replace(replace(replace(new.original_title, 'ł', 'l'), 'Ł', 'L'), 'ø', 'o'), 'Ø', 'O'), 'đ', 'd'), 'Đ', 'D'), 'ß', 'ss'),
		replace(replace(replace(replace(replace(replace(replace(new.creator, 'ł', 'l'), 'Ł', 'L'), 'ø', 'o'), 'Ø', 'O'), 'đ', 'd'), 'Đ', 'D'), 'ß', 'ss'),
		replace(replace(replace(replace(replace(replace(replace(new.description, 'ł', 'l'), 'Ł', 'L'), 'ø', 'o'), 'Ø', 'O'), 'đ', 'd'), 'Đ', 'D'), 'ß', 'ss'));
END;
--> statement-breakpoint
CREATE TRIGGER works_fts_ad AFTER DELETE ON works BEGIN
DELETE FROM works_fts WHERE rowid = old.id;
END;
--> statement-breakpoint
CREATE TRIGGER works_fts_au AFTER UPDATE OF id, title, original_title, creator, description ON works BEGIN
DELETE FROM works_fts WHERE rowid = old.id;
INSERT INTO works_fts(rowid, title, original_title, creator, description)
	VALUES (new.id,
		replace(replace(replace(replace(replace(replace(replace(new.title, 'ł', 'l'), 'Ł', 'L'), 'ø', 'o'), 'Ø', 'O'), 'đ', 'd'), 'Đ', 'D'), 'ß', 'ss'),
		replace(replace(replace(replace(replace(replace(replace(new.original_title, 'ł', 'l'), 'Ł', 'L'), 'ø', 'o'), 'Ø', 'O'), 'đ', 'd'), 'Đ', 'D'), 'ß', 'ss'),
		replace(replace(replace(replace(replace(replace(replace(new.creator, 'ł', 'l'), 'Ł', 'L'), 'ø', 'o'), 'Ø', 'O'), 'đ', 'd'), 'Đ', 'D'), 'ß', 'ss'),
		replace(replace(replace(replace(replace(replace(replace(new.description, 'ł', 'l'), 'Ł', 'L'), 'ø', 'o'), 'Ø', 'O'), 'đ', 'd'), 'Đ', 'D'), 'ß', 'ss'));
END;
--> statement-breakpoint
CREATE TRIGGER journal_fts_ai AFTER INSERT ON journal_entries BEGIN
INSERT INTO journal_fts(rowid, body_md) VALUES (new.id, replace(replace(replace(replace(replace(replace(replace(new.body_md, 'ł', 'l'), 'Ł', 'L'), 'ø', 'o'), 'Ø', 'O'), 'đ', 'd'), 'Đ', 'D'), 'ß', 'ss'));
END;
--> statement-breakpoint
CREATE TRIGGER journal_fts_ad AFTER DELETE ON journal_entries BEGIN
DELETE FROM journal_fts WHERE rowid = old.id;
END;
--> statement-breakpoint
CREATE TRIGGER journal_fts_au AFTER UPDATE OF id, body_md ON journal_entries BEGIN
DELETE FROM journal_fts WHERE rowid = old.id;
INSERT INTO journal_fts(rowid, body_md) VALUES (new.id, replace(replace(replace(replace(replace(replace(replace(new.body_md, 'ł', 'l'), 'Ł', 'L'), 'ø', 'o'), 'Ø', 'O'), 'đ', 'd'), 'Đ', 'D'), 'ß', 'ss'));
END;
--> statement-breakpoint
INSERT INTO works_fts(rowid, title, original_title, creator, description)
SELECT id,
	replace(replace(replace(replace(replace(replace(replace(title, 'ł', 'l'), 'Ł', 'L'), 'ø', 'o'), 'Ø', 'O'), 'đ', 'd'), 'Đ', 'D'), 'ß', 'ss'),
	replace(replace(replace(replace(replace(replace(replace(original_title, 'ł', 'l'), 'Ł', 'L'), 'ø', 'o'), 'Ø', 'O'), 'đ', 'd'), 'Đ', 'D'), 'ß', 'ss'),
	replace(replace(replace(replace(replace(replace(replace(creator, 'ł', 'l'), 'Ł', 'L'), 'ø', 'o'), 'Ø', 'O'), 'đ', 'd'), 'Đ', 'D'), 'ß', 'ss'),
	replace(replace(replace(replace(replace(replace(replace(description, 'ł', 'l'), 'Ł', 'L'), 'ø', 'o'), 'Ø', 'O'), 'đ', 'd'), 'Đ', 'D'), 'ß', 'ss')
FROM works;
--> statement-breakpoint
INSERT INTO journal_fts(rowid, body_md) SELECT id, replace(replace(replace(replace(replace(replace(replace(body_md, 'ł', 'l'), 'Ł', 'L'), 'ø', 'o'), 'Ø', 'O'), 'đ', 'd'), 'Đ', 'D'), 'ß', 'ss') FROM journal_entries;
