CREATE TABLE `rhythm_chapter_sentences` (
	`account_id` text NOT NULL,
	`milestone` integer NOT NULL,
	`language` text NOT NULL,
	`sentences` text NOT NULL,
	`written_at` text NOT NULL,
	PRIMARY KEY(`account_id`, `milestone`, `language`),
	FOREIGN KEY (`account_id`,`milestone`) REFERENCES `rhythm_chapters`(`account_id`,`milestone`) ON UPDATE no action ON DELETE cascade
);
