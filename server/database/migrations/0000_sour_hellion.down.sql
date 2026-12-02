-- 只删除本基线新建的空表。有业务数据之后不得执行这份 SQL 来恢复账本。
DROP TABLE "users";
--> statement-breakpoint
DROP TABLE "user_wechats";
--> statement-breakpoint
DROP TABLE "transactions";
--> statement-breakpoint
DROP TABLE "transaction_images";
--> statement-breakpoint
DROP TABLE "members";
--> statement-breakpoint
DROP TABLE "encryptions";
--> statement-breakpoint
DROP TABLE "catalog_defaults";
--> statement-breakpoint
DROP TABLE "bills";
--> statement-breakpoint
DROP TABLE "bill_users";
--> statement-breakpoint
DROP TABLE "bill_plan_buys";
--> statement-breakpoint
DROP TABLE "bill_pay_methods";
--> statement-breakpoint
DROP TABLE "bill_overview_rules";
--> statement-breakpoint
DROP TABLE "bill_overview_rule_years";
--> statement-breakpoint
DROP TABLE "bill_income_types";
--> statement-breakpoint
DROP TABLE "bill_exchange_rates";
--> statement-breakpoint
DROP TABLE "bill_cost_types";
--> statement-breakpoint
DROP TABLE "bill_budgets";
--> statement-breakpoint
DROP TABLE "bill_budget_details";
--> statement-breakpoint
DROP TABLE "assets";
--> statement-breakpoint
DROP TABLE "asset_retire_plans";
--> statement-breakpoint
DROP TABLE "asset_records";
--> statement-breakpoint
DROP TABLE "ai_call_audits";
