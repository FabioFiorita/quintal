CREATE TABLE `list_invitations` (
	`sequence` integer PRIMARY KEY NOT NULL,
	`id` text NOT NULL,
	`list_id` text NOT NULL,
	`email` text NOT NULL,
	`invited_by` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`list_id`) REFERENCES `lists`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`invited_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `list_invitations_id_unique` ON `list_invitations` (`id`);--> statement-breakpoint
CREATE UNIQUE INDEX `list_invitations_list_email` ON `list_invitations` (`list_id`,`email`);--> statement-breakpoint
CREATE INDEX `list_invitations_email` ON `list_invitations` (`email`);--> statement-breakpoint
CREATE TABLE `list_members` (
	`list_id` text NOT NULL,
	`account_id` text NOT NULL,
	`joined_at` text NOT NULL,
	PRIMARY KEY(`list_id`, `account_id`),
	FOREIGN KEY (`list_id`) REFERENCES `lists`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`account_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `list_members_account` ON `list_members` (`account_id`);--> statement-breakpoint
ALTER TABLE `items` ADD `added_by` text;