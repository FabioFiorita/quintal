CREATE TABLE `places` (
	`project_id` text PRIMARY KEY,
	`record` text NOT NULL,
	CONSTRAINT `fk_places_project_id_projects_id_fk` FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `readings` (
	`project_id` text NOT NULL,
	`area` text NOT NULL,
	`read_at` text NOT NULL,
	`record` text NOT NULL,
	CONSTRAINT `readings_pk` PRIMARY KEY(`project_id`, `area`),
	CONSTRAINT `fk_readings_project_id_projects_id_fk` FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
DROP TABLE `samples`;