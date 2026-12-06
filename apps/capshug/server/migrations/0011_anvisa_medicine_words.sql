CREATE TABLE `anvisa_medicine_words` (
	`word` text NOT NULL,
	`registration_number` text NOT NULL,
	PRIMARY KEY(`word`, `registration_number`),
	FOREIGN KEY (`registration_number`) REFERENCES `anvisa_medicines`(`registration_number`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `anvisa_medicine_words_registration_number` ON `anvisa_medicine_words` (`registration_number`,`word`);--> statement-breakpoint
WITH RECURSIVE `letters` (`registration_number`, `word`, `rest`) AS (
	SELECT `registration_number`, '', `normalized_name` FROM `anvisa_medicines`
	UNION ALL
	SELECT
		`registration_number`,
		CASE WHEN substr(`rest`, 1, 1) GLOB '[a-z0-9]' THEN `word` || substr(`rest`, 1, 1) ELSE '' END,
		substr(`rest`, 2)
	FROM `letters`
	WHERE `rest` <> ''
)
INSERT INTO `anvisa_medicine_words` (`word`, `registration_number`)
SELECT DISTINCT `word`, `registration_number` FROM `letters`
WHERE `word` <> '' AND (`rest` = '' OR substr(`rest`, 1, 1) NOT GLOB '[a-z0-9]');
