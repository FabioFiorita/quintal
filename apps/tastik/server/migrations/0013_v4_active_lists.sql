CREATE TABLE `v4_active_lists` (
	`sequence` integer PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`list_id` text NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `v4_imports`(`account_id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`list_id`) REFERENCES `lists`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `v4_active_lists_list_id_unique` ON `v4_active_lists` (`list_id`);--> statement-breakpoint
CREATE INDEX `v4_active_lists_account` ON `v4_active_lists` (`account_id`);
--> statement-breakpoint
-- Older receipts did not keep the archive flag. Use the original insertion order.
INSERT INTO v4_active_lists (account_id, list_id)
SELECT owner_id, id FROM (
  SELECT lists.owner_id, lists.id, lists.sequence,
         row_number() OVER (PARTITION BY lists.owner_id ORDER BY lists.sequence) AS position
  FROM lists JOIN v4_imports ON v4_imports.account_id = lists.owner_id
  WHERE v4_imports.lists_count > 0 AND lists.kind IN ('simple', 'stepper')
)
WHERE position <= 3 ORDER BY sequence;
