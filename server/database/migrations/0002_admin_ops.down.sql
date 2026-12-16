ALTER TABLE "ai_call_audits" DROP COLUMN IF EXISTS "intent";
--> statement-breakpoint
DROP TABLE IF EXISTS "action_logs";
--> statement-breakpoint
DROP TABLE IF EXISTS "security_events";
