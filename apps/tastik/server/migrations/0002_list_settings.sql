CREATE TABLE `account_preferences` (
	`account_id` text PRIMARY KEY NOT NULL,
	`list_sort` text NOT NULL,
	`list_sort_ascending` integer NOT NULL,
	`last_list_id` text,
	FOREIGN KEY (`account_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `list_preferences` (
	`account_id` text NOT NULL,
	`list_id` text NOT NULL,
	`show_completed` integer NOT NULL,
	`item_sort` text NOT NULL,
	`item_sort_ascending` integer NOT NULL,
	PRIMARY KEY(`account_id`, `list_id`),
	FOREIGN KEY (`account_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`list_id`) REFERENCES `lists`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `list_preferences_list` ON `list_preferences` (`list_id`);--> statement-breakpoint
ALTER TABLE `lists` ADD `icon` text DEFAULT 'list' NOT NULL;--> statement-breakpoint
ALTER TABLE `lists` ADD `color` text DEFAULT 'stone' NOT NULL;--> statement-breakpoint
ALTER TABLE `lists` ADD `hide_checkboxes` integer DEFAULT false NOT NULL;