DROP INDEX `items_id_unique`;--> statement-breakpoint
DROP INDEX `items_list_position`;--> statement-breakpoint
ALTER TABLE `items` RENAME TO `items_before_notes`;--> statement-breakpoint
CREATE TABLE `items` (
	`sequence` integer PRIMARY KEY NOT NULL,
	`id` text NOT NULL,
	`list_id` text NOT NULL,
	`kind` text NOT NULL,
	`name` text NOT NULL,
	`done` integer,
	`count` real,
	`step` real,
	`amount` real,
	`stage` text,
	`position` real NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	`url` text,
	`version` integer DEFAULT 1 NOT NULL,
	FOREIGN KEY (`list_id`) REFERENCES `lists`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "items_kind" CHECK("items"."kind" in ('simple', 'stepper', 'calculator', 'kanban')),
	CONSTRAINT "items_stage" CHECK("items"."stage" is null or "items"."stage" in ('todo', 'doing', 'done'))
);
--> statement-breakpoint
INSERT INTO `items`("sequence", "id", "list_id", "kind", "name", "done", "count", "step", "amount", "stage", "position", "created_at", "updated_at") SELECT "sequence", "id", "list_id", "kind", "name", "done", "count", "step", "amount", "stage", "position", "created_at", "updated_at" FROM `items_before_notes`;--> statement-breakpoint
DROP TABLE `items_before_notes`;--> statement-breakpoint
CREATE UNIQUE INDEX `items_id_unique` ON `items` (`id`);--> statement-breakpoint
CREATE INDEX `items_list_position` ON `items` (`list_id`,`position`,`sequence`);