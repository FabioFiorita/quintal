CREATE TABLE `projects` (
	`id` text PRIMARY KEY,
	`name` text NOT NULL UNIQUE,
	`changed_at` text NOT NULL,
	`record` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `samples` (
	`project_id` text NOT NULL,
	`area` text NOT NULL,
	`looked_at` text NOT NULL,
	`record` text NOT NULL,
	CONSTRAINT `samples_pk` PRIMARY KEY(`project_id`, `area`),
	CONSTRAINT `fk_samples_project_id_projects_id_fk` FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `topic_parts` (
	`topic_id` text NOT NULL,
	`part` text NOT NULL,
	`id` text NOT NULL,
	`position` integer NOT NULL,
	`record` text NOT NULL,
	CONSTRAINT `topic_parts_pk` PRIMARY KEY(`topic_id`, `part`, `id`),
	CONSTRAINT `fk_topic_parts_topic_id_topics_id_fk` FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `topics` (
	`id` text PRIMARY KEY,
	`project_id` text NOT NULL,
	`slug` text NOT NULL,
	`created_at` text NOT NULL,
	`record` text NOT NULL,
	CONSTRAINT `fk_topics_project_id_projects_id_fk` FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON DELETE CASCADE,
	CONSTRAINT `topics_slug` UNIQUE(`project_id`,`slug`)
);
