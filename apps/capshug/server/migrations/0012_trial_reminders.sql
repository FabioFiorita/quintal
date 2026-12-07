CREATE TABLE `trial_reminders` (
	`account_id` text NOT NULL,
	`period_ends_at` text NOT NULL,
	`state` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`account_id`, `period_ends_at`),
	FOREIGN KEY (`account_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "trial_reminders_state" CHECK("trial_reminders"."state" in ('sending', 'sent', 'not_a_trial'))
);
--> statement-breakpoint
ALTER TABLE `subscriptions` ADD `locale` text;--> statement-breakpoint
ALTER TABLE `subscriptions` ADD `time_zone` text;--> statement-breakpoint
CREATE INDEX `subscriptions_expires_at` ON `subscriptions` (`expires_at`);