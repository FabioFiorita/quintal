CREATE TABLE `starter_lists` (
	`account_id` text PRIMARY KEY NOT NULL,
	`list_id` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
