CREATE TABLE `v4_imports` (
	`account_id` text PRIMARY KEY NOT NULL,
	`imported_at` text NOT NULL,
	`lists_count` integer NOT NULL,
	`items_count` integer NOT NULL,
	`tags_count` integer NOT NULL,
	`clamped_stepper_count` integer NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
