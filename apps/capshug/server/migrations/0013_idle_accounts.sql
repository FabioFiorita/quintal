CREATE TABLE `app_opens` (
	`account_id` text PRIMARY KEY NOT NULL,
	`opened_at` text NOT NULL,
	`language` text,
	`time_zone` text,
	FOREIGN KEY (`account_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `app_opens_opened_at` ON `app_opens` (`opened_at`);--> statement-breakpoint
CREATE TABLE `idle_accounts` (
	`account_id` text NOT NULL,
	`opened_at` text NOT NULL,
	`asked_at` text,
	`first_warning_at` text,
	`final_warning_at` text,
	`deletes_at` text,
	`claimed_at` text,
	PRIMARY KEY(`account_id`, `opened_at`),
	FOREIGN KEY (`account_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
