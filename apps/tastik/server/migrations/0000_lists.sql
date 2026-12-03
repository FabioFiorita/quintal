CREATE TABLE `items` (
	`sequence` integer PRIMARY KEY NOT NULL,
	`id` text NOT NULL,
	`list_id` text NOT NULL,
	`kind` text NOT NULL,
	`name` text NOT NULL,
	`done` integer,
	`count` integer,
	`step` integer,
	`amount` real,
	`stage` text,
	`position` real NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`list_id`) REFERENCES `lists`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "items_kind" CHECK("items"."kind" in ('simple', 'stepper', 'calculator', 'kanban')),
	CONSTRAINT "items_stage" CHECK("items"."stage" is null or "items"."stage" in ('todo', 'doing', 'done'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `items_id_unique` ON `items` (`id`);--> statement-breakpoint
CREATE INDEX `items_list_position` ON `items` (`list_id`,`position`,`sequence`);--> statement-breakpoint
CREATE TABLE `lists` (
	`sequence` integer PRIMARY KEY NOT NULL,
	`id` text NOT NULL,
	`owner_id` text NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`show_total` integer NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	CONSTRAINT "lists_kind" CHECK("lists"."kind" in ('simple', 'stepper', 'calculator', 'kanban', 'multi'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `lists_id_unique` ON `lists` (`id`);--> statement-breakpoint
CREATE INDEX `lists_owner_created` ON `lists` (`owner_id`,`created_at`,`sequence`);