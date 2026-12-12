CREATE TABLE `rhythm_month_sentences` (
	`account_id` text NOT NULL,
	`month` text NOT NULL,
	`language` text NOT NULL,
	`sentences` text NOT NULL,
	`written_at` text NOT NULL,
	PRIMARY KEY(`account_id`, `month`, `language`),
	FOREIGN KEY (`account_id`,`month`) REFERENCES `rhythm_months`(`account_id`,`month`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `rhythm_months` (
	`account_id` text NOT NULL,
	`month` text NOT NULL,
	`summary` text NOT NULL,
	`made_at` text NOT NULL,
	PRIMARY KEY(`account_id`, `month`),
	FOREIGN KEY (`account_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
ALTER TABLE `people` ADD `next_month_summary_at` text DEFAULT '1970-01-01T00:00:00.000Z' NOT NULL;--> statement-breakpoint
ALTER TABLE `people` ADD `progress_notifications` integer DEFAULT true NOT NULL;--> statement-breakpoint
CREATE INDEX `people_next_month_summary` ON `people` (`next_month_summary_at`);