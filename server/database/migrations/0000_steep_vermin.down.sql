-- 基线反向：创建时间按东八区从毫秒改回日期时间，时刻不变。空值补上的毫秒会留下当时的日期时间。
-- 计划购买次数只加回空列。不清空账本数据，不重建表。
ALTER TABLE `users` ADD COLUMN `created_at_dt` DATETIME NULL;
--> statement-breakpoint
UPDATE `users` SET `created_at_dt` = DATE_ADD('1970-01-01 00:00:00', INTERVAL ((`created_at` DIV 1000) + 28800) SECOND);
--> statement-breakpoint
ALTER TABLE `users` DROP COLUMN `created_at`;
--> statement-breakpoint
ALTER TABLE `users` CHANGE COLUMN `created_at_dt` `created_at` DATETIME NOT NULL;
--> statement-breakpoint
ALTER TABLE `bills` ADD COLUMN `created_at_dt` DATETIME NULL;
--> statement-breakpoint
UPDATE `bills` SET `created_at_dt` = DATE_ADD('1970-01-01 00:00:00', INTERVAL ((`created_at` DIV 1000) + 28800) SECOND);
--> statement-breakpoint
ALTER TABLE `bills` DROP COLUMN `created_at`;
--> statement-breakpoint
ALTER TABLE `bills` CHANGE COLUMN `created_at_dt` `created_at` DATETIME NOT NULL;
--> statement-breakpoint
ALTER TABLE `bills` ADD COLUMN `plan_buy_count` INT NULL;
--> statement-breakpoint
ALTER TABLE `user_wechats` ADD COLUMN `created_at_dt` DATETIME NULL;
--> statement-breakpoint
UPDATE `user_wechats` SET `created_at_dt` = DATE_ADD('1970-01-01 00:00:00', INTERVAL ((`created_at` DIV 1000) + 28800) SECOND);
--> statement-breakpoint
ALTER TABLE `user_wechats` DROP COLUMN `created_at`;
--> statement-breakpoint
ALTER TABLE `user_wechats` CHANGE COLUMN `created_at_dt` `created_at` DATETIME NOT NULL;
--> statement-breakpoint
ALTER TABLE `transaction_images` ADD COLUMN `created_at_dt` DATETIME NULL;
--> statement-breakpoint
UPDATE `transaction_images` SET `created_at_dt` = DATE_ADD('1970-01-01 00:00:00', INTERVAL ((`created_at` DIV 1000) + 28800) SECOND);
--> statement-breakpoint
ALTER TABLE `transaction_images` DROP COLUMN `created_at`;
--> statement-breakpoint
ALTER TABLE `transaction_images` CHANGE COLUMN `created_at_dt` `created_at` DATETIME NOT NULL;
--> statement-breakpoint
ALTER TABLE `ai_call_audits` ADD COLUMN `created_at_dt` DATETIME NULL;
--> statement-breakpoint
UPDATE `ai_call_audits` SET `created_at_dt` = DATE_ADD('1970-01-01 00:00:00', INTERVAL ((`created_at` DIV 1000) + 28800) SECOND);
--> statement-breakpoint
ALTER TABLE `ai_call_audits` DROP COLUMN `created_at`;
--> statement-breakpoint
ALTER TABLE `ai_call_audits` CHANGE COLUMN `created_at_dt` `created_at` DATETIME NOT NULL;
