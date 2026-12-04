ALTER TABLE `people` ADD `next_plan_at` text DEFAULT '1970-01-01T00:00:00.000Z' NOT NULL;--> statement-breakpoint
CREATE INDEX `people_next_plan` ON `people` (`next_plan_at`);