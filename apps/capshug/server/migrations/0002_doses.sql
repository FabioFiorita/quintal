CREATE TABLE `doses` (
	`sequence` integer PRIMARY KEY NOT NULL,
	`id` text NOT NULL,
	`medicine_id` text NOT NULL,
	`schedule_id` text,
	`series_id` text,
	`local_due` text NOT NULL,
	`due_at` text NOT NULL,
	`amount` real NOT NULL,
	`status` text NOT NULL,
	`taken_at` text,
	`source` text NOT NULL,
	`missed_after` text,
	`next_notify_at` text,
	`snoozed_until` text,
	`version` integer NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`medicine_id`) REFERENCES `medicines`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`schedule_id`) REFERENCES `schedules`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "doses_status" CHECK("doses"."status" in ('pending', 'taken', 'skipped', 'missed')),
	CONSTRAINT "doses_taken_at" CHECK(("doses"."status" = 'taken') = ("doses"."taken_at" is not null)),
	CONSTRAINT "doses_source" CHECK(("doses"."source" = 'schedule' and "doses"."schedule_id" is not null and "doses"."series_id" is not null and "doses"."missed_after" is not null) or ("doses"."source" = 'as_needed' and "doses"."series_id" is null and "doses"."status" = 'taken'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `doses_id_unique` ON `doses` (`id`);--> statement-breakpoint
CREATE UNIQUE INDEX `doses_one_per_slot` ON `doses` (`series_id`,`local_due`);--> statement-breakpoint
CREATE INDEX `doses_medicine` ON `doses` (`medicine_id`,`due_at`);--> statement-breakpoint
CREATE INDEX `doses_next_notify` ON `doses` (`next_notify_at`);--> statement-breakpoint
CREATE INDEX `doses_missed_after` ON `doses` (`missed_after`) WHERE "doses"."status" = 'pending';