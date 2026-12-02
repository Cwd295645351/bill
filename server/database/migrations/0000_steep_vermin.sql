CREATE TABLE `ai_call_audits` (
	`id` char(36) NOT NULL,
	`user_id` char(36) NOT NULL,
	`bill_id` char(36) NOT NULL,
	`capability` varchar(64) NOT NULL,
	`upstream_requested` boolean NOT NULL DEFAULT false,
	`outcome` varchar(16) NOT NULL,
	`error_category` varchar(64) NOT NULL,
	`duration_ms` int NOT NULL,
	`prompt_tokens` int,
	`completion_tokens` int,
	`total_tokens` int,
	`daily_count` int,
	`created_at` bigint NOT NULL,
	CONSTRAINT `ai_call_audits_id` PRIMARY KEY(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='解析审计表';
--> statement-breakpoint
CREATE TABLE `asset_records` (
	`id` char(36) NOT NULL,
	`asset_id` char(36) NOT NULL,
	`amount` decimal(14,2) NOT NULL DEFAULT 0,
	`date` bigint NOT NULL,
	`is_del` boolean NOT NULL DEFAULT false,
	CONSTRAINT `asset_records_id` PRIMARY KEY(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='盘点表';
--> statement-breakpoint
CREATE TABLE `asset_retire_plans` (
	`id` char(36) NOT NULL,
	`bill_id` char(36) NOT NULL,
	`member_id` char(36),
	`amount` decimal(14,2) NOT NULL DEFAULT 0,
	`start_month` varchar(7) NOT NULL,
	`target_month` varchar(7),
	CONSTRAINT `asset_retire_plans_id` PRIMARY KEY(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='养老计划表';
--> statement-breakpoint
CREATE TABLE `assets` (
	`id` char(36) NOT NULL,
	`name` varchar(128) NOT NULL,
	`bill_id` char(36) NOT NULL,
	`member_id` char(36) NOT NULL,
	`type` varchar(32) NOT NULL,
	`currency` varchar(3) NOT NULL DEFAULT 'CNY',
	`four_money_type` varchar(32),
	`channel` varchar(64),
	`turnaround_cycle` varchar(16) NOT NULL DEFAULT 'T+0',
	`is_debt` boolean NOT NULL DEFAULT false,
	`latest_amount` decimal(14,2) NOT NULL DEFAULT 0,
	`insurance_category` varchar(32),
	`annual_premium` decimal(14,2),
	`last_updated_date` bigint,
	`is_del` boolean NOT NULL DEFAULT false,
	CONSTRAINT `assets_id` PRIMARY KEY(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='资产表';
--> statement-breakpoint
CREATE TABLE `bill_budget_details` (
	`id` char(36) NOT NULL,
	`budget_id` char(36) NOT NULL,
	`cost_type_id` varchar(32) NOT NULL,
	`cost_type_name` varchar(64) NOT NULL,
	`budget` decimal(14,2) NOT NULL DEFAULT 0,
	`cost` decimal(14,2) NOT NULL DEFAULT 0,
	CONSTRAINT `bill_budget_details_id` PRIMARY KEY(`id`),
	CONSTRAINT `idx_bill_budget_details_budget_type_unique` UNIQUE(`budget_id`,`cost_type_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='预算明细表';
--> statement-breakpoint
CREATE TABLE `bill_budgets` (
	`id` char(36) NOT NULL,
	`bill_id` char(36) NOT NULL,
	`date` int NOT NULL,
	`total_budget` decimal(14,2) NOT NULL DEFAULT 0,
	`curr_cost` decimal(14,2) NOT NULL DEFAULT 0,
	CONSTRAINT `bill_budgets_id` PRIMARY KEY(`id`),
	CONSTRAINT `idx_bill_budgets_bill_date_unique` UNIQUE(`bill_id`,`date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='年度预算表';
--> statement-breakpoint
CREATE TABLE `bill_cost_types` (
	`id` varchar(32) NOT NULL,
	`bill_id` char(36) NOT NULL,
	`name` varchar(64) NOT NULL,
	`is_del` boolean NOT NULL DEFAULT false,
	`hidden` boolean NOT NULL DEFAULT false,
	CONSTRAINT `bill_cost_types_id_bill_id_pk` PRIMARY KEY(`id`,`bill_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='支出类型表';
--> statement-breakpoint
CREATE TABLE `bill_exchange_rates` (
	`bill_id` char(36) NOT NULL,
	`hkd_rate` decimal(14,2) NOT NULL DEFAULT 0,
	`usd_rate` decimal(14,2) NOT NULL DEFAULT 0,
	CONSTRAINT `bill_exchange_rates_bill_id` PRIMARY KEY(`bill_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='汇率表';
--> statement-breakpoint
CREATE TABLE `bill_income_types` (
	`id` varchar(32) NOT NULL,
	`bill_id` char(36) NOT NULL,
	`name` varchar(64) NOT NULL,
	`is_del` boolean NOT NULL DEFAULT false,
	`hidden` boolean NOT NULL DEFAULT false,
	CONSTRAINT `bill_income_types_id_bill_id_pk` PRIMARY KEY(`id`,`bill_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='收入类型表';
--> statement-breakpoint
CREATE TABLE `bill_overview_rule_years` (
	`id` char(36) NOT NULL,
	`bill_id` char(36) NOT NULL,
	`rule_id` char(36) NOT NULL,
	`year` int NOT NULL,
	`quantity` decimal(14,2) NOT NULL DEFAULT 0,
	`belong_user_id` char(36),
	CONSTRAINT `bill_overview_rule_years_id` PRIMARY KEY(`id`),
	CONSTRAINT `idx_rule_year_unique` UNIQUE(`rule_id`,`year`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='概览年度表';
--> statement-breakpoint
CREATE TABLE `bill_overview_rules` (
	`id` char(36) NOT NULL,
	`bill_id` char(36) NOT NULL,
	`name` varchar(64) NOT NULL,
	`rule_type` varchar(32) NOT NULL,
	`enabled` boolean NOT NULL DEFAULT true,
	`unit_name` varchar(32),
	`unit_price` decimal(14,2) DEFAULT 0,
	`cost_type_id` varchar(32),
	`sort` int NOT NULL DEFAULT 0,
	`is_builtin` boolean NOT NULL DEFAULT false,
	`builtin_key` varchar(64),
	CONSTRAINT `bill_overview_rules_id` PRIMARY KEY(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='概览规则表';
--> statement-breakpoint
CREATE TABLE `bill_pay_methods` (
	`id` varchar(32) NOT NULL,
	`bill_id` char(36) NOT NULL,
	`name` varchar(64) NOT NULL,
	`is_del` boolean NOT NULL DEFAULT false,
	CONSTRAINT `bill_pay_methods_id_bill_id_pk` PRIMARY KEY(`id`,`bill_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='支付方式表';
--> statement-breakpoint
CREATE TABLE `bill_plan_buys` (
	`id` char(36) NOT NULL,
	`bill_id` char(36) NOT NULL,
	`title` varchar(255) NOT NULL,
	`context` text NOT NULL,
	`priority` int NOT NULL,
	`is_buy` boolean NOT NULL DEFAULT false,
	`is_del` boolean NOT NULL DEFAULT false,
	CONSTRAINT `bill_plan_buys_id` PRIMARY KEY(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='计划表';
--> statement-breakpoint
CREATE TABLE `bill_users` (
	`id` char(36) NOT NULL,
	`bill_id` char(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`user_name` varchar(64) NOT NULL,
	CONSTRAINT `bill_users_id` PRIMARY KEY(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='账本成员表';
--> statement-breakpoint
CREATE TABLE `bills` (
	`id` char(36) NOT NULL,
	`name` varchar(128) NOT NULL,
	`creator` varchar(36) NOT NULL,
	`is_del` boolean NOT NULL DEFAULT false,
	`created_at` bigint NOT NULL,
	CONSTRAINT `bills_id` PRIMARY KEY(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='账本表';
--> statement-breakpoint
CREATE TABLE `catalog_defaults` (
	`kind` varchar(16) NOT NULL,
	`id` varchar(32) NOT NULL,
	`name` varchar(64) NOT NULL,
	`is_del` boolean NOT NULL DEFAULT false,
	CONSTRAINT `catalog_defaults_kind_id_pk` PRIMARY KEY(`kind`,`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='默认分类表';
--> statement-breakpoint
CREATE TABLE `encryptions` (
	`id` char(36) NOT NULL,
	`private_key` text NOT NULL,
	`public_key` text NOT NULL,
	CONSTRAINT `encryptions_id` PRIMARY KEY(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='登录密钥表';
--> statement-breakpoint
CREATE TABLE `members` (
	`id` char(36) NOT NULL,
	`bill_id` char(36) NOT NULL,
	`name` varchar(64) NOT NULL,
	`user_id` char(36),
	`is_del` boolean NOT NULL DEFAULT false,
	CONSTRAINT `members_id` PRIMARY KEY(`id`),
	CONSTRAINT `idx_members_bill_user` UNIQUE(`bill_id`,`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='资产成员表';
--> statement-breakpoint
CREATE TABLE `transaction_images` (
	`id` char(36) NOT NULL,
	`bill_id` char(36) NOT NULL,
	`transaction_id` char(36),
	`user_id` char(36) NOT NULL,
	`object_key` varchar(512) NOT NULL,
	`sort` int NOT NULL DEFAULT 0,
	`size` int NOT NULL,
	`content_type` varchar(64) NOT NULL,
	`viewable` boolean NOT NULL DEFAULT true,
	`created_at` bigint NOT NULL,
	CONSTRAINT `transaction_images_id` PRIMARY KEY(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='流水照片表';
--> statement-breakpoint
CREATE TABLE `transactions` (
	`id` char(36) NOT NULL,
	`bill_id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`date` bigint NOT NULL,
	`type` int NOT NULL DEFAULT 1,
	`cost_type_id` varchar(32),
	`cost_type_name` varchar(64),
	`pay_method_id` varchar(32),
	`pay_method_name` varchar(64),
	`reimbursement` int,
	`incomes_type_id` varchar(32),
	`incomes_type_name` varchar(64),
	`belong_user_id` varchar(1024),
	`belong_user_name` varchar(2048),
	`remark` varchar(512),
	`money` decimal(14,2) NOT NULL DEFAULT 0,
	`is_del` boolean NOT NULL DEFAULT false,
	CONSTRAINT `transactions_id` PRIMARY KEY(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='流水表';
--> statement-breakpoint
CREATE TABLE `user_wechats` (
	`id` char(36) NOT NULL,
	`user_id` char(36) NOT NULL,
	`openid` varchar(64) NOT NULL,
	`unionid` varchar(64) DEFAULT '',
	`created_at` bigint NOT NULL,
	CONSTRAINT `user_wechats_id` PRIMARY KEY(`id`),
	CONSTRAINT `user_wechats_user_id_unique` UNIQUE(`user_id`),
	CONSTRAINT `user_wechats_openid_unique` UNIQUE(`openid`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='微信绑定表';
--> statement-breakpoint
CREATE TABLE `users` (
	`id` char(36) NOT NULL,
	`username` varchar(64) NOT NULL,
	`password` varchar(255) NOT NULL,
	`nick_name` varchar(64) NOT NULL,
	`avatar_url` varchar(512) DEFAULT '',
	`incomes` decimal(14,2) NOT NULL DEFAULT 0,
	`expenses` decimal(14,2) NOT NULL DEFAULT 0,
	`is_del` boolean NOT NULL DEFAULT false,
	`created_at` bigint NOT NULL,
	CONSTRAINT `users_id` PRIMARY KEY(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户表';
--> statement-breakpoint
CREATE INDEX `idx_ai_call_audits_created_at` ON `ai_call_audits` (`created_at`);--> statement-breakpoint
CREATE INDEX `idx_ai_call_audits_user_created` ON `ai_call_audits` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_ai_call_audits_bill_created` ON `ai_call_audits` (`bill_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_ai_call_audits_outcome_created` ON `ai_call_audits` (`outcome`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_rule_years_bill_year` ON `bill_overview_rule_years` (`bill_id`,`year`);--> statement-breakpoint
CREATE INDEX `idx_transaction_images_transaction_id` ON `transaction_images` (`transaction_id`);--> statement-breakpoint
CREATE INDEX `idx_transaction_images_bill_user` ON `transaction_images` (`bill_id`,`user_id`);--> statement-breakpoint
CREATE INDEX `idx_transactions_date` ON `transactions` (`date`);