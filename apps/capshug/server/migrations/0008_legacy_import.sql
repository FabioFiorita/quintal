CREATE TABLE `legacy_imports` (
	`account_id` text PRIMARY KEY NOT NULL,
	`imported_at` text NOT NULL,
	`source_version` text NOT NULL,
	`medicines_count` integer NOT NULL,
	`schedules_count` integer NOT NULL,
	`doses_count` integer NOT NULL,
	`refills_count` integer NOT NULL,
	`badges_count` integer NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
