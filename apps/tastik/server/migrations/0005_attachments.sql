CREATE TABLE `attachments` (
	`sequence` integer PRIMARY KEY NOT NULL,
	`id` text NOT NULL,
	`list_id` text NOT NULL,
	`item_id` text NOT NULL,
	`owner_id` text NOT NULL,
	`added_by` text NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`size` integer NOT NULL,
	`file_key` text NOT NULL,
	`created_at` text NOT NULL,
	`deleted_at` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `attachments_id_unique` ON `attachments` (`id`);--> statement-breakpoint
CREATE INDEX `attachments_list` ON `attachments` (`list_id`,`created_at`,`sequence`);--> statement-breakpoint
CREATE INDEX `attachments_owner` ON `attachments` (`owner_id`);--> statement-breakpoint
CREATE INDEX `attachments_file` ON `attachments` (`file_key`);