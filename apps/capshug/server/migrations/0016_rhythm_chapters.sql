CREATE TABLE `rhythm_chapters` (
	`account_id` text NOT NULL,
	`milestone` integer NOT NULL,
	`unlocked_at` text NOT NULL,
	`facts` text NOT NULL,
	PRIMARY KEY(`account_id`, `milestone`),
	FOREIGN KEY (`account_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
