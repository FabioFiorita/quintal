CREATE TABLE `pending_customer_deletions` (
	`account_id` text PRIMARY KEY NOT NULL,
	`attempted_at` text NOT NULL
);
