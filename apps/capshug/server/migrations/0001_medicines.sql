CREATE TABLE `medicines` (
	`sequence` integer PRIMARY KEY NOT NULL,
	`id` text NOT NULL,
	`person_id` text NOT NULL,
	`name` text NOT NULL,
	`active_ingredient` text,
	`strength` text,
	`form` text NOT NULL,
	`unit` text NOT NULL,
	`color` text NOT NULL,
	`notes` text NOT NULL,
	`status` text NOT NULL,
	`alert` text NOT NULL,
	`low_stock_days` integer NOT NULL,
	`counts_stock` integer NOT NULL,
	`course_ends_at` text,
	`course_ends_at_stock` real,
	`catalog_code` text,
	`created_via` text NOT NULL,
	`version` integer NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`person_id`) REFERENCES `people`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "medicines_status" CHECK("medicines"."status" in ('active', 'paused', 'archived'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `medicines_id_unique` ON `medicines` (`id`);--> statement-breakpoint
CREATE INDEX `medicines_person` ON `medicines` (`person_id`);--> statement-breakpoint
CREATE TABLE `pauses` (
	`sequence` integer PRIMARY KEY NOT NULL,
	`id` text NOT NULL,
	`medicine_id` text NOT NULL,
	`starts_at` text NOT NULL,
	`ends_at` text,
	FOREIGN KEY (`medicine_id`) REFERENCES `medicines`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `pauses_id_unique` ON `pauses` (`id`);--> statement-breakpoint
CREATE INDEX `pauses_medicine` ON `pauses` (`medicine_id`,`starts_at`);--> statement-breakpoint
CREATE TABLE `people` (
	`sequence` integer PRIMARY KEY NOT NULL,
	`id` text NOT NULL,
	`account_id` text NOT NULL,
	`name` text NOT NULL,
	`is_self` integer NOT NULL,
	`time_zone` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `people_id_unique` ON `people` (`id`);--> statement-breakpoint
CREATE INDEX `people_account` ON `people` (`account_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `people_one_self` ON `people` (`account_id`) WHERE "people"."is_self" = 1;--> statement-breakpoint
CREATE TABLE `schedules` (
	`sequence` integer PRIMARY KEY NOT NULL,
	`id` text NOT NULL,
	`series_id` text NOT NULL,
	`medicine_id` text NOT NULL,
	`kind` text NOT NULL,
	`times` text NOT NULL,
	`every_n` integer,
	`every_unit` text,
	`weekdays` text,
	`cycle_on` integer,
	`cycle_off` integer,
	`starts_on` text NOT NULL,
	`label` text,
	`effective_from` text NOT NULL,
	`effective_until` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`medicine_id`) REFERENCES `medicines`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `schedules_id_unique` ON `schedules` (`id`);--> statement-breakpoint
CREATE INDEX `schedules_medicine` ON `schedules` (`medicine_id`,`effective_until`);--> statement-breakpoint
CREATE UNIQUE INDEX `schedules_one_current` ON `schedules` (`series_id`) WHERE "schedules"."effective_until" is null;--> statement-breakpoint
CREATE TABLE `stock_movements` (
	`sequence` integer PRIMARY KEY NOT NULL,
	`id` text NOT NULL,
	`medicine_id` text NOT NULL,
	`kind` text NOT NULL,
	`quantity` real NOT NULL,
	`dose_id` text,
	`price_cents` integer,
	`currency` text,
	`occurred_at` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`medicine_id`) REFERENCES `medicines`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "stock_movements_price" CHECK(("stock_movements"."price_cents" is null) = ("stock_movements"."currency" is null))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `stock_movements_id_unique` ON `stock_movements` (`id`);--> statement-breakpoint
CREATE UNIQUE INDEX `stock_movements_dose_id_unique` ON `stock_movements` (`dose_id`);--> statement-breakpoint
CREATE INDEX `stock_movements_medicine` ON `stock_movements` (`medicine_id`,`occurred_at`);