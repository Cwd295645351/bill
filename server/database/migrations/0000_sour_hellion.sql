CREATE TABLE "ai_call_audits" (
	"id" char(36) PRIMARY KEY NOT NULL,
	"user_id" char(36) NOT NULL,
	"bill_id" char(36) NOT NULL,
	"capability" varchar(64) NOT NULL,
	"upstream_requested" boolean DEFAULT false NOT NULL,
	"outcome" varchar(16) NOT NULL,
	"error_category" varchar(64) NOT NULL,
	"duration_ms" integer NOT NULL,
	"prompt_tokens" integer,
	"completion_tokens" integer,
	"total_tokens" integer,
	"daily_count" integer,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "asset_records" (
	"id" char(36) PRIMARY KEY NOT NULL,
	"asset_id" char(36) NOT NULL,
	"amount" numeric(14, 2) DEFAULT 0 NOT NULL,
	"date" bigint NOT NULL,
	"is_del" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "asset_retire_plans" (
	"id" char(36) PRIMARY KEY NOT NULL,
	"bill_id" char(36) NOT NULL,
	"member_id" char(36),
	"amount" numeric(14, 2) DEFAULT 0 NOT NULL,
	"start_month" varchar(7) NOT NULL,
	"target_month" varchar(7)
);
--> statement-breakpoint
CREATE TABLE "assets" (
	"id" char(36) PRIMARY KEY NOT NULL,
	"name" varchar(128) NOT NULL,
	"bill_id" char(36) NOT NULL,
	"member_id" char(36) NOT NULL,
	"type" varchar(32) NOT NULL,
	"currency" varchar(3) DEFAULT 'CNY' NOT NULL,
	"four_money_type" varchar(32),
	"channel" varchar(64),
	"turnaround_cycle" varchar(16) DEFAULT 'T+0' NOT NULL,
	"is_debt" boolean DEFAULT false NOT NULL,
	"latest_amount" numeric(14, 2) DEFAULT 0 NOT NULL,
	"insurance_category" varchar(32),
	"annual_premium" numeric(14, 2),
	"last_updated_date" bigint,
	"is_del" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bill_budget_details" (
	"id" char(36) PRIMARY KEY NOT NULL,
	"budget_id" char(36) NOT NULL,
	"cost_type_id" varchar(32) NOT NULL,
	"cost_type_name" varchar(64) NOT NULL,
	"budget" numeric(14, 2) DEFAULT 0 NOT NULL,
	"cost" numeric(14, 2) DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bill_budgets" (
	"id" char(36) PRIMARY KEY NOT NULL,
	"bill_id" char(36) NOT NULL,
	"date" integer NOT NULL,
	"total_budget" numeric(14, 2) DEFAULT 0 NOT NULL,
	"curr_cost" numeric(14, 2) DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bill_cost_types" (
	"id" varchar(32) NOT NULL,
	"bill_id" char(36) NOT NULL,
	"name" varchar(64) NOT NULL,
	"is_del" boolean DEFAULT false NOT NULL,
	"hidden" boolean DEFAULT false NOT NULL,
	CONSTRAINT "bill_cost_types_id_bill_id_pk" PRIMARY KEY("id","bill_id")
);
--> statement-breakpoint
CREATE TABLE "bill_exchange_rates" (
	"bill_id" char(36) PRIMARY KEY NOT NULL,
	"hkd_rate" numeric(14, 2) DEFAULT 0 NOT NULL,
	"usd_rate" numeric(14, 2) DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bill_income_types" (
	"id" varchar(32) NOT NULL,
	"bill_id" char(36) NOT NULL,
	"name" varchar(64) NOT NULL,
	"is_del" boolean DEFAULT false NOT NULL,
	"hidden" boolean DEFAULT false NOT NULL,
	CONSTRAINT "bill_income_types_id_bill_id_pk" PRIMARY KEY("id","bill_id")
);
--> statement-breakpoint
CREATE TABLE "bill_overview_rule_years" (
	"id" char(36) PRIMARY KEY NOT NULL,
	"bill_id" char(36) NOT NULL,
	"rule_id" char(36) NOT NULL,
	"year" integer NOT NULL,
	"quantity" numeric(14, 2) DEFAULT 0 NOT NULL,
	"belong_user_id" char(36)
);
--> statement-breakpoint
CREATE TABLE "bill_overview_rules" (
	"id" char(36) PRIMARY KEY NOT NULL,
	"bill_id" char(36) NOT NULL,
	"name" varchar(64) NOT NULL,
	"rule_type" varchar(32) NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"unit_name" varchar(32),
	"unit_price" numeric(14, 2) DEFAULT 0,
	"cost_type_id" varchar(32),
	"sort" integer DEFAULT 0 NOT NULL,
	"is_builtin" boolean DEFAULT false NOT NULL,
	"builtin_key" varchar(64)
);
--> statement-breakpoint
CREATE TABLE "bill_pay_methods" (
	"id" varchar(32) NOT NULL,
	"bill_id" char(36) NOT NULL,
	"name" varchar(64) NOT NULL,
	"is_del" boolean DEFAULT false NOT NULL,
	CONSTRAINT "bill_pay_methods_id_bill_id_pk" PRIMARY KEY("id","bill_id")
);
--> statement-breakpoint
CREATE TABLE "bill_plan_buys" (
	"id" char(36) PRIMARY KEY NOT NULL,
	"bill_id" char(36) NOT NULL,
	"title" varchar(255) NOT NULL,
	"context" text NOT NULL,
	"priority" integer NOT NULL,
	"is_buy" boolean DEFAULT false NOT NULL,
	"is_del" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bill_users" (
	"id" char(36) PRIMARY KEY NOT NULL,
	"bill_id" char(36) NOT NULL,
	"user_id" varchar(36) NOT NULL,
	"user_name" varchar(64) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bills" (
	"id" char(36) PRIMARY KEY NOT NULL,
	"name" varchar(128) NOT NULL,
	"creator" varchar(36) NOT NULL,
	"is_del" boolean DEFAULT false NOT NULL,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "catalog_defaults" (
	"kind" varchar(16) NOT NULL,
	"id" varchar(32) NOT NULL,
	"name" varchar(64) NOT NULL,
	"is_del" boolean DEFAULT false NOT NULL,
	CONSTRAINT "catalog_defaults_kind_id_pk" PRIMARY KEY("kind","id")
);
--> statement-breakpoint
CREATE TABLE "encryptions" (
	"id" char(36) PRIMARY KEY NOT NULL,
	"private_key" text NOT NULL,
	"public_key" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "members" (
	"id" char(36) PRIMARY KEY NOT NULL,
	"bill_id" char(36) NOT NULL,
	"name" varchar(64) NOT NULL,
	"user_id" char(36),
	"is_del" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "transaction_images" (
	"id" char(36) PRIMARY KEY NOT NULL,
	"bill_id" char(36) NOT NULL,
	"transaction_id" char(36),
	"user_id" char(36) NOT NULL,
	"object_key" varchar(512) NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"size" integer NOT NULL,
	"content_type" varchar(64) NOT NULL,
	"viewable" boolean DEFAULT true NOT NULL,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "transactions" (
	"id" char(36) PRIMARY KEY NOT NULL,
	"bill_id" varchar(36) NOT NULL,
	"user_id" varchar(36) NOT NULL,
	"date" bigint NOT NULL,
	"type" integer DEFAULT 1 NOT NULL,
	"cost_type_id" varchar(32),
	"cost_type_name" varchar(64),
	"pay_method_id" varchar(32),
	"pay_method_name" varchar(64),
	"reimbursement" integer,
	"incomes_type_id" varchar(32),
	"incomes_type_name" varchar(64),
	"belong_user_id" varchar(1024),
	"belong_user_name" varchar(2048),
	"remark" varchar(512),
	"money" numeric(14, 2) DEFAULT 0 NOT NULL,
	"is_del" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_wechats" (
	"id" char(36) PRIMARY KEY NOT NULL,
	"user_id" char(36) NOT NULL,
	"openid" varchar(64) NOT NULL,
	"unionid" varchar(64) DEFAULT '',
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" char(36) PRIMARY KEY NOT NULL,
	"username" varchar(64) NOT NULL,
	"password" varchar(255) NOT NULL,
	"nick_name" varchar(64) NOT NULL,
	"avatar_url" varchar(512) DEFAULT '',
	"incomes" numeric(14, 2) DEFAULT 0 NOT NULL,
	"expenses" numeric(14, 2) DEFAULT 0 NOT NULL,
	"is_del" boolean DEFAULT false NOT NULL,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE INDEX "idx_ai_call_audits_created_at" ON "ai_call_audits" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "idx_ai_call_audits_user_created" ON "ai_call_audits" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "idx_ai_call_audits_bill_created" ON "ai_call_audits" USING btree ("bill_id","created_at");--> statement-breakpoint
CREATE INDEX "idx_ai_call_audits_outcome_created" ON "ai_call_audits" USING btree ("outcome","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_bill_budget_details_budget_type_unique" ON "bill_budget_details" USING btree ("budget_id","cost_type_id");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_bill_budgets_bill_date_unique" ON "bill_budgets" USING btree ("bill_id","date");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_rule_year_unique" ON "bill_overview_rule_years" USING btree ("rule_id","year");--> statement-breakpoint
CREATE INDEX "idx_rule_years_bill_year" ON "bill_overview_rule_years" USING btree ("bill_id","year");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_members_bill_user" ON "members" USING btree ("bill_id","user_id");--> statement-breakpoint
CREATE INDEX "idx_transaction_images_transaction_id" ON "transaction_images" USING btree ("transaction_id");--> statement-breakpoint
CREATE INDEX "idx_transaction_images_bill_user" ON "transaction_images" USING btree ("bill_id","user_id");--> statement-breakpoint
CREATE INDEX "idx_transactions_date" ON "transactions" USING btree ("date");--> statement-breakpoint
CREATE UNIQUE INDEX "user_wechats_user_id_unique" ON "user_wechats" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "user_wechats_openid_unique" ON "user_wechats" USING btree ("openid");