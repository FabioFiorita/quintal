CREATE TABLE `projects` (
	`id` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`machine_id` text NOT NULL,
	`changed_at` text NOT NULL,
	`record` text NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `projects_account` ON `projects` (`account_id`,`machine_id`);--> statement-breakpoint
CREATE TABLE `samples` (
	`project_id` text NOT NULL,
	`area` text NOT NULL,
	`looked_at` text NOT NULL,
	`record` text NOT NULL,
	PRIMARY KEY(`project_id`, `area`),
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `topic_files` (
	`topic_id` text NOT NULL,
	`name` text NOT NULL,
	`size` integer NOT NULL,
	PRIMARY KEY(`topic_id`, `name`),
	FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `topic_parts` (
	`topic_id` text NOT NULL,
	`part` text NOT NULL,
	`id` text NOT NULL,
	`position` integer NOT NULL,
	`record` text NOT NULL,
	PRIMARY KEY(`topic_id`, `part`, `id`),
	FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `topics` (
	`id` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`project_id` text NOT NULL,
	`version` integer NOT NULL,
	`head_sha` text NOT NULL,
	`created_at` text NOT NULL,
	`record` text NOT NULL,
	`listed` text NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `topics_account` ON `topics` (`account_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `topics_project` ON `topics` (`project_id`);--> statement-breakpoint
CREATE TABLE `review_settings` (
	`account_id` text PRIMARY KEY NOT NULL,
	`archive_after_days` integer,
	`delete_after_days` integer,
	`archive_merged` integer NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
ALTER TABLE `computers` ADD `machine_id` text;