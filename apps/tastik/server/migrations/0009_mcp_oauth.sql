CREATE TABLE `assistant_tokens` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`assistant_id` text NOT NULL,
	`account_id` text NOT NULL,
	`kind` text NOT NULL,
	`expires_at` text NOT NULL,
	FOREIGN KEY (`assistant_id`) REFERENCES `assistants`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`account_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `assistant_tokens_assistant` ON `assistant_tokens` (`assistant_id`);--> statement-breakpoint
CREATE INDEX `assistant_tokens_account` ON `assistant_tokens` (`account_id`);--> statement-breakpoint
CREATE INDEX `assistant_tokens_expires` ON `assistant_tokens` (`expires_at`);--> statement-breakpoint
CREATE TABLE `assistant_uploads` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`assistant_id` text NOT NULL,
	`account_id` text NOT NULL,
	`list_id` text NOT NULL,
	`item_id` text NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`size` integer NOT NULL,
	`expires_at` text NOT NULL,
	FOREIGN KEY (`assistant_id`) REFERENCES `assistants`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`account_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `assistant_uploads_assistant` ON `assistant_uploads` (`assistant_id`);--> statement-breakpoint
CREATE INDEX `assistant_uploads_account` ON `assistant_uploads` (`account_id`);--> statement-breakpoint
CREATE TABLE `assistants` (
	`id` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`client_id` text NOT NULL,
	`scope` text NOT NULL,
	`connected_at` text NOT NULL,
	`last_used_at` text,
	FOREIGN KEY (`account_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`client_id`) REFERENCES `oauth_clients`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `assistants_account` ON `assistants` (`account_id`,`connected_at`);--> statement-breakpoint
CREATE INDEX `assistants_client` ON `assistants` (`client_id`);--> statement-breakpoint
CREATE TABLE `oauth_clients` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text,
	`redirect_uris` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `oauth_codes` (
	`code_hash` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`client_id` text NOT NULL,
	`redirect_uri` text NOT NULL,
	`code_challenge` text NOT NULL,
	`scope` text NOT NULL,
	`expires_at` text NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`client_id`) REFERENCES `oauth_clients`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `oauth_codes_account` ON `oauth_codes` (`account_id`);--> statement-breakpoint
CREATE INDEX `oauth_codes_client` ON `oauth_codes` (`client_id`);