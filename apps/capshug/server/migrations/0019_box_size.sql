ALTER TABLE `medicines` ADD `box_size` real;--> statement-breakpoint
WITH `marked` AS (
	SELECT
		`stock_movements`.`medicine_id`,
		`stock_movements`.`sequence`,
		`stock_movements`.`kind`,
		`stock_movements`.`quantity`,
		sum(`stock_movements`.`quantity`) OVER (
			PARTITION BY `stock_movements`.`medicine_id` ORDER BY `stock_movements`.`sequence`
		) AS `total_after`,
		coalesce(`stock_movements`.`created_at` = `legacy_imports`.`imported_at`, 0) AS `imported`
	FROM `stock_movements`
	INNER JOIN `medicines` ON `medicines`.`id` = `stock_movements`.`medicine_id`
	INNER JOIN `people` ON `people`.`id` = `medicines`.`person_id`
	LEFT JOIN `legacy_imports` ON `legacy_imports`.`account_id` = `people`.`account_id`
), `latest_refill` AS (
	SELECT `medicine_id`, max(`sequence`) AS `sequence`
	FROM `marked`
	WHERE `kind` = 'refill' AND NOT `imported`
	GROUP BY `medicine_id`
), `sizes` AS (
	SELECT
		`marked`.`medicine_id`,
		round(
			max(
				sum(`marked`.`quantity`),
				coalesce(
					CASE WHEN `latest_refill`.`sequence` IS NULL
						THEN sum(CASE WHEN `marked`.`imported` THEN `marked`.`quantity` END)
					END,
					sum(`marked`.`quantity`)
				),
				coalesce(
					max(
						CASE WHEN `marked`.`kind` != 'dose'
							AND NOT `marked`.`imported`
							AND `marked`.`sequence` >= coalesce(`latest_refill`.`sequence`, 0)
						THEN `marked`.`total_after` END
					),
					sum(`marked`.`quantity`)
				)
			) * 1000
		) / 1000 AS `size`
	FROM `marked`
	LEFT JOIN `latest_refill` ON `latest_refill`.`medicine_id` = `marked`.`medicine_id`
	GROUP BY `marked`.`medicine_id`
)
UPDATE `medicines`
SET `box_size` = nullif(`sizes`.`size`, 0)
FROM `sizes`
WHERE `sizes`.`medicine_id` = `medicines`.`id` AND `medicines`.`counts_stock` = 1;
