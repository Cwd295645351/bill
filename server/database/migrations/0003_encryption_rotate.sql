ALTER TABLE "encryptions" ADD COLUMN "rotated_at" bigint;
--> statement-breakpoint
ALTER TABLE "encryptions" ADD COLUMN "previous_private_key" text;
--> statement-breakpoint
ALTER TABLE "encryptions" ADD COLUMN "previous_until" bigint;
--> statement-breakpoint
UPDATE "encryptions" SET "rotated_at" = (EXTRACT(EPOCH FROM CLOCK_TIMESTAMP()) * 1000)::bigint WHERE "rotated_at" IS NULL;
--> statement-breakpoint
ALTER TABLE "encryptions" ALTER COLUMN "rotated_at" SET NOT NULL;
