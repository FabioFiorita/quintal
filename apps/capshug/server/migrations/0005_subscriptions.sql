CREATE TABLE `subscriptions` (
	`account_id` text PRIMARY KEY NOT NULL,
	`active` integer NOT NULL,
	`expires_at` text,
	`checked_at` text NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
