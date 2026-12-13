CREATE TABLE `rxterms_medicines` (
	`rxcui` text NOT NULL,
	`name` text NOT NULL,
	`normalized_name` text PRIMARY KEY NOT NULL,
	`active_ingredient` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `rxterms_sync` (
	`release` text PRIMARY KEY NOT NULL,
	`synced_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `rxterms_words` (
	`word` text NOT NULL,
	`normalized_name` text NOT NULL,
	PRIMARY KEY(`word`, `normalized_name`),
	FOREIGN KEY (`normalized_name`) REFERENCES `rxterms_medicines`(`normalized_name`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `rxterms_words_name` ON `rxterms_words` (`normalized_name`,`word`);