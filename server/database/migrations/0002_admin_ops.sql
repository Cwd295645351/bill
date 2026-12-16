CREATE TABLE IF NOT EXISTS "security_events" (
	"id" char(36) PRIMARY KEY NOT NULL,
	"created_at" bigint NOT NULL,
	"action" varchar(32) NOT NULL,
	"outcome" varchar(16) NOT NULL,
	"login_name" varchar(64),
	"user_id" char(36),
	"channel" varchar(16) NOT NULL,
	"source" varchar(128) NOT NULL,
	"detail" varchar(128)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_security_events_created_at" ON "security_events" USING btree ("created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_security_events_user_created" ON "security_events" USING btree ("user_id","created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_security_events_action_created" ON "security_events" USING btree ("action","created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_security_events_login_created" ON "security_events" USING btree ("login_name","created_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "action_logs" (
	"id" char(36) PRIMARY KEY NOT NULL,
	"created_at" bigint NOT NULL,
	"scope" varchar(16) NOT NULL,
	"action" varchar(32) NOT NULL,
	"actor_user_id" char(36) NOT NULL,
	"bill_id" char(36),
	"target_user_id" char(36),
	"target_kind" varchar(16),
	"target_id" varchar(32),
	"summary" varchar(256)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_action_logs_created_at" ON "action_logs" USING btree ("created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_action_logs_scope_created" ON "action_logs" USING btree ("scope","created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_action_logs_bill_created" ON "action_logs" USING btree ("bill_id","created_at");
--> statement-breakpoint
ALTER TABLE "ai_call_audits" ADD COLUMN "intent" varchar(64);
