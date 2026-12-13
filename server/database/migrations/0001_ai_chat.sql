CREATE TABLE IF NOT EXISTS "ai_chat_sessions" (
	"id" char(36) PRIMARY KEY NOT NULL,
	"user_id" char(36) NOT NULL,
	"bill_id" char(36) NOT NULL,
	"title" varchar(128) NOT NULL,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL,
	"is_del" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_chat_messages" (
	"id" char(36) PRIMARY KEY NOT NULL,
	"session_id" char(36) NOT NULL,
	"role" varchar(16) NOT NULL,
	"content" text NOT NULL,
	"citations_json" jsonb,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_chat_preferences" (
	"user_id" char(36) NOT NULL,
	"bill_id" char(36) NOT NULL,
	"answer_style" varchar(32) DEFAULT 'concise' NOT NULL,
	"amount_focus" varchar(32) DEFAULT 'consumption' NOT NULL,
	"note" varchar(100),
	"updated_at" bigint NOT NULL,
	CONSTRAINT "pk_ai_chat_preferences" PRIMARY KEY("user_id","bill_id")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_ai_chat_sessions_user_bill_updated" ON "ai_chat_sessions" USING btree ("user_id","bill_id","updated_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_ai_chat_messages_session_created" ON "ai_chat_messages" USING btree ("session_id","created_at");
