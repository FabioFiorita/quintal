CREATE TABLE `phones` (
	`session_id` text PRIMARY KEY NOT NULL,
	`push_token` text NOT NULL,
	`language` text NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `session`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `phones_push_token_unique` ON `phones` (`push_token`);