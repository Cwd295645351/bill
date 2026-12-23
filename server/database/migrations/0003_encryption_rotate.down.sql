ALTER TABLE "encryptions" DROP COLUMN IF EXISTS "previous_until";
--> statement-breakpoint
ALTER TABLE "encryptions" DROP COLUMN IF EXISTS "previous_private_key";
--> statement-breakpoint
ALTER TABLE "encryptions" DROP COLUMN IF EXISTS "rotated_at";
