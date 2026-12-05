CREATE TABLE `achievements` (
	`account_id` text NOT NULL,
	`badge` text NOT NULL,
	`earned_at` text NOT NULL,
	PRIMARY KEY(`account_id`, `badge`),
	FOREIGN KEY (`account_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
