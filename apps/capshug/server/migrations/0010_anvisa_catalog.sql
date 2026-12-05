CREATE TABLE `anvisa_medicines` (
	`registration_number` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`normalized_name` text NOT NULL,
	`active_ingredient` text NOT NULL,
	CONSTRAINT "anvisa_medicines_registration_number" CHECK(length("anvisa_medicines"."registration_number") = 9 and "anvisa_medicines"."registration_number" not glob '*[^0-9]*')
);
--> statement-breakpoint
CREATE INDEX `anvisa_medicines_normalized_name` ON `anvisa_medicines` (`normalized_name`,`registration_number`);--> statement-breakpoint
CREATE TABLE `anvisa_sync` (
	`id` integer PRIMARY KEY NOT NULL,
	`etag` text,
	`last_modified` text,
	`synced_at` text NOT NULL,
	`row_count` integer NOT NULL,
	CONSTRAINT "anvisa_sync_single_row" CHECK("anvisa_sync"."id" = 1)
);
