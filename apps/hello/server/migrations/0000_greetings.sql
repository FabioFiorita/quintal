CREATE TABLE `greetings` (
	`sequence` integer PRIMARY KEY NOT NULL,
	`id` text NOT NULL,
	`name` text NOT NULL,
	`message` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `greetings_id_unique` ON `greetings` (`id`);--> statement-breakpoint
CREATE INDEX `greetings_created_at` ON `greetings` (`created_at`,`sequence`);